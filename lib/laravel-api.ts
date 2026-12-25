import { eq } from 'drizzle-orm'
import { db } from './db'
import { settings } from './schema'

const DEFAULT_LARAVEL_API = 'https://api-spa.mr-zynqor.lat/api'

export function getLaravelApiBase() {
  try {
    const dbUrl = db.select({ value: settings.value }).from(settings).where(eq(settings.key, 'laravel_api_url')).get()?.value
    if (dbUrl && dbUrl.trim()) return dbUrl.trim().replace(/\/$/, '')
  } catch {
    // fallback if DB not ready
  }
  return (process.env.LARAVEL_API_URL || DEFAULT_LARAVEL_API).replace(/\/$/, '')
}

export type LaravelSiteData = {
  branches?: Array<{
    id: number
    slug: string
    name: string
    city: string
    city_arabic?: string
    region: string
    region_arabic?: string
    address: string
    phone?: string
    image?: string | null
    is_open: boolean | number
    closed_note?: string
    avail_days?: string
    avail_start?: string
    avail_end?: string
  }>
  services?: Array<{
    id: number
    title: string
    description: string
    button_label: string
    href: string
    active: boolean | number
  }>
  offers?: Array<{
    id: number
    title: string
    description: string
    badge: string | null
    href: string | null
    active: boolean | number
  }>
  prices?: Array<{
    id: number
    group_key: string
    name: string
    name_arabic: string
    duration: string | null
    duration_arabic: string | null
    price: number
    price_usd: number
  }>
  gallery?: Array<{
    id: number
    title: string
    alt: string
    image: string
  }>
  products?: LaravelProduct[]
  categories?: LaravelCategory[]
  contact_profiles?: Array<{
    id: number
    label: string
    phone: string
    whatsapp: string | null
    email: string
    address: string
    notice_text: string
    is_active: boolean | number
  }>
  settings?: Record<string, string>
  booked_slots?: Array<{
    location: string
    requested_date: string
    requested_time: string
  }>
  blocked_slots?: Array<{
    id: number
    location: string
    date: string
    time_slot: string
    reason: string
  }>
}

async function fetchFromLaravel<T>(path: string, useAdminToken = false): Promise<T | null> {
  try {
    const token = process.env.LARAVEL_API_TOKEN || ''
    const res = await fetch(`${getLaravelApiBase()}${path}`, {
      headers: {
        Accept: 'application/json',
        ...(useAdminToken && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export type LaravelCategory = {
  id: number
  slug: string
  name: string
  name_arabic?: string
  active: boolean | number
  sort_order?: number
}

export type LaravelBookingLookup = {
  id: number
  booking_number: string
  name: string
  service: string
  treatments?: string
  location: string
  requested_date: string
  requested_time: string
  message: string
  status: string
  created_at?: string
}

export type LaravelAdminBooking = LaravelBookingLookup & {
  email: string
  phone: string
  client_id?: number | null
  updated_at?: string
}

export type LaravelOrder = {
  id: number
  client_id?: number | null
  order_number: string
  customer_name: string
  customer_email: string
  customer_phone: string
  city: string
  shipping_address: string
  currency: 'EGP' | 'USD'
  subtotal_amount?: number
  tax_amount?: number
  shipping_amount?: number
  total_amount: number
  notes?: string
  status: string
  created_at?: string
  updated_at?: string
  items?: Array<{
    id: number
    product_id?: number | null
    product_name: string
    unit_price: number
    quantity: number
    subtotal: number
  }>
}

export type LaravelGiftCard = {
  id: number
  code: string
  currency: 'EGP' | 'USD'
  amount: number
  branch: string
  service?: string
  sender_name: string
  sender_phone: string
  sender_email: string
  recipient_name: string
  recipient_contact?: string
  message?: string
  status: string
  admin_note?: string
  created_at?: string
}

export type LaravelProduct = {
  id: number
  slug: string
  name: string
  name_arabic?: string
  category: string
  category_arabic?: string
  size?: string
  short_description?: string
  short_description_arabic?: string
  description: string
  description_arabic?: string
  ingredients?: string
  how_to_use?: string
  meta_title?: string
  meta_description?: string
  meta_keywords?: string
  price_egp: number
  price_usd: number
  image: string
  stock: number
  active: boolean | number
  sort_order?: number
}

export const laravelApi = {
  getHealth: () => fetchFromLaravel<Record<string, unknown>>('/health'),
  getFrontSite: () => fetchFromLaravel<LaravelSiteData>('/site'),
  getBranches: () => fetchFromLaravel<unknown[]>('/branches'),
  getProducts: () => fetchFromLaravel<LaravelProduct[]>('/products'),
  getCategories: () => fetchFromLaravel<LaravelCategory[]>('/categories'),
  getProduct: (slugOrId: string | number) => fetchFromLaravel<LaravelProduct>(`/products/${encodeURIComponent(String(slugOrId))}`),
  getAdminDashboard: () => fetchFromLaravel<Record<string, unknown>>('/admin/dashboard', true),
  getAdminBookings: () => fetchFromLaravel<LaravelAdminBooking[]>('/bookings', true),
  getAdminBooking: (id: number | string) => fetchFromLaravel<LaravelAdminBooking>(`/bookings/${id}`, true),
  getAdminClients: () => fetchFromLaravel<unknown[]>('/clients', true),
  getAdminTickets: () => fetchFromLaravel<unknown[]>('/tickets', true),
  getAdminOrders: () => fetchFromLaravel<unknown[]>('/orders', true),
  getAdminGiftCards: () => fetchFromLaravel<LaravelGiftCard[]>('/gift-cards', true),
  getAdminGiftCard: (id: number | string) => fetchFromLaravel<LaravelGiftCard>(`/gift-cards/${id}`, true),
  lookupGiftCards: (query: string) =>
    fetchFromLaravel<LaravelGiftCard[]>(`/gift-cards/lookup?query=${encodeURIComponent(query)}`),
  getAdminOrder: (id: number | string) => fetchFromLaravel<Record<string, unknown>>(`/orders/${id}`, true),
  getClientOrders: (clientId: number, email?: string) =>
    fetchFromLaravel<LaravelOrder[]>(
      `/orders/by-client?client_id=${encodeURIComponent(String(clientId))}&email=${encodeURIComponent(email || '')}`,
      true
    ),
  trackOrder: (orderNumber: string, contact: string) =>
    fetchFromLaravel<LaravelOrder>(
      `/orders/track?order_number=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(contact)}`
    ),
  lookupBookings: (query: string) =>
    fetchFromLaravel<LaravelBookingLookup[]>(`/bookings/lookup?query=${encodeURIComponent(query)}`),
  getAdminVisitors: (page = 1) => fetchFromLaravel<Record<string, unknown>>(`/visitors?page=${page}`, true),
}
