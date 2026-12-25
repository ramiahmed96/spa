'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getLaravelApiBase, laravelApi, type LaravelOrder } from '@/lib/laravel-api'
import { db } from '@/lib/db'
import { settings } from '@/lib/schema'
import { syncTableToLaravel } from '@/lib/laravel-sync'
import { sendCustomerEmail } from '@/lib/mailer'
import { isAdmin } from '../actions'

async function callLaravelAdmin(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: Record<string, unknown>) {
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

async function resolveProductImage(formData: FormData, fallback = '/images/spa-facial.png'): Promise<string> {
  const file = formData.get('image_file')
  if (file instanceof File && file.size > 0 && file.size <= 2 * 1024 * 1024) {
    const mime = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg'
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64')
    return `data:${mime};base64,${base64}`
  }
  const url = String(formData.get('image') || '').trim()
  return url || fallback
}

function refreshProductRoutes() {
  revalidatePath('/admin/products')
  revalidatePath('/admin/orders')
  revalidatePath('/')
}

export async function saveShopTaxShippingAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')

  const taxEnabled = formData.get('tax_enabled') === 'true' ? 'true' : 'false'
  const taxRate = String(Math.max(0, Math.min(100, Number(formData.get('tax_rate') || 0))))
  const shippingEgp = String(Math.max(0, Math.round(Number(formData.get('shipping_egp') || 0))))
  const shippingUsd = String(Math.max(0, Math.round(Number(formData.get('shipping_usd') || 0))))

  const updates = [
    { key: 'tax_enabled', value: taxEnabled },
    { key: 'tax_rate', value: taxRate },
    { key: 'shipping_egp', value: shippingEgp },
    { key: 'shipping_usd', value: shippingUsd },
  ]

  for (const row of updates) {
    db.insert(settings)
      .values(row)
      .onConflictDoUpdate({ target: settings.key, set: { value: row.value } })
      .run()
  }

  const res = await syncTableToLaravel('settings', 'upsert_many', {
    items: Object.fromEntries(updates.map((u) => [u.key, u.value])),
  })
  revalidatePath('/admin/products')
  revalidatePath('/')
  if (!res.ok) {
    redirect(`/admin/products?error=${encodeURIComponent(res.error || 'Could not sync tax/shipping to Laravel')}`)
  }
  redirect('/admin/products?saved=tax-shipping')
}

export async function addProductAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')

  const image = await resolveProductImage(formData, '/images/spa-facial.png')
  const payload = {
    name: String(formData.get('name') || '').trim(),
    name_arabic: String(formData.get('name_arabic') || '').trim(),
    category: String(formData.get('category') || 'Skincare').trim(),
    category_arabic: String(formData.get('category_arabic') || 'العناية بالبشرة').trim(),
    size: String(formData.get('size') || '100 ml').trim(),
    short_description: String(formData.get('short_description') || '').trim(),
    short_description_arabic: String(formData.get('short_description_arabic') || '').trim(),
    description: String(formData.get('description') || '').trim(),
    description_arabic: String(formData.get('description_arabic') || '').trim(),
    ingredients: String(formData.get('ingredients') || '').trim(),
    how_to_use: String(formData.get('how_to_use') || '').trim(),
    meta_title: String(formData.get('meta_title') || '').trim(),
    meta_description: String(formData.get('meta_description') || '').trim(),
    meta_keywords: String(formData.get('meta_keywords') || '').trim(),
    price_egp: Math.max(0, Number(formData.get('price_egp') || 0)),
    price_usd: Math.max(0, Number(formData.get('price_usd') || 0)),
    stock: Math.max(0, Number(formData.get('stock') || 25)),
    sort_order: Number(formData.get('sort_order') || 0),
    image,
    active: true,
  }

  const res = await callLaravelAdmin('/products', 'POST', payload)
  refreshProductRoutes()
  if (!res.ok) {
    redirect(`/admin/products?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/products?saved=added')
}

export async function updateProductAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/products?error=Invalid+product+ID')

  const image = await resolveProductImage(formData, '/images/spa-facial.png')
  const payload = {
    name: String(formData.get('name') || '').trim(),
    name_arabic: String(formData.get('name_arabic') || '').trim(),
    category: String(formData.get('category') || 'Skincare').trim(),
    category_arabic: String(formData.get('category_arabic') || 'العناية بالبشرة').trim(),
    size: String(formData.get('size') || '100 ml').trim(),
    short_description: String(formData.get('short_description') || '').trim(),
    short_description_arabic: String(formData.get('short_description_arabic') || '').trim(),
    description: String(formData.get('description') || '').trim(),
    description_arabic: String(formData.get('description_arabic') || '').trim(),
    ingredients: String(formData.get('ingredients') || '').trim(),
    how_to_use: String(formData.get('how_to_use') || '').trim(),
    meta_title: String(formData.get('meta_title') || '').trim(),
    meta_description: String(formData.get('meta_description') || '').trim(),
    meta_keywords: String(formData.get('meta_keywords') || '').trim(),
    price_egp: Math.max(0, Number(formData.get('price_egp') || 0)),
    price_usd: Math.max(0, Number(formData.get('price_usd') || 0)),
    stock: Math.max(0, Number(formData.get('stock') || 0)),
    sort_order: Number(formData.get('sort_order') || 0),
    image,
  }

  const res = await callLaravelAdmin(`/products/${id}`, 'PUT', payload)
  refreshProductRoutes()
  if (!res.ok) {
    redirect(`/admin/products?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/products?saved=updated')
}

export async function toggleProductStatusAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const nextActive = formData.get('active') === 'true'
  if (!id) redirect('/admin/products?error=Invalid+product+ID')

  const res = await callLaravelAdmin(`/products/${id}`, 'PUT', { active: nextActive })
  refreshProductRoutes()
  if (!res.ok) {
    redirect(`/admin/products?error=${encodeURIComponent(res.error)}`)
  }
  redirect(`/admin/products?saved=${nextActive ? 'activated' : 'stopped'}`)
}

