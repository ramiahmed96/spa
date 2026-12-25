import { asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, branches, clients, galleryImages, menuPrices, offers, services, supportTickets, visitorLogs } from '@/lib/schema'
import { laravelApi, type LaravelAdminBooking, type LaravelCategory, type LaravelOrder, type LaravelProduct } from '@/lib/laravel-api'
import { isAdmin, toggleBranch } from './actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen error={params.error} />

  const dashboard = await laravelApi.getAdminDashboard()

  const remoteBranches = Array.isArray(dashboard?.branches)
    ? (dashboard.branches as Array<{ id: number; name: string; city: string; region: string; is_open: boolean | number }>).map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        region: b.region,
        countryLabel: b.region,
        isOpen: Boolean(b.is_open),
      }))
    : null
  const branchRows = remoteBranches ?? db.select().from(branches).orderBy(asc(branches.sortOrder), asc(branches.id)).all()
  const stats = (dashboard?.stats && typeof dashboard.stats === 'object' ? dashboard.stats : null) as Record<string, number> | null
  const openBranchCount = stats?.open_branches ?? branchRows.filter((b) => b.isOpen).length

  const localServices = db.select().from(services).all()
  const localOffers = db.select().from(offers).all()
  const localPrices = db.select().from(menuPrices).all()
  const localGallery = db.select().from(galleryImages).all()
  const localBookings = db.select().from(bookingRequests).orderBy(desc(bookingRequests.createdAt)).all()
  const localClients = db.select().from(clients).all()
  const localTickets = db.select().from(supportTickets).all()
  const localVisitors = db.select().from(visitorLogs).all()

  const remoteBookings = Array.isArray(dashboard?.bookings) ? (dashboard.bookings as LaravelAdminBooking[]) : null
  const remoteOrders = Array.isArray(dashboard?.orders) ? (dashboard.orders as LaravelOrder[]) : []
  const remoteProducts = Array.isArray(dashboard?.products) ? (dashboard.products as LaravelProduct[]) : []
  const remoteCategories = Array.isArray(dashboard?.categories) ? (dashboard.categories as LaravelCategory[]) : []
  const remoteClients = Array.isArray(dashboard?.clients) ? dashboard.clients : null
  const remoteTickets = Array.isArray(dashboard?.tickets) ? (dashboard.tickets as Array<{ status?: string }>) : null
  const remoteVisitors = Array.isArray(dashboard?.visitors) ? dashboard.visitors : null

  const allBookings: LaravelAdminBooking[] = remoteBookings ?? localBookings.map((b) => ({
    id: b.id,
    booking_number: `BK-${String(b.id).padStart(6, '0')}`,
    name: b.name,
    email: b.email,
    phone: b.phone,
    service: b.service,
    location: b.location,
    requested_date: b.requestedDate,
    requested_time: b.requestedTime,
    message: b.message,
    status: b.status,
    created_at: b.createdAt,
  }))

  const newBookingsCount = stats?.new_bookings ?? allBookings.filter((b) => b.status === 'new').length
  const totalBookingsCount = stats?.total_bookings ?? allBookings.length
  const confirmedBookingsCount = stats?.confirmed_bookings ?? allBookings.filter((b) => b.status === 'confirmed').length
  const recentBookings = allBookings.slice(0, 5)

  const totalOrdersCount = stats?.total_orders ?? remoteOrders.length
  const pendingOrdersCount = stats?.pending_orders ?? remoteOrders.filter((o) => o.status === 'pending').length
  const completedOrdersCount = stats?.completed_orders ?? remoteOrders.filter((o) => o.status === 'completed').length
  const revenueEgp = stats?.revenue_egp ?? remoteOrders
    .filter((o) => o.currency === 'EGP' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
  const revenueUsd = stats?.revenue_usd ?? remoteOrders
    .filter((o) => o.currency === 'USD' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
  const recentOrders = remoteOrders.slice(0, 5)

  const activeProductsCount = stats?.active_products ?? remoteProducts.filter((p) => Boolean(p.active)).length
  const activeCategoriesCount = stats?.active_categories ?? remoteCategories.filter((c) => Boolean(c.active)).length
  const totalClientsCount = stats?.total_clients ?? (remoteClients ? remoteClients.length : localClients.length)
  const totalTicketsCount = stats?.total_tickets ?? (remoteTickets ? remoteTickets.length : localTickets.length)
  const openTicketsCount = stats?.open_tickets ?? (remoteTickets
    ? remoteTickets.filter((t) => t.status === 'open').length
    : localTickets.filter((t) => t.status === 'open').length)
  const totalVisitorsCount = stats?.total_visitors ?? (remoteVisitors ? remoteVisitors.length : localVisitors.length)

  const serviceCount = stats?.active_services ?? (Array.isArray(dashboard?.services) ? dashboard.services.length : localServices.filter((s) => s.active).length)
  const priceCount = stats?.total_prices ?? (Array.isArray(dashboard?.prices) ? dashboard.prices.length : localPrices.length)
  const galleryCount = stats?.total_gallery ?? (Array.isArray(dashboard?.gallery) ? dashboard.gallery.length : localGallery.length)
  const offerCount = stats?.active_offers ?? (Array.isArray(dashboard?.offers) ? dashboard.offers.length : localOffers.filter((o) => o.active).length)

  return (
    <AdminShell
      active="overview"
      eyebrow="OWNER STUDIO · LARAVEL LIVE STATS"
      title="Good to see you, Bestie."
      subtitle="Live overview of bookings, skincare orders, revenue, clients, tickets, visitors, and branches from Laravel."
      newBookingsCount={newBookingsCount}
    >
      {params.saved === 'branch' && (
        <p className="price-saved-message admin-banner" role="status">Branch status updated on the live website.</p>
      )}
      {!dashboard && (
        <p className="form-error admin-banner" role="alert">
          Laravel dashboard API is currently unreachable — showing local fallback metrics.
        </p>
      )}

      <div className="admin-stats" aria-label="Spa and shop statistics">
        <div className="admin-stat-card">
          <span className="eyebrow">SHOP REVENUE</span>
          <strong>{revenueEgp.toLocaleString()} EGP</strong>
          <span>{revenueUsd > 0 ? `+ $${revenueUsd.toLocaleString()} USD` : 'From Laravel orders'}</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">PRODUCT ORDERS</span>
          <strong>{totalOrdersCount}</strong>
          <span>{pendingOrdersCount} pending · {completedOrdersCount} completed</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">BOOKINGS</span>
          <strong>{totalBookingsCount}</strong>
          <span>{newBookingsCount} new · {confirmedBookingsCount} confirmed</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">PRODUCTS &amp; CATEGORIES</span>
          <strong>{activeProductsCount} / {activeCategoriesCount}</strong>
          <span>Active products / categories</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">CLIENTS</span>
          <strong>{totalClientsCount}</strong>
          <span>Registered accounts</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">SUPPORT TICKETS</span>
          <strong>{openTicketsCount} / {totalTicketsCount}</strong>
          <span>Open / total tickets</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">VISITORS LOGGED</span>
          <strong>{totalVisitorsCount}</strong>
          <span>Unique 6h visits tracked</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">BRANCHES &amp; MENU</span>
          <strong>{openBranchCount}/{branchRows.length} · {priceCount}</strong>
          <span>{serviceCount} services · {offerCount} offers · {galleryCount} photos</span>
        </div>
      </div>

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">QUICK CONTROLS</p><h2>Branch availability</h2></div>
          <a className="text-link" href="/admin/locations">Add or edit branches →</a>
        </div>
        <p>Close any branch temporarily in one click, or add more branches in Branches &amp; Locations.</p>
        <div className="branch-grid">
          {branchRows.map((branch) => (
            <div className={`branch-card ${branch.isOpen ? 'branch-card-open' : 'branch-card-closed'}`} key={branch.id}>
              <div className="branch-card-top">
                <div><span className="eyebrow">{branch.countryLabel || branch.region}</span><h3>{branch.name}</h3></div>
                <span className={`branch-badge ${branch.isOpen ? 'branch-badge-open' : 'branch-badge-closed'}`}>
                  {branch.isOpen ? 'OPEN' : 'CLOSED'}
                </span>
              </div>
              <form action={toggleBranch} className="branch-toggle-form">
                <input type="hidden" name="id" value={branch.id} />
                <input type="hidden" name="open" value={String(!branch.isOpen)} />
                <input type="hidden" name="returnTo" value="/admin?saved=branch" />
                <button className={`button button-small ${branch.isOpen ? 'button-outline' : 'button-dark'}`} type="submit">
                  {branch.isOpen ? `Close ${branch.city}` : `Reopen ${branch.city}`}
                </button>
              </form>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">RECENT REQUESTS</p><h2>Latest bookings</h2></div>
            <a className="text-link" href="/admin/bookings">Manage all →</a>
          </div>
          {recentBookings.length ? (
            <ul className="booking-list">
              {recentBookings.map((request) => (
                <li key={request.id}>
                  <div className="booking-guest">
                    <strong>{request.booking_number} · {request.name}</strong>
                    <span>{request.phone}</span>
                  </div>
                  <div className="booking-details">
                    <span><strong>{request.service}</strong> · {request.location}</span>
                    <span className="booking-created">{request.requested_date || 'Flexible date'}{request.requested_time ? ` at ${request.requested_time}` : ''}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="status-pill">{request.status.toUpperCase()}</span>
                    <a className="button button-small button-outline" href={`/admin/bookings/${request.id}`}>Details →</a>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="booking-empty">No booking requests yet.</p>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">APOTHECARY SALES</p><h2>Latest orders</h2></div>
            <a className="text-link" href="/admin/orders">Manage all →</a>
          </div>
          {recentOrders.length ? (
            <ul className="booking-list">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <div className="booking-guest">
                    <strong>{order.order_number} · {order.customer_name}</strong>
                    <span>{order.customer_phone}</span>
                  </div>
                  <div className="booking-details">
                    <span><strong>{order.currency === 'USD' ? `$${order.total_amount}` : `${order.total_amount} EGP`}</strong> · {order.city || order.shipping_address}</span>
                    <span className="booking-created">{order.items?.length ?? 0} item(s)</span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="status-pill">{order.status.toUpperCase()}</span>
                    <a className="button button-small button-outline" href={`/admin/orders/${order.id}`}>Details →</a>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="booking-empty">No product orders yet.</p>
          )}
        </section>
      </div>

      <section className="admin-panel admin-panel-wide" style={{ marginTop: 20 }}>
        <div className="panel-title">
          <div><p className="eyebrow">QUICK JUMP</p><h2>Studio &amp; Shop Sections</h2></div>
        </div>
        <div className="quick-links-grid">
          <a className="quick-link-card" href="/admin/products"><strong>Products &amp; Tax/Shipping</strong><span>Manage skincare products, stock, SEO, and fees</span></a>
          <a className="quick-link-card" href="/admin/orders"><strong>Customer Orders</strong><span>Track shipments, update status, email customers</span></a>
          <a className="quick-link-card" href="/admin/pricing"><strong>Pricing</strong><span>Edit Massage &amp; Waxing EGP/USD rates</span></a>
          <a className="quick-link-card" href="/admin/controll-pages"><strong>Control Pages</strong><span>Show or hide any section on the homepage</span></a>
          <a className="quick-link-card" href="/admin/visitors"><strong>Visitors &amp; Charts</strong><span>See who visited and from where</span></a>
          <a className="quick-link-card" href="/admin/media"><strong>Photos, Videos &amp; Gallery</strong><span>Edit or delete homepage photos and videos</span></a>
        </div>
      </section>
    </AdminShell>
  )
}
