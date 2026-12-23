export async function sendToLaravel(endpoint: string, payload: Record<string, unknown>) {
  const baseUrl = process.env.LARAVEL_API_URL
  if (!baseUrl) return
  try {
    await fetch(`${baseUrl.replace(/\/$/, '')}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    })
  } catch {
    // Non-blocking sync: local Next.js SQLite remains primary if Laravel server is offline
  }
}
