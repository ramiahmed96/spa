import { NextResponse } from 'next/server'
import { laravelApi } from '@/lib/laravel-api'

export const dynamic = 'force-dynamic'

export async function GET() {
  const data = await laravelApi.getFrontSite()
  if (!data) {
    return NextResponse.json({ error: 'Laravel API unreachable' }, { status: 502 })
  }
  return NextResponse.json(data)
}
