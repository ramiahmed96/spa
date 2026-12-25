'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { and, eq, gte } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { clientLoginLogs, clients, supportTickets, ticketMessages } from '@/lib/schema'
import { clearClientSessionCookie, getClientSession, getRequestIp, isIpBlocked, setClientSessionCookie } from '@/lib/client-auth'
import { sendToLaravel, syncTableToLaravel } from '@/lib/laravel-sync'
import { sendAdminEmail, sendCustomerEmail } from '@/lib/mailer'
import { notifyAdmin } from '@/lib/notifications'

function logClientAttempt(clientId: number | null, email: string, ipAddress: string, status: 'success' | 'failed' | 'blocked') {
  db.insert(clientLoginLogs).values({
    clientId,
    email,
    ipAddress,
    status,
    createdAt: new Date().toISOString(),
  }).run()
}

function normalizePhone(phone: string) {
  return phone.replace(/[^\d+]/g, '')
}

export async function registerClient(formData: FormData) {
  const ipAddress = await getRequestIp()
  const rawEmail = String(formData.get('email') ?? '').trim().toLowerCase()
  const rawPhone = String(formData.get('phone') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const confirmPassword = String(formData.get('confirmPassword') ?? '')

  if (isIpBlocked(ipAddress)) {
    logClientAttempt(null, rawEmail || 'unknown', ipAddress, 'blocked')
    redirect('/account?mode=register&error=ip_blocked')
  }

  if (password !== confirmPassword) {
    redirect('/account?mode=register&error=mismatch')
  }

  const parsed = z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254),
    phone: z.string().trim().min(5).max(30),
    password: z.string().min(8).max(128).refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v)),
  }).safeParse({
    name: formData.get('name'),
    email: rawEmail,
    phone: rawPhone,
    password,
  })

  if (!parsed.success) redirect('/account?mode=register&error=invalid')

  const existingEmail = db.select({ id: clients.id }).from(clients).where(eq(clients.email, parsed.data.email)).get()
  if (existingEmail) redirect('/account?mode=register&error=exists')

  const normPhone = normalizePhone(parsed.data.phone)
  const allClients = db.select({ id: clients.id, phone: clients.phone }).from(clients).all()
  if (allClients.some((c) => normalizePhone(c.phone) === normPhone)) {
    redirect('/account?mode=register&error=phone_exists')
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12)
  const result = db.insert(clients).values({
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    passwordHash,
    createdAt: new Date().toISOString(),
  }).run()

  const clientId = Number(result.lastInsertRowid)
  logClientAttempt(clientId, parsed.data.email, ipAddress, 'success')
  notifyAdmin({
    type: 'client',
    title: `New client registered: ${parsed.data.name}`,
    message: `${parsed.data.email} · ${parsed.data.phone}`,
    href: '/admin/clients',
  })
  await sendToLaravel('/clients/register', {
    name: parsed.data.name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    password_hash: passwordHash,
  })
  await setClientSessionCookie(clientId)
  revalidatePath('/admin/tickets')
  revalidatePath('/admin/clients')
  redirect('/account?saved=welcome')
}

export async function loginClient(formData: FormData) {
  const ipAddress = await getRequestIp()
  const rawEmail = String(formData.get('email') ?? '').trim().toLowerCase()

  if (isIpBlocked(ipAddress)) {
    logClientAttempt(null, rawEmail || 'unknown', ipAddress, 'blocked')
    redirect('/account?error=ip_blocked')
  }

  // Rate limit: max 5 failed attempts per email in 15 minutes
  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const recentFailures = db
    .select({ id: clientLoginLogs.id })
    .from(clientLoginLogs)
    .where(and(eq(clientLoginLogs.email, rawEmail), eq(clientLoginLogs.status, 'failed'), gte(clientLoginLogs.createdAt, fifteenMinAgo)))
    .all()
  if (recentFailures.length >= 5) {
    redirect('/account?error=rate_limited')
  }

  const parsed = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(128),
  }).safeParse({
    email: rawEmail,
    password: formData.get('password'),
  })

  if (!parsed.success) redirect('/account?error=invalid')

  const remoteLogin = await sendToLaravel<{ id?: number; name?: string; email?: string; phone?: string }>('/clients/login', {
    email: parsed.data.email,
    password: parsed.data.password,
  })

  let client = db.select().from(clients).where(eq(clients.email, parsed.data.email)).get()

  if (remoteLogin.ok && remoteLogin.data?.id) {
    if (!client) {
      const passwordHash = await bcrypt.hash(parsed.data.password, 10)
      const inserted = db.insert(clients).values({
        name: remoteLogin.data.name || 'Client',
        email: parsed.data.email,
        phone: remoteLogin.data.phone || '',
        passwordHash,
        createdAt: new Date().toISOString(),
      }).run()
      client = db.select().from(clients).where(eq(clients.id, Number(inserted.lastInsertRowid))).get()
    }
  } else if (remoteLogin.status === 0 || remoteLogin.status === 404) {
    if (!client || !(await bcrypt.compare(parsed.data.password, client.passwordHash))) {
      client = undefined
    }
  } else {
    client = undefined
  }

  if (!client) {
    const existing = db.select({ id: clients.id }).from(clients).where(eq(clients.email, parsed.data.email)).get()
    logClientAttempt(existing?.id ?? null, parsed.data.email, ipAddress, 'failed')
    revalidatePath('/admin/tickets')
    redirect('/account?error=invalid')
  }

  logClientAttempt(client.id, client.email, ipAddress, 'success')
  await setClientSessionCookie(client.id)
  revalidatePath('/admin/tickets')
  redirect('/account')
}

