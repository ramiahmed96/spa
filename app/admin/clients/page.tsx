import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { blockedIps, bookingRequests, clientLoginLogs, clients, supportTickets } from '@/lib/schema'
import { laravelApi, type LaravelAdminBooking, type LaravelOrder } from '@/lib/laravel-api'
import { blockIpAddress, deleteClientAccount, isAdmin } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'

export const dynamic = 'force-dynamic'

export default async function AdminClientsPage({ searchParams }: { searchParams: Promise<{ filter?: string; saved?: string; page?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const filter = params.filter === 'new' ? 'new' : 'all'
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString()

  const allClients = db.select().from(clients).orderBy(desc(clients.createdAt)).all()
  const newClients = allClients.filter((c) => c.createdAt >= sevenDaysAgo)
  const shownClients = filter === 'new' ? newClients : allClients
  const { paged: pagedClients, page, totalPages, totalItems } = paginateSlice(shownClients, params.page, 15)

  const allBookings = db.select().from(bookingRequests).all()
  const allTickets = db.select().from(supportTickets).all()
  const loginLogs = db.select().from(clientLoginLogs).orderBy(desc(clientLoginLogs.createdAt)).all()
  const blocked = db.select().from(blockedIps).all()
  const blockedSet = new Set(blocked.map((b) => b.ipAddress))
  const newBookingsCount = allBookings.filter((b) => b.status === 'new').length

  const dashboard = await laravelApi.getAdminDashboard()
  const remoteOrders = (Array.isArray(dashboard?.orders) ? dashboard.orders : []) as LaravelOrder[]
  const remoteBookings = (Array.isArray(dashboard?.bookings) ? dashboard.bookings : []) as LaravelAdminBooking[]

  return (
    <AdminShell
      active="clients"
      eyebrow="CLIENT DIRECTORY"
      title="Clients & New Signups"
      subtitle="See all registered clients, filter newly joined clients (last 7 days), view their bookings & tickets, or manage access."
      newBookingsCount={newBookingsCount}
    >
      {params.saved === 'deleted' && (
        <p className="price-saved-message admin-banner" role="status">Client account deleted.</p>
      )}

      <div className="admin-stats" aria-label="Clients summary">
        <div className="admin-stat-card">
          <span className="eyebrow">TOTAL CLIENTS</span>
          <strong>{allClients.length}</strong>
          <span>Registered accounts</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">NEW (LAST 7 DAYS)</span>
          <strong>{newClients.length}</strong>
          <span>Recent signups</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">CLIENT BOOKINGS</span>
          <strong>{allBookings.filter((b) => b.clientId !== null).length}</strong>
          <span>Booked via client accounts</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">SUPPORT TICKETS</span>
          <strong>{allTickets.length}</strong>
          <span>{allTickets.filter((t) => t.status === 'open').length} currently open</span>
        </div>
      </div>

      <div className="admin-filter-bar" role="navigation" aria-label="Filter clients">
        <a href="/admin/clients" className={`admin-filter-pill ${filter === 'all' ? 'admin-filter-active' : ''}`}>
          All Clients ({allClients.length})
        </a>
        <a href="/admin/clients?filter=new" className={`admin-filter-pill ${filter === 'new' ? 'admin-filter-active' : ''}`}>
          New Clients · Last 7 Days ({newClients.length})
        </a>
      </div>

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">REGISTERED ACCOUNTS</p><h2>{filter === 'new' ? 'New clients (last 7 days)' : 'All clients'}</h2></div>
          <span className="count-pill">{shownClients.length} shown</span>
        </div>

        {shownClients.length ? (
          <div className="visitor-table-wrap">
            <table className="visitor-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Joined</th>
                  <th>Bookings</th>
                  <th>Orders</th>
                  <th>Tickets</th>
                  <th>Last IP</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedClients.map((client) => {
                  const localBookingCount = allBookings.filter((b) => b.clientId === client.id || b.email.toLowerCase() === client.email.toLowerCase()).length
                  const remoteBookingCount = remoteBookings.filter((b) => b.client_id === client.id || b.email.toLowerCase() === client.email.toLowerCase()).length
                  const bookingCount = Math.max(localBookingCount, remoteBookingCount)
                  const orderCount = remoteOrders.filter((o) => o.client_id === client.id || o.customer_email.toLowerCase() === client.email.toLowerCase()).length
                  const ticketCount = allTickets.filter((t) => t.clientId === client.id).length
                  const lastLog = loginLogs.find((l) => l.clientId === client.id || l.email.toLowerCase() === client.email.toLowerCase())
                  const lastIp = lastLog?.ipAddress ?? '—'
                  const isNew = client.createdAt >= sevenDaysAgo
                  return (
                    <tr key={client.id}>
                      <td>
                        <a href={`/admin/clients/${client.id}`} style={{ textDecoration: 'underline' }}>
                          <strong>{client.name}</strong>
                        </a>
                        {isNew && <span className="status-pill" style={{ marginLeft: 8 }}>NEW</span>}
                      </td>
                      <td><a href={`mailto:${client.email}`}>{client.email}</a></td>
                      <td><a href={`tel:${client.phone.replace(/[^+\d]/g, '')}`}>{client.phone}</a></td>
                      <td>{client.createdAt.slice(0, 10)}</td>
                      <td>{bookingCount}</td>
                      <td>{orderCount}</td>
                      <td>{ticketCount}</td>
                      <td>{lastIp}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <a className="button button-small button-dark" href={`/admin/clients/${client.id}`}>Details →</a>
                          {lastLog && !blockedSet.has(lastLog.ipAddress) && (
                            <form action={blockIpAddress}>
                              <input type="hidden" name="ipAddress" value={lastLog.ipAddress} />
                              <input type="hidden" name="reason" value={`Blocked from client list (${client.email})`} />
                              <button className="button button-small button-outline" type="submit">Block IP</button>
                            </form>
                          )}
                          <form action={deleteClientAccount}>
                            <input type="hidden" name="id" value={client.id} />
                            <button className="button button-small button-outline" type="submit">Delete</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="booking-empty">No clients found in this view yet.</p>
        )}
        <AdminPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          perPage={15}
          basePath="/admin/clients"
          query={{ filter: filter === 'new' ? 'new' : undefined }}
        />
      </section>
    </AdminShell>
  )
}
