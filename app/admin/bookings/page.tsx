import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { deleteBookingRequest, isAdmin, updateBookingStatus } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

const statusFilters = ['all', 'new', 'contacted', 'confirmed', 'closed'] as const

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<{ status?: string; saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const filter = statusFilters.includes((params.status as typeof statusFilters[number]) ?? 'all') ? (params.status ?? 'all') : 'all'
  const allRows = db.select().from(bookingRequests).orderBy(desc(bookingRequests.createdAt)).limit(100).all()
  const newCount = allRows.filter((r) => r.status === 'new').length
  const rows = filter === 'all' ? allRows : db.select().from(bookingRequests).where(eq(bookingRequests.status, filter)).orderBy(desc(bookingRequests.createdAt)).limit(100).all()

  return (
    <AdminShell
      active="bookings"
      eyebrow="GUEST REQUESTS"
      title="Booking requests"
      subtitle="Review appointment requests from Cairo and Philadelphia and update their confirmation status."
      newBookingsCount={newCount}
    >
      {params.saved === 'deleted' && (
        <p className="price-saved-message admin-banner" role="status">Booking deleted.</p>
      )}
      <div className="admin-filter-bar" role="navigation" aria-label="Filter bookings by status">
        {statusFilters.map((item) => (
          <a key={item} href={item === 'all' ? '/admin/bookings' : `/admin/bookings?status=${item}`} className={`admin-filter-pill ${filter === item ? 'admin-filter-active' : ''}`}>
            {item === 'all' ? `All (${allRows.length})` : `${item.charAt(0).toUpperCase() + item.slice(1)} (${allRows.filter((r) => r.status === item).length})`}
          </a>
        ))}
      </div>

      <section className="admin-panel booking-management" id="bookings-panel">
        <div className="panel-title">
          <div><p className="eyebrow">INBOX</p><h2>{filter === 'all' ? 'All requests' : `${filter.charAt(0).toUpperCase() + filter.slice(1)} requests`}</h2></div>
          <span className="count-pill">{rows.length} shown</span>
        </div>
        {rows.length ? (
          <ul className="booking-list">
            {rows.map((request) => (
              <li key={request.id}>
                <div className="booking-guest">
                  <strong>{request.name}</strong>
                  <a href={`mailto:${request.email}`}>{request.email}</a>
                  <a href={`tel:${request.phone.replace(/[^+\d]/g, '')}`}>{request.phone}</a>
                </div>
                <div className="booking-details">
                  <span><strong>Service:</strong> {request.service}</span>
                  <span><strong>Location:</strong> {request.location}</span>
                  <span><strong>Date &amp; time:</strong> {request.requestedDate || 'No preference'}{request.requestedTime ? ` at ${request.requestedTime}` : ''}</span>
                  {request.message && <p>{request.message}</p>}
                  <span className="booking-created">Received {request.createdAt.slice(0, 10)}</span>
                </div>
                <div className="booking-actions-col">
                  <form action={updateBookingStatus} className="booking-status-form">
                    <input type="hidden" name="id" value={request.id} />
                    <input type="hidden" name="returnTo" value={filter === 'all' ? '/admin/bookings' : `/admin/bookings?status=${filter}`} />
                    <label>Status
                      <select name="status" defaultValue={request.status}>
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="closed">Closed</option>
                      </select>
                    </label>
                    <button className="button button-small button-outline" type="submit">Update</button>
                  </form>
                  <form action={deleteBookingRequest}>
                    <input type="hidden" name="id" value={request.id} />
                    <input type="hidden" name="returnTo" value={filter === 'all' ? '/admin/bookings?saved=deleted' : `/admin/bookings?status=${filter}&saved=deleted`} />
                    <button className="button button-small button-outline" type="submit">Delete</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="booking-empty">No booking requests match this filter.</p>
        )}
      </section>
    </AdminShell>
  )
}
