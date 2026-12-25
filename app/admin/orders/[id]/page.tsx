import { eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { isAdmin } from '../../actions'
import { deleteOrderAction, updateOrderStatusAction } from '../../products/actions'

export const dynamic = 'force-dynamic'

type AdminOrderDetail = {
  id: number
  order_number: string
  customer_name: string
  customer_email: string
  customer_phone: string
  city: string
  shipping_address: string
  currency: string
  subtotal_amount?: number
  tax_amount?: number
  shipping_amount?: number
  total_amount: number
  notes?: string
  status: string
  created_at?: string
  updated_at?: string
  items?: Array<{
    id: number
    product_id?: number | null
    product_name: string
    unit_price: number
    quantity: number
    subtotal: number
  }>
}

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; error?: string }>
}) {
  if (!(await isAdmin())) return <AdminLoginScreen />

  const { id } = await params
  const sp = await searchParams
  const order = (await laravelApi.getAdminOrder(id)) as AdminOrderDetail | null
  if (!order || !order.id) {
    notFound()
  }

  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length
  const fmt = (amount: number) =>
    order.currency === 'USD' ? `$${Number(amount).toLocaleString()}` : `${Number(amount).toLocaleString()} EGP`

  return (
    <AdminShell
      active="orders"
      eyebrow={`ORDER ${order.order_number}`}
      title={`Order ${order.order_number}`}
      subtitle={`Placed by ${order.customer_name}${order.created_at ? ` on ${order.created_at}` : ''}`}
      newBookingsCount={newCount}
    >
      {sp.saved === 'order-updated' && (
        <p className="price-saved-message admin-banner" role="status">
          Order status updated.
        </p>
      )}
      {sp.saved === 'order-emailed' && (
        <p className="price-saved-message admin-banner" role="status">
          Order status updated &amp; email sent to the customer!
        </p>
      )}
      {sp.error && (
        <p className="form-error admin-banner" role="alert">
          {sp.error}
        </p>
      )}

      <div style={{ marginBottom: 16 }}>
        <a className="button button-small button-outline" href="/admin/orders">
          ← Back to all orders
        </a>
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">CUSTOMER &amp; DELIVERY</p>
              <h2>Shipping Details</h2>
            </div>
            <span className="status-pill">{order.status.toUpperCase()}</span>
          </div>

          <div className="crud-list" style={{ gap: 10 }}>
            <div className="crud-card">
              <strong>{order.customer_name}</strong>
              <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>
                <strong>Phone / WhatsApp:</strong>{' '}
                <a href={`tel:${order.customer_phone.replace(/[^+\d]/g, '')}`} style={{ textDecoration: 'underline' }}>
                  {order.customer_phone}
                </a>
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                <strong>Email:</strong>{' '}
                {order.customer_email ? (
                  <a href={`mailto:${order.customer_email}`} style={{ textDecoration: 'underline' }}>
                    {order.customer_email}
                  </a>
                ) : (
                  'Not provided'
                )}
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                <strong>City:</strong> {order.city || '—'}
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                <strong>Address:</strong> {order.shipping_address}
              </p>
              {order.notes && (
                <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>
                  <strong>Order Notes:</strong> {order.notes}
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
            <form action={updateOrderStatusAction} className="admin-form" style={{ padding: 14, borderRadius: 12, background: 'var(--cream)', border: '1px solid var(--border)' }}>
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="customer_email" value={order.customer_email} />
              <input type="hidden" name="returnTo" value={`/admin/orders/${order.id}`} />
              <div className="admin-inline-fields">
                <label>
                  Order Status
                  <select name="status" defaultValue={order.status}>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="shipped">Shipped</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
                {order.customer_email && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 22 }}>
                    <input type="checkbox" name="notify_customer" value="true" defaultChecked />
                    <span>Send email notification to {order.customer_email}</span>
                  </label>
                )}
              </div>
              {order.customer_email && (
                <label>
                  Email message (leave blank for default status message, or write your own)
                  <textarea name="custom_message" rows={2} placeholder="Optional custom message to send to the customer..." />
                </label>
              )}
              <div>
                <button className="button button-small button-dark" type="submit">
                  Update status{order.customer_email ? ' & notify' : ''}
                </button>
              </div>
            </form>

            <form action={deleteOrderAction}>
              <input type="hidden" name="id" value={order.id} />
              <button className="button button-small button-outline" type="submit">
                Delete order
              </button>
            </form>
          </div>
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">ITEMS ORDERED</p>
              <h2>Order Breakdown</h2>
            </div>
            <strong>{fmt(order.total_amount)}</strong>
          </div>

          <div className="crud-list">
            {(order.items ?? []).map((item) => (
              <div className="crud-card" key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <strong>{item.product_name}</strong>
                  <div style={{ fontSize: 12.5, opacity: 0.75 }}>
                    {fmt(item.unit_price)} × {item.quantity}
                  </div>
                </div>
                <strong>{fmt(item.subtotal)}</strong>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 6, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)', fontSize: 14 }}>
            {typeof order.subtotal_amount === 'number' && order.subtotal_amount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)' }}>
                <span>Subtotal</span>
                <span>{fmt(order.subtotal_amount)}</span>
              </div>
            )}
            {typeof order.shipping_amount === 'number' && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)' }}>
                <span>Shipping</span>
                <span>{order.shipping_amount > 0 ? fmt(order.shipping_amount) : 'Free'}</span>
              </div>
            )}
            {typeof order.tax_amount === 'number' && order.tax_amount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)' }}>
                <span>Tax</span>
                <span>{fmt(order.tax_amount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 16, paddingTop: 4 }}>
              <strong>Total ({order.currency})</strong>
              <strong>{fmt(order.total_amount)}</strong>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  )
}
