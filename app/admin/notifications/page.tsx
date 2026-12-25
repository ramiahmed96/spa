import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminNotifications, bookingRequests } from '@/lib/schema'
import { isAdmin, markAllNotificationsRead, markNotificationRead } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'

export const dynamic = 'force-dynamic'

const typeLabels: Record<string, string> = {
  booking: 'NEW BOOKING',
  ticket: 'SUPPORT TICKET',
  client: 'NEW CLIENT',
  order: 'NEW ORDER',
}

export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<{ saved?: string; page?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const notifications = db.select().from(adminNotifications).orderBy(desc(adminNotifications.createdAt)).limit(200).all()
  const { paged: pagedNotifications, page, totalPages, totalItems } = paginateSlice(notifications, params.page, 15)
  const unreadCount = notifications.filter((n) => !n.isRead).length
  const newBookingsCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="notifications"
      eyebrow="LIVE ALERTS"
      title="Notifications"
      subtitle="Instant alerts whenever someone submits a booking, opens or replies to a ticket, or registers a new client account."
      newBookingsCount={newBookingsCount}
    >
      {params.saved === 'read' && (
        <p className="price-saved-message admin-banner" role="status">All notifications marked as read.</p>
      )}

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">ACTIVITY FEED</p><h2>Recent alerts ({unreadCount} unread)</h2></div>
          {unreadCount > 0 && (
            <form action={markAllNotificationsRead}>
              <button className="button button-small button-dark" type="submit">Mark all as read</button>
            </form>
          )}
        </div>

        {notifications.length ? (
          <div className="crud-list" style={{ marginTop: 16 }}>
            {pagedNotifications.map((item) => (
              <div className={`notif-card ${item.isRead ? '' : 'notif-unread'}`} key={item.id}>
                <div className="crud-card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span className="status-pill">{typeLabels[item.type] ?? item.type.toUpperCase()}</span>
                    <strong>{item.title}</strong>
                  </div>
                  <span className="booking-created">{item.createdAt.slice(0, 16).replace('T', ' ')}</span>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: 13.5, color: 'var(--muted)' }}>{item.message}</p>
                <div className="crud-card-badges">
                  <a href={item.href} className="button button-small button-dark">View details →</a>
                  {!item.isRead && (
                    <form action={markNotificationRead}>
                      <input type="hidden" name="id" value={item.id} />
                      <button className="button button-small button-outline" type="submit">Mark read</button>
                    </form>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="booking-empty">No notifications yet. New bookings, tickets, and client registrations will appear here.</p>
        )}
        <AdminPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          perPage={15}
          basePath="/admin/notifications"
        />
      </section>
    </AdminShell>
  )
}