export async function logoutClient() {
  await clearClientSessionCookie()
  redirect('/account')
}

export async function updateClientProfile(formData: FormData) {
  const client = await getClientSession()
  if (!client) redirect('/account')

  const parsed = z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(5).max(30),
  }).safeParse({
    name: formData.get('name'),
    phone: formData.get('phone'),
  })
  if (!parsed.success) redirect('/account?error=profile')

  const normPhone = normalizePhone(parsed.data.phone)
  const others = db.select({ id: clients.id, phone: clients.phone }).from(clients).all().filter((c) => c.id !== client.id)
  if (others.some((c) => normalizePhone(c.phone) === normPhone)) {
    redirect('/account?error=phone_exists')
  }

  db.update(clients).set({ name: parsed.data.name, phone: parsed.data.phone }).where(eq(clients.id, client.id)).run()
  revalidatePath('/account')
  revalidatePath('/admin/clients')
  redirect('/account?saved=profile')
}

export async function changeClientPassword(formData: FormData) {
  const client = await getClientSession()
  if (!client) redirect('/account')

  const currentPassword = String(formData.get('currentPassword') ?? '')
  const newPassword = String(formData.get('newPassword') ?? '')
  const confirmPassword = String(formData.get('confirmPassword') ?? '')

  if (newPassword !== confirmPassword) redirect('/account?error=mismatch')
  const validNew = z.string().min(8).max(128).refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v)).safeParse(newPassword)
  if (!validNew.success) redirect('/account?error=weak_password')

  const row = db.select().from(clients).where(eq(clients.id, client.id)).get()
  if (!row || !(await bcrypt.compare(currentPassword, row.passwordHash))) {
    redirect('/account?error=wrong_password')
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)
  db.update(clients).set({ passwordHash }).where(eq(clients.id, client.id)).run()
  redirect('/account?saved=password')
}

export async function createSupportTicket(formData: FormData) {
  const client = await getClientSession()
  if (!client) redirect('/account')

  const parsed = z.object({
    subject: z.string().trim().min(3).max(140),
    category: z.string().trim().min(2).max(60),
    message: z.string().trim().min(3).max(2000),
  }).safeParse({
    subject: formData.get('subject'),
    category: formData.get('category') || 'Booking Issue',
    message: formData.get('message'),
  })

  if (!parsed.success) redirect('/account?error=ticket#tickets')

  const now = new Date().toISOString()
  const res = db.insert(supportTickets).values({
    clientId: client.id,
    subject: parsed.data.subject,
    category: parsed.data.category,
    status: 'open',
    createdAt: now,
    updatedAt: now,
  }).run()

  const ticketId = Number(res.lastInsertRowid)
  db.insert(ticketMessages).values({
    ticketId,
    senderRole: 'client',
    senderName: client.name,
    body: parsed.data.message,
    createdAt: now,
  }).run()

  notifyAdmin({
    type: 'ticket',
    title: `New ticket #${ticketId}: ${parsed.data.subject}`,
    message: `${client.name} (${parsed.data.category}): ${parsed.data.message.slice(0, 120)}`,
    href: '/admin/tickets',
  })
  await sendToLaravel('/tickets', {
    client_id: client.id,
    subject: parsed.data.subject,
    category: parsed.data.category,
    message: parsed.data.message,
    sender_name: client.name,
  })

  await sendAdminEmail({
    subject: `New Support Ticket #${ticketId}: ${parsed.data.subject}`,
    text: `From: ${client.name} (${client.email} · ${client.phone})\nTopic: ${parsed.data.category}\n\n${parsed.data.message}`,
    html: `<h2>New Support Ticket #${ticketId}</h2><p><strong>Client:</strong> ${client.name} (${client.email} · ${client.phone})</p><p><strong>Topic:</strong> ${parsed.data.category}</p><p>${parsed.data.message}</p>`,
  })

  revalidatePath('/account')
  revalidatePath('/admin/tickets')
  redirect('/account?saved=ticket#tickets')
}

