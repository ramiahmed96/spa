import { eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { formatSlotLabel } from '@/lib/availability'
import { laravelApi, type LaravelAdminBooking } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { deleteBookingRequest, isAdmin, updateBookingStatus } from '../../actions'

export const dynamic = 'force-dynamic'

function stepIndex(status: string) {
  if (status === 'confirmed') return 3
  if (status === 'contacted') return 2
  if (status === 'closed') return 0
  return 1
}

export default async function AdminBookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; emailed?: string }>
}) {
  if (!(await isAdmin())) return <AdminLoginScreen />

  const { id } = await params
  const sp = await searchParams

  let booking: LaravelAdminBooking | null = await laravelApi.getAdminBooking(id)
  if (!booking || !booking.id) {
    const localRow = db.select().from(bookingRequests).where(eq(bookingRequests.id, Number(id))).get()
    if (localRow) {
      booking = {
        id: localRow.id,
        booking_number: `BK-${String(localRow.id).padStart(6, '0')}`,
        name: localRow.name,
        email: localRow.email,
        phone: localRow.phone,
        service: localRow.service,
        treatments: '',
        location: localRow.location,
        requested_date: localRow.requestedDate,
        requested_time: localRow.requestedTime,
        message: localRow.message,
        status: localRow.status,
        client_id: localRow.clientId,
        created_at: localRow.createdAt,
      }
    }
  }

  if (!booking || !booking.id) {
    notFound()
  }

  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length
  const code = booking.booking_number || `BK-${String(booking.id).padStart(6, '0')}`
  const step = stepIndex(booking.status)
  const treatments = (booking.treatments || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)

  return (
    <AdminShell
      active="bookings"
      eyebrow={`BOOKING ${code}`}
      title={`Booking ${code}`}
      subtitle={`Requested by ${booking.name}${booking.created_at ? ` · Received ${booking.created_at}` : ''}`}
      newBookingsCount={newCount}
    >
      {sp.saved === 'updated' && (
        <p className="price-saved-message admin-banner" role="status">
          {sp.emailed === '1' ? 'Booking status updated & email sent to guest!' : 'Booking status updated.'}
        </p>
      )}

      <div style={{ marginBottom: 16 }}>
        <a className="button button-small button-outline" href="/admin/bookings">
          ← Back to all bookings
        </a>
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">GUEST INFORMATION</p>
              <h2>{booking.name}</h2>
            </div>
            <span className={`order-status-badge booking-status-${booking.status.toLowerCase()}`}>
              {booking.status.toUpperCase()}
            </span>
          </div>

          <div className="crud-list">
            <div className="crud-card">
              <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>
                <strong>Booking Number:</strong> {code}
              </p>
              <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>
                <strong>Phone / WhatsApp:</strong>{' '}
                <a href={`tel:${booking.phone.replace(/[^+\d]/g, '')}`} style={{ textDecoration: 'underline' }}>
                  {booking.phone}
                </a>
              </p>
              <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>
                <strong>Email:</strong>{' '}
                <a href={`mailto:${booking.email}`} style={{ textDecoration: 'underline' }}>
                  {booking.email}
                </a>
              </p>
              <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>
                <strong>Client Account ID:</strong> {booking.client_id ? `#${booking.client_id}` : 'Guest booking'}
              </p>
              {booking.created_at && (
                <p style={{ margin: 0, fontSize: 12.5, opacity: 0.75 }}>
                  <strong>Created At:</strong> {booking.created_at}
                </p>
              )}
            </div>
          </div>

          {booking.status !== 'closed' && (
            <div className="tracker-steps" style={{ marginTop: 16 }}>
              <span className={step >= 1 ? 'tracker-step-done' : ''}>1. Requested</span>
              <span className={step >= 2 ? 'tracker-step-done' : ''}>2. Contacted</span>
              <span className={step >= 3 ? 'tracker-step-done' : ''}>3. Confirmed</span>
            </div>
          )}

          <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
            <form action={updateBookingStatus} className="admin-form" style={{ padding: 14, borderRadius: 12, background: 'var(--cream)', border: '1px solid var(--border)' }}>
              <input type="hidden" name="id" value={booking.id} />
              <input type="hidden" name="customer_email" value={booking.email} />
              <input type="hidden" name="returnTo" value={`/admin/bookings/${booking.id}?saved=updated`} />
              <div className="admin-inline-fields">
                <label>
                  Booking Status
                  <select name="status" defaultValue={booking.status} aria-label="Booking status">
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 22 }}>
                  <input type="checkbox" name="notify_customer" value="true" defaultChecked />
                  <span>Send email notification to {booking.email}</span>
                </label>
              </div>
              <label>
                Email message (leave blank for default status message, or write your own)
                <textarea name="custom_message" rows={2} placeholder="Optional custom message to send to the guest..." />
              </label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="button button-small button-dark" type="submit">
                  Update status &amp; notify
                </button>
              </div>
            </form>

            <form action={deleteBookingRequest}>
              <input type="hidden" name="id" value={booking.id} />
              <input type="hidden" name="returnTo" value="/admin/bookings?saved=deleted" />
              <button className="button button-small button-outline" type="submit">
                Delete booking
              </button>
            </form>
          </div>
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">APPOINTMENT DETAILS</p>
              <h2>{booking.service}</h2>
            </div>
          </div>

          <div className="crud-list">
            <div className="crud-card">
              <p style={{ margin: '0 0 6px', fontSize: 14 }}>
                <strong>Branch / Location:</strong> {booking.location}
              </p>
              <p style={{ margin: '0 0 6px', fontSize: 14 }}>
                <strong>Requested Date:</strong> {booking.requested_date || 'No preference'}
              </p>
              <p style={{ margin: '0 0 6px', fontSize: 14 }}>
                <strong>Requested Time:</strong>{' '}
                {booking.requested_time ? formatSlotLabel(booking.requested_time) : 'No preference'}
              </p>
            </div>

            <div className="crud-card">
              <strong>Selected Treatments ({treatments.length})</strong>
              {treatments.length > 0 ? (
                <div className="order-items-pills" style={{ marginTop: 10 }}>
                  {treatments.map((t) => (
                    <span key={t} className="order-item-pill">
                      {t}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ margin: '6px 0 0', fontSize: 13, opacity: 0.75 }}>No specific treatments selected.</p>
              )}
            </div>

            <div className="crud-card">
              <strong>Guest Notes / Message</strong>
              <p style={{ margin: '6px 0 0', fontSize: 13.5, whiteSpace: 'pre-line', opacity: 0.9 }}>
                {booking.message || 'No additional notes provided.'}
              </p>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  )
}
