import { getLaravelApiBase } from './laravel-api'

export type LaravelWriteResult<T = unknown> = {
  ok: boolean
  status: number
  data?: T
  error?: string
}

export async function sendToLaravel<T = unknown>(
  endpoint: string,
  payload: Record<string, unknown>,
  useAdminToken = false
): Promise<LaravelWriteResult<T>> {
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
    const parsed = await res.json().catch(() => null)
    if (!res.ok) {
      const msg =
        parsed && typeof parsed === 'object' && 'message' in parsed && typeof parsed.message === 'string'
          ? parsed.message
          : `HTTP ${res.status}`
      return { ok: false, status: res.status, error: msg }
    }
    return { ok: true, status: res.status, data: (parsed as T) ?? undefined }
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : 'Network error' }
  }
}

export async function syncTableToLaravel(table: string, action: string, data: Record<string, unknown> = {}) {
  return sendToLaravel('/sync', { table, action, data }, true)
}
