import { NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminNotifications } from '@/lib/schema'
import { isAdmin } from '@/app/admin/actions'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const unread = db
    .select()
    .from(adminNotifications)
    .where(eq(adminNotifications.isRead, false))
    .orderBy(desc(adminNotifications.createdAt))
    .limit(10)
    .all()

  return NextResponse.json({
    unreadCount: unread.length,
    latest: unread[0] ?? null,
  })
}
