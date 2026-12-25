import { desc, eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { blockedIps, bookingRequests, clientLoginLogs, clients, supportTickets } from '@/lib/schema'
import { formatSlotLabel } from '@/lib/availability'
import { laravelApi, type LaravelAdminBooking } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { blockIpAddress, deleteClientAccount, isAdmin } from '../../actions'

export const dynamic = 'force-dynamic'

export default async function AdminClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  if (!(await isAdmin())) return <AdminLoginScreen />

  const { id } = await params
  const clientId = Number(id)
  const client = Number.isInteger(clientId)
    ? db.select().from(clients).where(eq(clients.id, clientId)).get()
    : undefined

  if (!client) {
    notFound()
  }

  const newBookingsCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length
  const localBookings = db.select().from(bookingRequests).orderBy(desc(bookingRequests.createdAt)).all()
    .filter((b) => b.clientId === client.id || b.email.toLowerCase() === client.email.toLowerCase())

  const remoteAllBookings = (await laravelApi.getAdminBookings()) ?? []
  const remoteClientBookings: LaravelAdminBooking[] = remoteAllBookings.filter(
    (b) => b.client_id === client.id || b.email.toLowerCase() === client.email.toLowerCase()
  )
  const clientBookings: LaravelAdminBooking[] = remoteClientBookings.length
    ? remoteClientBookings
    : localBookings.map((b) => ({
        id: b.id,
        booking_number: `BK-${String(b.id).padStart(6, '0')}`,
        name: b.name,
        email: b.email,
        phone: b.phone,
        service: b.service,
        treatments: '',
        location: b.location,
        requested_date: b.requestedDate,
        requested_time: b.requestedTime,
        message: b.message,
        status: b.status,
        created_at: b.createdAt,
      }))

  const clientOrders = (await laravelApi.getClientOrders(client.id, client.email)) ?? []
  const clientTickets = db.select().from(supportTickets).where(eq(supportTickets.clientId, client.id)).orderBy(desc(supportTickets.updatedAt)).all()
  const logs = db.select().from(clientLoginLogs).orderBy(desc(clientLoginLogs.createdAt)).all()
    .filter((l) => l.clientId === client.id || l.email.toLowerCase() === client.email.toLowerCase())
    .slice(0, 10)
  const blockedSet = new Set(db.select().from(blockedIps).all().map((b) => b.ipAddress))
  const lastLog = logs[0]

  return (
    <AdminShell
      active="clients"
      eyebrow={`CLIENT #${client.id}`}
      title={client.name}
      subtitle={`Joined ${client.createdAt.slice(0, 10)} · ${client.email} · ${client.phone}`}
      newBookingsCount={newBookingsCount}
    >
      <div style={{ marginBottom: 16 }}>
        <a className="button button-small button-outline" href="/admin/clients">
          ← Back to all clients
        </a>
      </div>

      <div className="orders-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="orders-kpi-card">
          <span>Bookings</span>
          <strong>{clientBookings.length}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Product Orders</span>
          <strong>{clientOrders.length}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Support Tickets</span>
          <strong>{clientTickets.length}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Last IP</span>
          <strong style={{ fontSize: 16 }}>{lastLog?.ipAddress ?? '—'}</strong>
        </div>
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">PROFILE &amp; SECURITY</p>
              <h2>Client Account</h2>
            </div>
          </div>

          <div className="crud-card" style={{ marginBottom: 16 }}>
            <p style={{ margin: '0 0 6px', fontSize: 14 }}><strong>Name:</strong> {client.name}</p>
            <p style={{ margin: '0 0 6px', fontSize: 14 }}>
              <strong>Email:</strong>{' '}
              <a href={`mailto:${client.email}`} style={{ textDecoration: 'underline' }}>{client.email}</a>
            </p>
            <p style={{ margin: '0 0 6px', fontSize: 14 }}>
              <strong>Phone:</strong>{' '}
              <a href={`tel:${client.phone.replace(/[^+\d]/g, '')}`} style={{ textDecoration: 'underline' }}>{client.phone}</a>
            </p>
            <p style={{ margin: 0, fontSize: 13, opacity: 0.75 }}>
              <strong>Registered:</strong> {client.createdAt}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {lastLog && !blockedSet.has(lastLog.ipAddress) && (
              <form action={blockIpAddress}>
                <input type="hidden" name="ipAddress" value={lastLog.ipAddress} />
                <input type="hidden" name="reason" value={`Blocked from client detail (${client.email})`} />
                <button className="button button-small button-outline" type="submit">
                  Block IP ({lastLog.ipAddress})
                </button>
              </form>
            )}
            <form action={deleteClientAccount}>
              <input type="hidden" name="id" value={client.id} />
              <button className="button button-small button-outline" type="submit">
                Delete Client Account
              </button>
            </form>
          </div>

          {logs.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <strong style={{ fontSize: 13 }}>Recent Sign-in Activity</strong>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, opacity: 0.85 }}>
                {logs.map((l) => (
                  <li key={l.id}>
                    {l.createdAt.slice(0, 16)} · {l.ipAddress} · {l.status}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">APPOINTMENTS</p>
              <h2>Client Bookings ({clientBookings.length})</h2>
            </div>
          </div>

          {clientBookings.length === 0 ? (
            <p>No bookings from this client yet.</p>
          ) : (
            <div className="crud-list">
              {clientBookings.map((b) => (
                <div className="crud-card" key={b.id}>
                  <div className="crud-card-head">
                    <div>
                      <strong>
                        {b.booking_number} · {b.service}
                      </strong>
                      <div style={{ fontSize: 12.5, opacity: 0.8 }}>
                        {b.location} · {b.requested_date}
                        {b.requested_time ? ` at ${formatSlotLabel(b.requested_time)}` : ''}
                      </div>
                    </div>
                    <span className="status-pill">{b.status.toUpperCase()}</span>
                  </div>
                  {b.treatments && (
                    <div className="order-items-pills" style={{ margin: '8px 0' }}>
                      {b.treatments.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                        <span key={t} className="order-item-pill">{t}</span>
                      ))}
                    </div>
                  )}
                  <a className="button button-small button-outline" href={`/admin/bookings/${b.id}`}>
                    Booking Details →
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="admin-panel" style={{ marginTop: 22 }}>
        <div className="panel-title">
          <div>
            <p className="eyebrow">APOTHECARY PURCHASES</p>
            <h2>Client Product Orders ({clientOrders.length})</h2>
          </div>
        </div>

        {clientOrders.length === 0 ? (
          <p>No product orders from this client yet.</p>
        ) : (
          <div className="crud-list">
            {clientOrders.map((order) => {
              const fmt = (amt: number) =>
                order.currency === 'USD' ? `$${Number(amt).toLocaleString()}` : `${Number(amt).toLocaleString()} EGP`
              return (
                <div className="crud-card" key={order.id}>
                  <div className="crud-card-head">
                    <div>
                      <strong>{order.order_number}</strong>
                      <div style={{ fontSize: 12.5, opacity: 0.8 }}>
                        {fmt(order.total_amount)} · {order.city ? `${order.city} — ` : ''}{order.shipping_address}
                      </div>
                    </div>
                    <span className="status-pill">{order.status.toUpperCase()}</span>
                  </div>
                  {order.items && order.items.length > 0 && (
                    <div className="order-items-pills" style={{ margin: '8px 0' }}>
                      {order.items.map((item) => (
                        <span key={item.id} className="order-item-pill">
                          {item.product_name} × {item.quantity} <b>{fmt(item.subtotal)}</b>
                        </span>
                      ))}
                    </div>
                  )}
                  <a className="button button-small button-outline" href={`/admin/orders/${order.id}`}>
                    Order Details →
                  </a>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </AdminShell>
  )
}
