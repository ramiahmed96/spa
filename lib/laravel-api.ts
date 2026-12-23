const DEFAULT_LARAVEL_API = 'https://api-spa.mr-zynqor.lat/api'

export function getLaravelApiBase() {
  return (process.env.LARAVEL_API_URL || DEFAULT_LARAVEL_API).replace(/\/$/, '')
}

async function fetchFromLaravel<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${getLaravelApiBase()}${path}`, {
      headers: { Accept: 'application/json' },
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
  getFrontSite: () => fetchFromLaravel<Record<string, unknown>>('/site'),
  getBranches: () => fetchFromLaravel<unknown[]>('/branches'),
  getAdminDashboard: () => fetchFromLaravel<Record<string, unknown>>('/admin/dashboard'),
  getAdminBookings: () => fetchFromLaravel<unknown[]>('/bookings'),
  getAdminClients: () => fetchFromLaravel<unknown[]>('/clients'),
  getAdminTickets: () => fetchFromLaravel<unknown[]>('/tickets'),
  getAdminVisitors: (page = 1) => fetchFromLaravel<Record<string, unknown>>(`/visitors?page=${page}`),
}
