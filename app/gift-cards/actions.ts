'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { sendToLaravel } from '@/lib/laravel-sync'
import { sendAdminEmail, sendCustomerEmail } from '@/lib/mailer'
import { notifyAdmin } from '@/lib/notifications'

const giftCardSchema = z.object({
  currency: z.enum(['EGP', 'USD']),
  amount: z.coerce.number().int().min(5).max(100000),
  branch: z.string().trim().min(2).max(120),
  service: z.string().trim().max(140).optional(),
  senderName: z.string().trim().min(2).max(100),
  senderPhone: z.string().trim().min(5).max(30),
  senderEmail: z.string().trim().email().max(254),
  recipientName: z.string().trim().min(2).max(100),
  recipientContact: z.string().trim().max(254).optional(),
  message: z.string().trim().max(500).optional(),
})

export async function requestGiftCardAction(formData: FormData) {
  const parsed = giftCardSchema.safeParse({
    currency: formData.get('currency'),
    amount: formData.get('amount'),
    branch: formData.get('branch'),
    service: formData.get('service') ?? '',
    senderName: formData.get('senderName'),
    senderPhone: formData.get('senderPhone'),
    senderEmail: formData.get('senderEmail'),
    recipientName: formData.get('recipientName'),
    recipientContact: formData.get('recipientContact') ?? '',
    message: formData.get('message') ?? '',
  })

  if (!parsed.success) {
    redirect('/gift-cards?error=invalid')
  }

  const d = parsed.data
  const remoteResult = await sendToLaravel<{ code?: string }>('/gift-cards', {
    currency: d.currency,
    amount: d.amount,
    branch: d.branch,
    service: d.service || '',
    sender_name: d.senderName,
    sender_phone: d.senderPhone,
    sender_email: d.senderEmail,
    recipient_name: d.recipientName,
    recipient_contact: d.recipientContact || '',
    message: d.message || '',
  })

  if (!remoteResult.ok) {
    redirect('/gift-cards?error=server')
  }

  const code = remoteResult.data?.code || `GC-${Math.random().toString(36).slice(2, 10).toUpperCase()}`
  const amountLabel = d.currency === 'USD' ? `$${d.amount}` : `${d.amount.toLocaleString()} EGP`

  notifyAdmin({
    type: 'order',
    title: `Gift Card Request (${code}): ${amountLabel}`,
    message: `${d.senderName} requested a ${amountLabel} gift card for ${d.recipientName} (${d.branch})`,
    href: '/admin/gift-cards',
  })

  await sendAdminEmail({
    subject: `New Gift Card Request ${code} (${amountLabel})`,
    text: `Gift Card Code: ${code}\nAmount: ${amountLabel}\nBranch: ${d.branch}\nService: ${d.service || 'Any Spa Service'}\nFrom: ${d.senderName} (${d.senderPhone} / ${d.senderEmail})\nFor: ${d.recipientName} (${d.recipientContact || 'N/A'})\nMessage: ${d.message || 'None'}`,
    html: `
      <h2>New Spa Gift Card Request · ${code}</h2>
      <p><strong>Amount:</strong> ${amountLabel}</p>
      <p><strong>Branch:</strong> ${d.branch}</p>
      <p><strong>Service:</strong> ${d.service || 'Any Spa Service'}</p>
      <p><strong>From:</strong> ${d.senderName} (${d.senderPhone} · ${d.senderEmail})</p>
      <p><strong>Recipient:</strong> ${d.recipientName} (${d.recipientContact || 'Not provided'})</p>
      <p><strong>Gift Message:</strong> ${d.message || 'None'}</p>
    `,
  })

  await sendCustomerEmail({
    to: d.senderEmail,
    subject: `Gift Card Request Received (${code}) · Renee Niuvell Spa`,
    text: `Hi ${d.senderName},\n\nWe received your gift card request (${code}) for ${d.recipientName} worth ${amountLabel}.\nOur concierge will contact you at ${d.senderPhone} to complete and deliver your gift card.\n\nWarmly,\nRenee Niuvell Spa`,
    html: `
      <h2>Gift Card Request · ${code}</h2>
      <p>Hi ${d.senderName},</p>
      <p>Thank you! We received your gift card request for <strong>${d.recipientName}</strong> worth <strong>${amountLabel}</strong>.</p>
      <p>Our concierge will reach out to you shortly at ${d.senderPhone} to finalize delivery.</p>
      <p>Warmly,<br/>Renee Niuvell Spa</p>
    `,
  })

  redirect(`/gift-cards?sent=1&code=${encodeURIComponent(code)}`)
}
