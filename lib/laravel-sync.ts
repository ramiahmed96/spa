export async function sendToLaravel(endpoint: string, payload: Record<string, unknown>) {
  const baseUrl = process.env.LARAVEL_API_URL || 'https://api-spa.mr-zynqor.lat/api'
  try {
    await fetch(`${baseUrl.replace(/\/$/, '')}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    })
  } catch {
    // Non-blocking sync: local SQLite remains primary if Laravel API is unreachable
  }
}

export async function syncTableToLaravel(table: string, action: string, data: Record<string, unknown> = {}) {
  await sendToLaravel('/sync', { table, action, data })
}