export async function replySupportTicket(formData: FormData) {
  const client = await getClientSession()
  if (!client) redirect('/account')

  const parsed = z.object({
    ticketId: z.coerce.number().int().positive(),
    body: z.string().trim().min(1).max(2000),
  }).safeParse({
    ticketId: formData.get('ticketId'),
    body: formData.get('body'),
  })

  if (!parsed.success) redirect('/account?error=reply#tickets')

  const ticket = db
    .select()
    .from(supportTickets)
    .where(and(eq(supportTickets.id, parsed.data.ticketId), eq(supportTickets.clientId, client.id)))
    .get()
  if (!ticket) redirect('/account')

  const now = new Date().toISOString()
  db.insert(ticketMessages).values({
    ticketId: ticket.id,
    senderRole: 'client',
    senderName: client.name,
    body: parsed.data.body,
    createdAt: now,
  }).run()

  db.update(supportTickets).set({ status: 'open', updatedAt: now }).where(eq(supportTickets.id, ticket.id)).run()

  notifyAdmin({
    type: 'ticket',
    title: `New reply on ticket #${ticket.id}`,
    message: `${client.name}: ${parsed.data.body.slice(0, 120)}`,
    href: '/admin/tickets',
  })

  await syncTableToLaravel('support_tickets', 'reply', {
    ticket_id: ticket.id,
    sender_role: 'client',
    sender_name: client.name,
    body: parsed.data.body,
    status: 'open',
  })

  revalidatePath('/account')
  revalidatePath('/admin/tickets')
  redirect('/account?saved=reply#tickets')
}

export async function requestPasswordResetAction(formData: FormData) {
  const emailRaw = String(formData.get('email') || '').trim().toLowerCase()
  const parsed = z.string().email().max(254).safeParse(emailRaw)
  if (!parsed.success) {
    redirect('/account/forgot-password?error=invalid_email')
  }

  const email = parsed.data
  const res = await sendToLaravel<{ found?: boolean; code?: string; name?: string; expires_minutes?: number }>(
    '/clients/forgot-password',
    { email },
    true
  )

  if (!res.ok) {
    redirect('/account/forgot-password?error=server')
  }

  if (!res.data?.found || !res.data.code) {
    redirect(`/account/forgot-password?error=not_found&email=${encodeURIComponent(email)}`)
  }

  const mailRes = await sendCustomerEmail({
    to: email,
    subject: 'Your Password Reset Code · Renee Niuvell Spa',
    text: `Hi ${res.data.name || 'Bestie'},\n\nYour password reset verification code is: ${res.data.code}\n\nThis code expires in ${res.data.expires_minutes ?? 15} minutes. Enter it on the website to set your new password.\n\nWarmly,\nRenee Niuvell Spa`,
    html: `
      <h2>Password Reset Verification</h2>
      <p>Hi ${res.data.name || 'Bestie'},</p>
      <p>Your 6-digit password reset code is:</p>
      <p style="font-size:28px;font-weight:700;letter-spacing:6px;padding:12px 18px;background:#eef3ec;display:inline-block;border-radius:10px;">${res.data.code}</p>
      <p>This code expires in ${res.data.expires_minutes ?? 15} minutes.</p>
      <p>Warmly,<br/>Renee Niuvell Spa</p>
    `,
  })
  if (!mailRes.ok) {
    redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&error=smtp`)
  }

  redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&sent=1`)
}

export async function confirmPasswordResetAction(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const code = String(formData.get('code') || '').trim()
  const newPassword = String(formData.get('newPassword') || '')
  const confirmPassword = String(formData.get('confirmPassword') || '')

  if (!email || !/^\d{6}$/.test(code)) {
    redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&error=invalid_code`)
  }
  if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&error=weak_password`)
  }
  if (newPassword !== confirmPassword) {
    redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&error=mismatch`)
  }

  const passwordHash = await bcrypt.hash(newPassword, 10)
  const res = await sendToLaravel<{ reset?: boolean }>(
    '/clients/reset-password',
    { email, code, password_hash: passwordHash },
    true
  )

  if (!res.ok) {
    redirect(`/account/forgot-password?step=verify&email=${encodeURIComponent(email)}&error=invalid_code`)
  }

  // Keep local SQLite fallback in sync
  try {
    db.update(clients).set({ passwordHash }).where(eq(clients.email, email)).run()
  } catch {
    // non-fatal
  }

  redirect('/account?saved=password_reset')
}
