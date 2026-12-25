import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'
import { isAdmin } from '../actions'
import { deleteOrderAction, updateOrderStatusAction } from '../products/actions'

export const dynamic = 'force-dynamic'

type AdminOrder = {
  id: number
  order_number: string
  customer_name: string
  customer_email: string
  customer_phone: string
  city: string
  shipping_address: string
  currency: string
  total_amount: number
  notes?: string
  status: string
  created_at?: string
  items?: Array<{
    id: number
    product_name: string
    unit_price: number
    quantity: number
    subtotal: number
  }>
}

const STATUS_TABS = ['all', 'pending', 'confirmed', 'shipped', 'completed', 'cancelled'] as const

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; status?: string; q?: string; page?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const ordersRaw = await laravelApi.getAdminOrders()
  const allOrders = (Array.isArray(ordersRaw) ? ordersRaw : []) as AdminOrder[]
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const statusFilter = (params.status || 'all').toLowerCase()
  const query = (params.q || '').trim().toLowerCase()

  const filteredOrders = allOrders.filter((o) => {
    const matchesStatus = statusFilter === 'all' || o.status.toLowerCase() === statusFilter
    const matchesQuery =
      !query ||
      o.order_number.toLowerCase().includes(query) ||
      o.customer_name.toLowerCase().includes(query) ||
      o.customer_phone.toLowerCase().includes(query) ||
      (o.city || '').toLowerCase().includes(query)
    return matchesStatus && matchesQuery
  })
  const { paged: pagedOrders, page, totalPages, totalItems } = paginateSlice(filteredOrders, params.page, 10)

  const countByStatus = (s: string) => allOrders.filter((o) => o.status.toLowerCase() === s).length
  const totalEgp = allOrders
    .filter((o) => o.currency === 'EGP' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)
  const totalUsd = allOrders
    .filter((o) => o.currency === 'USD' && o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)

  const fmt = (amount: number, currency: string) =>
    currency === 'USD' ? `$${Number(amount).toLocaleString()}` : `${Number(amount).toLocaleString()} EGP`

  return (
    <AdminShell
      active="orders"
      eyebrow="APOTHECARY FULFILLMENT"
      title="Customer Orders"
      subtitle="Search, filter, update delivery status, and inspect full order details."
      newBookingsCount={newCount}
    >
      {params.saved === 'order-updated' && (
        <p className="price-saved-message admin-banner" role="status">
          Order status updated.
        </p>
      )}
      {params.saved === 'order-emailed' && (
        <p className="price-saved-message admin-banner" role="status">
          Order status updated &amp; email sent to the customer!
        </p>
      )}
      {params.saved === 'order-deleted' && (
        <p className="price-saved-message admin-banner" role="status">
          Order deleted.
        </p>
      )}
      {params.error && (
        <p className="form-error admin-banner" role="alert">
          {params.error}
        </p>
      )}
      {!ordersRaw && (
        <p className="form-error admin-banner" role="alert">
          Could not load orders from Laravel API. Make sure Laravel is running and LARAVEL_API_TOKEN matches SPA_ADMIN_TOKEN.
        </p>
      )}

      {/* KPI Cards */}
      <div className="orders-kpi-grid">
        <div className="orders-kpi-card">
          <span>Total Orders</span>
          <strong>{allOrders.length}</strong>
        </div>
        <div className="orders-kpi-card orders-kpi-pending">
          <span>Pending</span>
          <strong>{countByStatus('pending')}</strong>
        </div>
        <div className="orders-kpi-card orders-kpi-confirmed">
          <span>Confirmed</span>
          <strong>{countByStatus('confirmed')}</strong>
        </div>
        <div className="orders-kpi-card orders-kpi-shipped">
          <span>Shipped</span>
          <strong>{countByStatus('shipped')}</strong>
        </div>
        <div className="orders-kpi-card orders-kpi-completed">
          <span>Completed</span>
          <strong>{countByStatus('completed')}</strong>
        </div>
        <div className="orders-kpi-card orders-kpi-revenue">
          <span>Active Revenue</span>
          <strong>{totalEgp.toLocaleString()} EGP</strong>
          {totalUsd > 0 && <small>+ ${totalUsd.toLocaleString()} USD</small>}
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <section className="admin-panel orders-panel" id="orders-panel">
        <div className="orders-toolbar">
          <div className="orders-tabs" role="tablist" aria-label="Filter orders by status">
            {STATUS_TABS.map((tab) => {
              const count = tab === 'all' ? allOrders.length : countByStatus(tab)
              const active = statusFilter === tab
              const href = `/admin/orders?status=${tab}${query ? `&q=${encodeURIComponent(query)}` : ''}`
              return (
                <a key={tab} href={href} className={`orders-tab ${active ? 'is-active' : ''}`}>
                  <span>{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
                  <span className="orders-tab-count">{count}</span>
                </a>
              )
            })}
          </div>

          <form method="GET" action="/admin/orders" className="orders-search-form">
            {statusFilter !== 'all' && <input type="hidden" name="status" value={statusFilter} />}
            <input
              type="search"
              name="q"
              defaultValue={params.q || ''}
              placeholder="Search RN-..., name, phone, city..."
              aria-label="Search orders"
            />
            <button className="button button-small button-dark" type="submit">
              Search
            </button>
          </form>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="orders-empty-state">
            <p>No orders match this filter.</p>
            {(statusFilter !== 'all' || query) && (
              <a href="/admin/orders" className="button button-small button-outline">
                Reset filters
              </a>
            )}
          </div>
        ) : (
          <div className="orders-list">
            {pagedOrders.map((order) => (
              <article className="order-row-card" key={order.id}>
                <div className="order-row-top">
                  <div className="order-row-id">
                    <a href={`/admin/orders/${order.id}`} className="order-number-link">
                      {order.order_number}
                    </a>
                    <span className={`order-status-badge status-${order.status.toLowerCase()}`}>
                      {order.status.toUpperCase()}
                    </span>
                    {order.created_at && <span className="order-date">{order.created_at}</span>}
                  </div>
                  <div className="order-row-total">{fmt(order.total_amount, order.currency)}</div>
                </div>

                <div className="order-row-body">
                  <div className="order-col-customer">
                    <strong>{order.customer_name}</strong>
                    <div className="order-meta-line">
                      <a href={`tel:${order.customer_phone.replace(/[^+\d]/g, '')}`}>{order.customer_phone}</a>
                      {order.customer_email && <span> · {order.customer_email}</span>}
                    </div>
                    <div className="order-meta-line">
                      {order.city ? `${order.city} — ` : ''}
                      {order.shipping_address}
                    </div>
                    {order.notes && <div className="order-note-pill">Note: {order.notes}</div>}
                  </div>

                  <div className="order-col-items">
                    <div className="order-items-pills">
                      {(order.items ?? []).map((item) => (
                        <span key={item.id} className="order-item-pill">
                          {item.product_name} × {item.quantity}
                          <b>{fmt(item.subtotal, order.currency)}</b>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="order-row-actions">
                  <form action={updateOrderStatusAction} className="order-status-form" style={{ flex: 1 }}>
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="customer_email" value={order.customer_email} />
                    <select name="status" defaultValue={order.status} aria-label={`Status for ${order.order_number}`}>
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="shipped">Shipped</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    {order.customer_email && (
                      <>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                          <input type="checkbox" name="notify_customer" value="true" />
                          <span>Email customer</span>
                        </label>
                        <input
                          type="text"
                          name="custom_message"
                          placeholder="Optional custom email note (blank = default)"
                          style={{ flex: '1 1 200px', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12.5 }}
                        />
                      </>
                    )}
                    <button className="button button-small button-dark" type="submit">
                      Save status
                    </button>
                  </form>

                  <div className="order-row-links">
                    <a className="button button-small button-outline" href={`/admin/orders/${order.id}`}>
                      Order Details →
                    </a>
                    <form action={deleteOrderAction}>
                      <input type="hidden" name="id" value={order.id} />
                      <button className="button button-small button-outline" type="submit">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        <AdminPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          perPage={10}
          basePath="/admin/orders"
          query={{ status: statusFilter !== 'all' ? statusFilter : undefined, q: params.q }}
        />
      </section>
    </AdminShell>
  )
}
