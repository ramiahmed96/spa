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

export const laravelApi = {
  getHealth: () => fetchFromLaravel<Record<string, unknown>>('/health'),
  getFrontSite: () => fetchFromLaravel<LaravelSiteData>('/site'),
  getBranches: () => fetchFromLaravel<unknown[]>('/branches'),
  getAdminDashboard: () => fetchFromLaravel<Record<string, unknown>>('/admin/dashboard', true),
  getAdminBookings: () => fetchFromLaravel<unknown[]>('/bookings', true),
  getAdminClients: () => fetchFromLaravel<unknown[]>('/clients', true),
  getAdminTickets: () => fetchFromLaravel<unknown[]>('/tickets', true),
  getAdminVisitors: (page = 1) => fetchFromLaravel<Record<string, unknown>>(`/visitors?page=${page}`, true),
}
