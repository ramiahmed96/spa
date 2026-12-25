'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getLaravelApiBase } from '@/lib/laravel-api'
import { sendCustomerEmail } from '@/lib/mailer'
import { isAdmin } from '../actions'

async function callLaravelGiftCard(path: string, method: 'PATCH' | 'DELETE', body?: Record<string, unknown>) {
  const token = process.env.LARAVEL_API_TOKEN || ''
  const res = await fetch(`${getLaravelApiBase()}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(6000),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `HTTP ${res.status}`
    return { ok: false as const, error: msg }
  }
  return { ok: true as const, data }
}

export async function updateGiftCardAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const status = String(formData.get('status') || 'pending')
  const adminNote = String(formData.get('admin_note') || '').trim()
  const notifyCustomer = formData.get('notify_customer') === 'true' || formData.get('notify_customer') === 'on'
  const senderEmail = String(formData.get('sender_email') || '').trim()
  const senderName = String(formData.get('sender_name') || 'Guest').trim()
  const code = String(formData.get('code') || `GC-${id}`).trim()
  const returnToRaw = formData.get('returnTo')
  const returnTo =
    typeof returnToRaw === 'string' && returnToRaw.startsWith('/admin/gift-cards')
      ? returnToRaw
      : '/admin/gift-cards'

  if (!id) redirect('/admin/gift-cards?error=Invalid+ID')

  const res = await callLaravelGiftCard(`/gift-cards/${id}`, 'PATCH', { status, admin_note: adminNote })
  revalidatePath('/admin/gift-cards')
  revalidatePath(`/admin/gift-cards/${id}`)
  if (!res.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(res.error)}`)
  }

  if (notifyCustomer && senderEmail) {
    const defaultMap: Record<string, string> = {
      pending: `Your gift card request (${code}) is currently under review.`,
      accepted: `Great news! Your gift card (${code}) has been ACCEPTED and is ready!`,
      declined: `Your gift card request (${code}) could not be approved at this time. Please contact us for details.`,
      redeemed: `Your gift card (${code}) has been marked as REDEEMED. Thank you!`,
    }
    const bodyText = adminNote || defaultMap[status] || `Your gift card (${code}) status is now: ${status.toUpperCase()}.`
    await sendCustomerEmail({
      to: senderEmail,
      subject: `Gift Card Update (${code}) · Renee Niuvell Spa`,
      text: `Hi ${senderName},\n\n${bodyText}\n\nGift Card Code: ${code}\nStatus: ${status.toUpperCase()}\n\nWarmly,\nRenee Niuvell Spa`,
      html: `
        <h2>Gift Card Update · ${code}</h2>
        <p>Hi ${senderName},</p>
        <p>${bodyText.replace(/\n/g, '<br/>')}</p>
        <p><strong>Status:</strong> ${status.toUpperCase()}</p>
        <p>Warmly,<br/>Renee Niuvell Spa</p>
      `,
    })
  }

  redirect(`${returnTo}?saved=${notifyCustomer ? 'emailed' : 'updated'}`)
}

export async function deleteGiftCardAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/gift-cards?error=Invalid+ID')

  const res = await callLaravelGiftCard(`/gift-cards/${id}`, 'DELETE')
  revalidatePath('/admin/gift-cards')
  if (!res.ok) {
    redirect(`/admin/gift-cards?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/gift-cards?saved=deleted')
}
