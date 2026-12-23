import { NextResponse } from 'next/server'
import { isAdmin } from '@/app/admin/actions'
import { laravelApi } from '@/lib/laravel-api'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const data = await laravelApi.getAdminDashboard()
  if (!data) {
    return NextResponse.json({ error: 'Laravel API unreachable' }, { status: 502 })
  }
  return NextResponse.json(data)
}
