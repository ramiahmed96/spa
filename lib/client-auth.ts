import { cookies, headers } from 'next/headers'
import { SignJWT, jwtVerify } from 'jose'
import { eq } from 'drizzle-orm'
import { db } from './db'
import { blockedIps, clients } from './schema'

const clientCookieName = 'aestheticali_client_session'

function secret() {
  const value = process.env.SESSION_SECRET
  if (!value || value.length < 32) throw new Error('SESSION_SECRET must be set to at least 32 characters.')
  return new TextEncoder().encode(value)
}

export async function getRequestIp(): Promise<string> {
  const h = await headers()
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
  const raw = forwarded || h.get('cf-connecting-ip')?.trim() || h.get('x-real-ip')?.trim() || ''
  if (!raw || raw === '::1' || raw === '127.0.0.1') return 'local'
  return raw.slice(0, 64)
}

export function isIpBlocked(ipAddress: string): boolean {
  const row = db.select({ id: blockedIps.id }).from(blockedIps).where(eq(blockedIps.ipAddress, ipAddress)).get()
  return Boolean(row)
}

export async function setClientSessionCookie(clientId: number) {
  const token = await new SignJWT({ role: 'client' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(clientId))
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret())
  ;(await cookies()).set(clientCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60,
  })
}

export async function clearClientSessionCookie() {
  ;(await cookies()).delete(clientCookieName)
}

export async function getClientSession() {
  try {
    const token = (await cookies()).get(clientCookieName)?.value
    if (!token) return null
    const { payload } = await jwtVerify(token, secret())
    if (payload.role !== 'client' || typeof payload.sub !== 'string') return null
    const clientId = Number(payload.sub)
    if (!Number.isInteger(clientId) || clientId < 1) return null
    return db
      .select({ id: clients.id, name: clients.name, email: clients.email, phone: clients.phone, createdAt: clients.createdAt })
      .from(clients)
      .where(eq(clients.id, clientId))
      .get() ?? null
  } catch {
    return null
  }
}
