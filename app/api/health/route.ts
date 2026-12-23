import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { db } = await import('@/lib/db')
    const { settings } = await import('@/lib/schema')
    const rows = db.select({ key: settings.key }).from(settings).limit(1).all()
    return NextResponse.json({
      ok: true,
      node: process.version,
      vercel: process.env.VERCEL ?? null,
      settingsCount: rows.length,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json(
      { ok: false, node: process.version, vercel: process.env.VERCEL ?? null, error: message },
      { status: 500 }
    )
  }
}