export async function deleteProductAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/products?error=Invalid+product+ID')

  const res = await callLaravelAdmin(`/products/${id}`, 'DELETE')
  refreshProductRoutes()
  if (!res.ok) {
    redirect(`/admin/products?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/products?saved=deleted')
}

export async function updateOrderStatusAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const status = String(formData.get('status') || 'pending')
  const returnToRaw = formData.get('returnTo')
  const returnTo =
    typeof returnToRaw === 'string' && returnToRaw.startsWith('/admin/orders')
      ? returnToRaw
      : '/admin/orders'
  if (!id) redirect('/admin/orders?error=Invalid+order+ID')

  const res = await callLaravelAdmin(`/orders/${id}`, 'PATCH', { status })
  revalidatePath('/admin/orders')
  revalidatePath(`/admin/orders/${id}`)
  if (!res.ok) {
    redirect(`${returnTo}?error=${encodeURIComponent(res.error)}`)
  }

  const notifyCustomer = formData.get('notify_customer') === 'true' || formData.get('notify_customer') === 'on'
  const customMessage = String(formData.get('custom_message') || '').trim()

  if (notifyCustomer) {
    const order = (await laravelApi.getAdminOrder(id).catch(() => null)) as LaravelOrder | null
    const email = order?.customer_email || String(formData.get('customer_email') || '')
    const name = order?.customer_name || 'Customer'
    const orderNumber = order?.order_number || `RN-${id}`

    const defaultMap: Record<string, string> = {
      pending: `We have received your skincare order (${orderNumber}). We will confirm it shortly.`,
      confirmed: `Great news! Your skincare order (${orderNumber}) is CONFIRMED and being prepared.`,
      shipped: `Your skincare order (${orderNumber}) has been SHIPPED and is on the way to you!`,
      completed: `Your skincare order (${orderNumber}) has been DELIVERED. Thank you for choosing Renee Niuvell Spa!`,
      cancelled: `Your skincare order (${orderNumber}) has been cancelled. Please contact us if you have any questions.`,
    }
    const bodyText = customMessage || defaultMap[status] || `Your order (${orderNumber}) status is now: ${status.toUpperCase()}.`

    await sendCustomerEmail({
      to: email,
      subject: `Order Update (${orderNumber}) · Renee Niuvell Spa`,
      text: `Hi ${name},\n\n${bodyText}\n\nOrder Number: ${orderNumber}\nStatus: ${status.toUpperCase()}\n\nWarmly,\nRenee Niuvell Spa`,
      html: `
        <h2>Order Update · ${orderNumber}</h2>
        <p>Hi ${name},</p>
        <p>${bodyText.replace(/\n/g, '<br/>')}</p>
        <p><strong>Status:</strong> ${status.toUpperCase()}</p>
        <p>Warmly,<br/>Renee Niuvell Spa</p>
      `,
    })
  }

  redirect(`${returnTo}?saved=${notifyCustomer ? 'order-emailed' : 'order-updated'}`)
}

export async function deleteOrderAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/orders?error=Invalid+order+ID')

  const res = await callLaravelAdmin(`/orders/${id}`, 'DELETE')
  revalidatePath('/admin/orders')
  if (!res.ok) {
    redirect(`/admin/orders?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/orders?saved=order-deleted')
}
