import { getLaravelApiBase } from './laravel-api'

export type LaravelWriteResult = {
  ok: boolean
  status: number
  error?: string
}

export async function sendToLaravel(
  endpoint: string,
  payload: Record<string, unknown>,
  useAdminToken = false
): Promise<LaravelWriteResult> {
  const baseUrl = getLaravelApiBase()
  const token = process.env.LARAVEL_API_TOKEN || ''
  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(useAdminToken && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      return { ok: false, status: res.status, error: `HTTP ${res.status}` }
    }
    return { ok: true, status: res.status }
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function syncTableToLaravel(table: string, action: string, data: Record<string, unknown> = {}) {
  return sendToLaravel('/sync', { table, action, data }, true)
}
