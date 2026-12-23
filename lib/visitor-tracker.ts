import { and, eq, gte } from 'drizzle-orm'
import { headers } from 'next/headers'
import { db } from './db'
import { sendToLaravel } from './laravel-sync'
import { visitorLogs } from './schema'

const SIX_HOURS_MS = 6 * 60 * 60 * 1000

const countryNames: Record<string, string> = {
  EG: 'Egypt',
  US: 'United States',
  SA: 'Saudi Arabia',
  AE: 'United Arab Emirates',
  KW: 'Kuwait',
  QA: 'Qatar',
  GB: 'United Kingdom',
  CA: 'Canada',
  DE: 'Germany',
  FR: 'France',
}

function detectDevice(ua: string): string {
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'Tablet'
  if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'Mobile'
  return 'Desktop'
}

function cleanReferrer(raw: string | null): string {
  if (!raw) return 'Direct'
  try {
    const url = new URL(raw)
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return 'Direct'
    return url.hostname.replace(/^www\./, '')
  } catch {
    return 'Direct'
  }
}

function extractIp(h: Headers): string {
  const forwarded = h.get('x-forwarded-for')?.split(',')[0]?.trim()
  const raw = forwarded || h.get('cf-connecting-ip')?.trim() || h.get('x-real-ip')?.trim() || ''
  if (!raw || raw === '::1' || raw === '127.0.0.1') return 'local'
  return raw.slice(0, 64)
}

export async function recordPageVisit(lang: 'en' | 'ar') {
  try {
    const h = await headers()
    if (h.get('next-router-prefetch') || h.get('purpose') === 'prefetch') return

    const ua = h.get('user-agent') ?? ''
    if (/bot|crawler|spider|headless|curl|wget/i.test(ua)) return

    const ipAddress = extractIp(h)
    const sixHoursAgo = new Date(Date.now() - SIX_HOURS_MS).toISOString()
    const recentSameIp = db
      .select({ id: visitorLogs.id })
      .from(visitorLogs)
      .where(and(eq(visitorLogs.ipAddress, ipAddress), gte(visitorLogs.createdAt, sixHoursAgo)))
      .limit(1)
      .get()

    if (recentSameIp) return

    const rawCountry = (
      h.get('x-vercel-ip-country') ||
      h.get('cf-ipcountry') ||
      h.get('x-country-code') ||
      ''
    ).trim().toUpperCase()

    const rawCity = (
      h.get('x-vercel-ip-city') ||
      h.get('cf-ipcity') ||
      ''
    ).trim()

    let country = rawCountry ? (countryNames[rawCountry] ?? rawCountry) : ''
    const city = rawCity ? decodeURIComponent(rawCity) : ''

    if (!country) {
      const acceptLang = h.get('accept-language') ?? ''
      if (acceptLang.includes('ar-EG')) country = 'Egypt'
      else if (acceptLang.includes('en-US')) country = 'United States'
      else country = 'Local / Direct'
    }

    db.insert(visitorLogs).values({
      ipAddress,
      path: lang === 'ar' ? '/?lang=ar' : '/',
      lang,
      country,
      city,
      referrer: cleanReferrer(h.get('referer')),
      device: detectDevice(ua),
      createdAt: new Date().toISOString(),
    }).run()

    void sendToLaravel('/visitors', {
      ip_address: ipAddress,
      path: lang === 'ar' ? '/?lang=ar' : '/',
      lang,
      country,
      city,
      referrer: cleanReferrer(h.get('referer')),
      device: detectDevice(ua),
    })
  } catch {
    // Never let analytics recording interrupt rendering
  }
}
