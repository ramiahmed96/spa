'use server'

import { redirect } from 'next/navigation'
import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { blockedSlots, bookingRequests, branches, services, settings } from '@/lib/schema'
import { getBranchScheduleFromRow, getBranchTimezone, getCurrentMinutesInTimezone, getSlotsForDate, getTodayInTimezone } from '@/lib/availability'
import { getClientSession } from '@/lib/client-auth'
import { sendToLaravel } from '@/lib/laravel-sync'
import { sendAdminEmail } from '@/lib/mailer'
import { notifyAdmin } from '@/lib/notifications'

const bookingSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(5).max(30),
  service: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(120),
  requestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  requestedTime: z.string().regex(/^\d{2}:\d{2}$/),
  message: z.string().trim().max(1000),
})

export async function submitBookingRequest(formData: FormData) {
  if (typeof formData.get('website') === 'string' && formData.get('website')) {
    redirect('/booking?booking=sent#booking')
  }

  const parsed = bookingSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    service: formData.get('service'),
    location: formData.get('location'),
    requestedDate: formData.get('requestedDate'),
    requestedTime: formData.get('requestedTime'),
    message: formData.get('message') ?? '',
  })

  if (!parsed.success) redirect('/booking?booking=invalid#booking')

  const activeServices = db.select({ title: services.title }).from(services).where(eq(services.active, true)).all()
  const allowedServices = new Set([
    ...activeServices.map((s) => s.title),
    'Massage',
    'Waxing',
    'Massage & Waxing',
  ])
  if (!allowedServices.has(parsed.data.service)) redirect('/booking?booking=invalid#booking')

  const branch = db.select().from(branches).where(eq(branches.name, parsed.data.location)).get()
  if (!branch || !branch.isOpen) redirect('/booking?booking=invalid#booking')

  const date = new Date(`${parsed.data.requestedDate}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== parsed.data.requestedDate) {
    redirect('/booking?booking=invalid#booking')
  }

  const slotMinutes = Number(db.select().from(settings).where(eq(settings.key, 'avail_slot_minutes')).get()?.value ?? '60')
  const tz = getBranchTimezone(parsed.data.location)
  const todayStr = getTodayInTimezone(tz)
  const nowMinutes = getCurrentMinutesInTimezone(tz)
  const schedule = getBranchScheduleFromRow(branch, slotMinutes)
  const existingBooked = db
    .select({
      location: bookingRequests.location,
      requestedDate: bookingRequests.requestedDate,
      requestedTime: bookingRequests.requestedTime,
    })
    .from(bookingRequests)
    .where(and(eq(bookingRequests.location, parsed.data.location), eq(bookingRequests.requestedDate, parsed.data.requestedDate), ne(bookingRequests.status, 'closed')))
    .all()
  const blocked = db
    .select()
    .from(blockedSlots)
    .where(and(eq(blockedSlots.location, parsed.data.location), eq(blockedSlots.date, parsed.data.requestedDate)))
    .all()

  const daySlots = getSlotsForDate(
    parsed.data.requestedDate,
    parsed.data.location,
    schedule,
    existingBooked,
    blocked,
    todayStr,
    false,
    parsed.data.requestedDate === todayStr ? nowMinutes : undefined
  )
  const chosenSlot = daySlots.find((slot) => slot.time === parsed.data.requestedTime)
  if (!chosenSlot || chosenSlot.status !== 'free') {
    redirect('/booking?booking=taken#booking')
  }

  const treatments = formData
    .getAll('treatments')
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim())
  const combinedMessage = [
    treatments.length ? `Selected treatments: ${treatments.join(', ')}` : '',
    parsed.data.message,
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 1000)

  const bookingNumber = `BK-${Math.random().toString(36).slice(2, 10).toUpperCase()}`
  const client = await getClientSession()

  // Authoritative booking write to Laravel backend (no silent local/tmp fallback)
  const remoteResult = await sendToLaravel<{ booking_number?: string }>('/bookings', {
    booking_number: bookingNumber,
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    service: parsed.data.service,
    treatments: treatments.join(', '),
    location: parsed.data.location,
    requested_date: parsed.data.requestedDate,
    requested_time: parsed.data.requestedTime,
    message: combinedMessage,
    client_id: client?.id ?? null,
  })

  if (!remoteResult.ok) {
    if (remoteResult.status === 409) {
      redirect('/booking?booking=taken#booking')
    }
    redirect('/booking?booking=failed#booking')
  }

  const savedBookingNumber = remoteResult.data?.booking_number || bookingNumber

  // Mirror locally only when not on ephemeral serverless /tmp (local dev)
  if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
    db.insert(bookingRequests).values({
      ...parsed.data,
      message: combinedMessage,
      clientId: client?.id ?? null,
      status: 'new',
      createdAt: new Date().toISOString(),
    }).run()
  }

  notifyAdmin({
    type: 'booking',
    title: `New booking (${savedBookingNumber}): ${parsed.data.service}`,
    message: `${parsed.data.name} booked ${parsed.data.location} on ${parsed.data.requestedDate} at ${parsed.data.requestedTime}`,
    href: '/admin/bookings',
  })

  await sendAdminEmail({
    subject: `New Spa Booking ${savedBookingNumber}: ${parsed.data.service} (${parsed.data.location})`,
    text: `Booking Number: ${savedBookingNumber}\nGuest: ${parsed.data.name}\nEmail: ${parsed.data.email}\nPhone: ${parsed.data.phone}\nBranch: ${parsed.data.location}\nService: ${parsed.data.service}\nDate: ${parsed.data.requestedDate} at ${parsed.data.requestedTime}\nDetails: ${combinedMessage || 'None'}`,
    html: `
      <h2>New Spa Booking Request · ${savedBookingNumber}</h2>
      <p><strong>Booking Number:</strong> ${savedBookingNumber}</p>
      <p><strong>Guest:</strong> ${parsed.data.name}</p>
      <p><strong>Email:</strong> ${parsed.data.email}</p>
      <p><strong>Phone:</strong> ${parsed.data.phone}</p>
      <p><strong>Branch:</strong> ${parsed.data.location}</p>
      <p><strong>Service:</strong> ${parsed.data.service}</p>
      <p><strong>Date &amp; Time:</strong> ${parsed.data.requestedDate} at ${parsed.data.requestedTime}</p>
      <p><strong>Details:</strong> ${combinedMessage || 'None'}</p>
    `,
  })

  redirect(`/booking?booking=sent&code=${encodeURIComponent(savedBookingNumber)}#booking`)
}
