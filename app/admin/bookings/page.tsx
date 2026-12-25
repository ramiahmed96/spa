import { desc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { formatSlotLabel } from '@/lib/availability'
import { laravelApi, type LaravelAdminBooking } from '@/lib/laravel-api'
import { deleteBookingRequest, isAdmin, updateBookingStatus } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'

export const dynamic = 'force-dynamic'

const statusFilters = ['all', 'new', 'contacted', 'confirmed', 'closed'] as const

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; saved?: string; emailed?: string; q?: string; page?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const filter = statusFilters.includes((params.status as (typeof statusFilters)[number]) ?? 'all')
    ? (params.status ?? 'all')
    : 'all'
  const query = (params.q || '').trim().toLowerCase()

  const remoteBookings = await laravelApi.getAdminBookings()
  const allRows: LaravelAdminBooking[] = remoteBookings?.length
    ? remoteBookings
    : db
        .select()
        .from(bookingRequests)
        .orderBy(desc(bookingRequests.createdAt))
        .limit(200)
        .all()
        .map((r) => ({
          id: r.id,
          booking_number: `BK-${String(r.id).padStart(6, '0')}`,
          name: r.name,
          email: r.email,
          phone: r.phone,
          service: r.service,
          treatments: '',
          location: r.location,
          requested_date: r.requestedDate,
          requested_time: r.requestedTime,
          message: r.message,
          status: r.status,
          created_at: r.createdAt,
        }))

  const countByStatus = (s: string) => allRows.filter((r) => r.status === s).length
  const newCount = countByStatus('new')

  const rows = allRows.filter((r) => {
    const matchesStatus = filter === 'all' || r.status === filter
    const matchesQuery =
      !query ||
      (r.booking_number || '').toLowerCase().includes(query) ||
      r.name.toLowerCase().includes(query) ||
      r.email.toLowerCase().includes(query) ||
      r.phone.toLowerCase().includes(query) ||
      r.service.toLowerCase().includes(query) ||
      (r.treatments || '').toLowerCase().includes(query) ||
      r.location.toLowerCase().includes(query)
    return matchesStatus && matchesQuery
  })
  const { paged: pagedRows, page, totalPages, totalItems } = paginateSlice(rows, params.page, 10)

  return (
    <AdminShell
      active="bookings"
      eyebrow="GUEST APPOINTMENTS"
      title="Booking Requests"
      subtitle="Review appointments, filter by status, search by booking number, and open full booking details."
      newBookingsCount={newCount}
    >
      {params.saved === 'deleted' && (
        <p className="price-saved-message admin-banner" role="status">
          Booking deleted.
        </p>
      )}
      {params.emailed === '1' && (
        <p className="price-saved-message admin-banner" role="status">
          Booking status updated &amp; email sent to the guest!
        </p>
      )}

      {/* KPI Cards */}
      <div className="orders-kpi-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <div className="orders-kpi-card">
          <span>Total Bookings</span>
          <strong>{allRows.length}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>New</span>
          <strong>{countByStatus('new')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Contacted</span>
          <strong>{countByStatus('contacted')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Confirmed</span>
          <strong>{countByStatus('confirmed')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Closed</span>
          <strong>{countByStatus('closed')}</strong>
        </div>
      </div>

      <section className="admin-panel orders-panel" id="bookings-panel">
        <div className="orders-toolbar">
          <div className="orders-tabs" role="tablist" aria-label="Filter bookings by status">
            {statusFilters.map((item) => {
              const count = item === 'all' ? allRows.length : countByStatus(item)
              const href =
                item === 'all'
                  ? `/admin/bookings${query ? `?q=${encodeURIComponent(query)}` : ''}`
                  : `/admin/bookings?status=${item}${query ? `&q=${encodeURIComponent(query)}` : ''}`
              return (
                <a key={item} href={href} className={`orders-tab ${filter === item ? 'is-active' : ''}`}>
                  <span>{item.charAt(0).toUpperCase() + item.slice(1)}</span>
                  <span className="orders-tab-count">{count}</span>
                </a>
              )
            })}
          </div>

          <form method="GET" action="/admin/bookings" className="orders-search-form">
            {filter !== 'all' && <input type="hidden" name="status" value={filter} />}
            <input
              type="search"
              name="q"
              defaultValue={params.q || ''}
              placeholder="Search BK-..., name, phone, treatment..."
              aria-label="Search bookings"
            />
            <button className="button button-small button-dark" type="submit">
              Search
            </button>
          </form>
        </div>

        {rows.length === 0 ? (
          <div className="orders-empty-state">
            <p>No booking requests match this filter.</p>
            {(filter !== 'all' || query) && (
              <a href="/admin/bookings" className="button button-small button-outline">
                Reset filters
              </a>
            )}
          </div>
        ) : (
          <div className="orders-list">
            {pagedRows.map((request) => {
              const treatmentList = (request.treatments || '')
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
              const code = request.booking_number || `BK-${String(request.id).padStart(6, '0')}`
              return (
                <article className="order-row-card" key={request.id}>
                  <div className="order-row-top">
                    <div className="order-row-id">
                      <a href={`/admin/bookings/${request.id}`} className="order-number-link">
                        {code}
                      </a>
                      <span className={`order-status-badge booking-status-${request.status.toLowerCase()}`}>
                        {request.status.toUpperCase()}
                      </span>
                      {request.created_at && (
                        <span className="order-date">Received {request.created_at.slice(0, 16)}</span>
                      )}
                    </div>
                    <div className="order-row-total" style={{ fontSize: 15 }}>
                      {request.requested_date || 'No date'}
                      {request.requested_time ? ` · ${formatSlotLabel(request.requested_time)}` : ''}
                    </div>
                  </div>

                  <div className="order-row-body">
                    <div className="order-col-customer">
                      <strong>{request.name}</strong>
                      <div className="order-meta-line">
                        <a href={`tel:${request.phone.replace(/[^+\d]/g, '')}`}>{request.phone}</a>
                        <span> · </span>
                        <a href={`mailto:${request.email}`}>{request.email}</a>
                      </div>
                      <div className="order-meta-line">
                        <strong>Branch:</strong> {request.location}
                      </div>
                    </div>

                    <div className="order-col-items">
                      <div className="order-items-pills">
                        <span className="order-item-pill">
                          <strong>{request.service}</strong>
                        </span>
                        {treatmentList.map((t) => (
                          <span key={t} className="order-item-pill">
                            {t}
                          </span>
                        ))}
                      </div>
                      {request.message && (
                        <div className="order-note-pill" style={{ whiteSpace: 'pre-line' }}>
                          {request.message}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="order-row-actions">
                    <form action={updateBookingStatus} className="order-status-form" style={{ flex: 1 }}>
                      <input type="hidden" name="id" value={request.id} />
                      <input type="hidden" name="customer_email" value={request.email} />
                      <input
                        type="hidden"
                        name="returnTo"
                        value={filter === 'all' ? '/admin/bookings' : `/admin/bookings?status=${filter}`}
                      />
                      <select name="status" defaultValue={request.status} aria-label={`Status for ${code}`}>
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="closed">Closed</option>
                      </select>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                        <input type="checkbox" name="notify_customer" value="true" />
                        <span>Email guest</span>
                      </label>
                      <input
                        type="text"
                        name="custom_message"
                        placeholder="Optional custom email note (blank = default)"
                        style={{ flex: '1 1 200px', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12.5 }}
                      />
                      <button className="button button-small button-dark" type="submit">
                        Save status
                      </button>
                    </form>

                    <div className="order-row-links">
                      <a className="button button-small button-outline" href={`/admin/bookings/${request.id}`}>
                        Booking Details →
                      </a>
                      <form action={deleteBookingRequest}>
                        <input type="hidden" name="id" value={request.id} />
                        <input
                          type="hidden"
                          name="returnTo"
                          value={
                            filter === 'all'
                              ? '/admin/bookings?saved=deleted'
                              : `/admin/bookings?status=${filter}&saved=deleted`
                          }
                        />
                        <button className="button button-small button-outline" type="submit">
                          Delete
                        </button>
                      </form>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        <AdminPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          perPage={10}
          basePath="/admin/bookings"
          query={{ status: filter !== 'all' ? filter : undefined, q: params.q }}
        />
      </section>
    </AdminShell>
  )
}
