'use server'

import { getClientSession } from '@/lib/client-auth'
import { sendToLaravel } from '@/lib/laravel-sync'
import { sendAdminEmail } from '@/lib/mailer'
import { notifyAdmin } from '@/lib/notifications'

export type OrderItemInput = {
  product_id: number
  quantity: number
}

export type PlaceOrderInput = {
  customer_name: string
  customer_email?: string
  customer_phone: string
  city?: string
  shipping_address: string
  currency: 'EGP' | 'USD'
  notes?: string
  items: OrderItemInput[]
}

export type PlaceOrderResult = {
  ok: boolean
  orderNumber?: string
  totalAmount?: number
  currency?: 'EGP' | 'USD'
  error?: string
}

type LaravelOrderResponse = {
  order_number?: string
  total_amount?: number
  currency?: 'EGP' | 'USD'
  items?: Array<{
    product_name: string
    unit_price: number
    quantity: number
    subtotal: number
  }>
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export async function placeProductOrderAction(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const name = (input.customer_name || '').trim()
  const phone = (input.customer_phone || '').trim()
  const email = (input.customer_email || '').trim()
  const city = (input.city || '').trim()
  const address = (input.shipping_address || '').trim()
  const notes = (input.notes || '').trim()

  if (!name || !phone || !address) {
    return { ok: false, error: 'Please enter your name, phone number, and delivery address.' }
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: 'Your cart is empty.' }
  }

  const client = await getClientSession().catch(() => null)
  const effectiveEmail = email || client?.email || ''

  const res = await sendToLaravel<LaravelOrderResponse>('/orders', {
    client_id: client?.id ?? null,
    customer_name: name,
    customer_email: effectiveEmail,
    customer_phone: phone,
    city,
    shipping_address: address,
    currency: input.currency === 'USD' ? 'USD' : 'EGP',
    notes,
    items: input.items.map((i) => ({
      product_id: Number(i.product_id),
      quantity: Math.max(1, Math.min(50, Number(i.quantity) || 1)),
    })),
  })

  if (!res.ok) {
    return {
      ok: false,
      error: res.error || 'Order could not be confirmed by our server. Please try again.',
    }
  }

  const orderNumber = res.data?.order_number || 'NEW-ORDER'
  const orderCurrency = res.data?.currency ?? input.currency
  const totalAmount = res.data?.total_amount ?? 0
  const totalLabel = orderCurrency === 'USD' ? `$${totalAmount}` : `${totalAmount} EGP`
  const orderItems = Array.isArray(res.data?.items) ? res.data.items : []
  const itemsText = orderItems
    .map((i) => `- ${i.product_name} × ${i.quantity} (${orderCurrency === 'USD' ? `$${i.subtotal}` : `${i.subtotal} EGP`})`)
    .join('\n')
  const itemsHtml = orderItems
    .map(
      (i) =>
        `<li>${escapeHtml(i.product_name)} × ${i.quantity} — <strong>${orderCurrency === 'USD' ? `$${i.subtotal}` : `${i.subtotal} EGP`}</strong></li>`
    )
    .join('')

  try {
    notifyAdmin({
      type: 'order',
      title: `New product order: ${orderNumber}`,
      message: `${name} ordered ${totalLabel} (${orderItems.length || input.items.length} item(s))`,
      href: '/admin/orders',
    })
  } catch {
    // non-fatal if local notification DB is unavailable
  }

  await sendAdminEmail({
    subject: `New Spa Product Order ${orderNumber} (${totalLabel})`,
    text: `New product order ${orderNumber}\nCustomer: ${name}\nPhone: ${phone}\nEmail: ${email || 'None'}\nCity: ${city || 'None'}\nAddress: ${address}\nTotal: ${totalLabel}\n\nItems:\n${itemsText || 'See admin orders'}\n\nNotes: ${notes || 'None'}`,
    html: `
      <h2>New Spa Product Order · ${escapeHtml(orderNumber)}</h2>
      <p><strong>Customer:</strong> ${escapeHtml(name)}</p>
      <p><strong>Phone / WhatsApp:</strong> ${escapeHtml(phone)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email || 'None')}</p>
      <p><strong>Delivery Address:</strong> ${escapeHtml(city ? `${city} — ${address}` : address)}</p>
      <p><strong>Order Total:</strong> ${escapeHtml(totalLabel)}</p>
      ${itemsHtml ? `<h3>Items</h3><ul>${itemsHtml}</ul>` : ''}
      <p><strong>Notes:</strong> ${escapeHtml(notes || 'None')}</p>
    `,
  })

  return {
    ok: true,
    orderNumber,
    totalAmount,
    currency: orderCurrency,
  }
}
