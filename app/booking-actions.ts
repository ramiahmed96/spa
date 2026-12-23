'use server'

import { redirect } from 'next/navigation'
import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { blockedSlots, bookingRequests, branches, services, settings } from '@/lib/schema'
import { getBranchScheduleFromRow, getSlotsForDate } from '@/lib/availability'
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
    redirect('/?booking=sent#booking')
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

  if (!parsed.success) redirect('/?booking=invalid#booking')

  const activeServices = db.select({ title: services.title }).from(services).where(eq(services.active, true)).all()
  if (!activeServices.some((service) => service.title === parsed.data.service)) redirect('/?booking=invalid#booking')

  const branch = db.select().from(branches).where(eq(branches.name, parsed.data.location)).get()
  if (!branch || !branch.isOpen) redirect('/?booking=invalid#booking')

  const date = new Date(`${parsed.data.requestedDate}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== parsed.data.requestedDate) {
    redirect('/?booking=invalid#booking')
  }

  const slotMinutes = Number(db.select().from(settings).where(eq(settings.key, 'avail_slot_minutes')).get()?.value ?? '60')
  const todayStr = new Date().toISOString().slice(0, 10)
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

  const daySlots = getSlotsForDate(parsed.data.requestedDate, parsed.data.location, schedule, existingBooked, blocked, todayStr)
  const chosenSlot = daySlots.find((slot) => slot.time === parsed.data.requestedTime)
  if (!chosenSlot || chosenSlot.status !== 'free') {
    redirect('/?booking=taken#booking')
  }

  const client = await getClientSession()

  // Authoritative booking write to Laravel backend (no silent local/tmp fallback)
  const remoteResult = await sendToLaravel('/bookings', {
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    service: parsed.data.service,
    location: parsed.data.location,
    requested_date: parsed.data.requestedDate,
    requested_time: parsed.data.requestedTime,
    message: parsed.data.message,
    client_id: client?.id ?? null,
  })

  if (!remoteResult.ok) {
    if (remoteResult.status === 409) {
      redirect('/?booking=taken#booking')
    }
    redirect('/?booking=failed#booking')
  }

  // Mirror locally only when not on ephemeral serverless /tmp (local dev)
  if (process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production') {
    db.insert(bookingRequests).values({
      ...parsed.data,
      clientId: client?.id ?? null,
      status: 'new',
      createdAt: new Date().toISOString(),
    }).run()
  }

  notifyAdmin({
    type: 'booking',
    title: `New booking: ${parsed.data.service}`,
    message: `${parsed.data.name} booked ${parsed.data.location} on ${parsed.data.requestedDate} at ${parsed.data.requestedTime}`,
    href: '/admin/bookings',
  })

  await sendAdminEmail({
    subject: `New Spa Booking: ${parsed.data.service} (${parsed.data.location})`,
    text: `New booking from ${parsed.data.name}\nEmail: ${parsed.data.email}\nPhone: ${parsed.data.phone}\nBranch: ${parsed.data.location}\nService: ${parsed.data.service}\nDate: ${parsed.data.requestedDate} at ${parsed.data.requestedTime}\nNotes: ${parsed.data.message || 'None'}`,
    html: `
      <h2>New Spa Booking Request</h2>
      <p><strong>Guest:</strong> ${parsed.data.name}</p>
      <p><strong>Email:</strong> ${parsed.data.email}</p>
      <p><strong>Phone:</strong> ${parsed.data.phone}</p>
      <p><strong>Branch:</strong> ${parsed.data.location}</p>
      <p><strong>Service:</strong> ${parsed.data.service}</p>
      <p><strong>Date &amp; Time:</strong> ${parsed.data.requestedDate} at ${parsed.data.requestedTime}</p>
      <p><strong>Notes:</strong> ${parsed.data.message || 'None'}</p>
    `,
  })

  redirect('/?booking=sent#booking')
}
