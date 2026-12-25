import { eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { isAdmin } from '../../actions'
import { deleteGiftCardAction, updateGiftCardAction } from '../actions'

export const dynamic = 'force-dynamic'

export default async function AdminGiftCardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ saved?: string; error?: string }>
}) {
  if (!(await isAdmin())) return <AdminLoginScreen />

  const { id } = await params
  const sp = await searchParams
  const card = await laravelApi.getAdminGiftCard(id)
  if (!card || !card.id) {
    notFound()
  }

  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length
  const amountLabel = card.currency === 'USD' ? `$${card.amount}` : `${card.amount.toLocaleString()} EGP`

  return (
    <AdminShell
      active="gift-cards"
      eyebrow={`GIFT CARD ${card.code}`}
      title={`Gift Card ${card.code}`}
      subtitle={`Requested by ${card.sender_name} for ${card.recipient_name}${card.created_at ? ` · ${card.created_at}` : ''}`}
      newBookingsCount={newCount}
    >
      {sp.saved === 'updated' && (
        <p className="price-saved-message admin-banner" role="status">
          Gift card status &amp; note saved.
        </p>
      )}
      {sp.saved === 'emailed' && (
        <p className="price-saved-message admin-banner" role="status">
          Gift card updated &amp; email sent to {card.sender_email}!
        </p>
      )}
      {sp.error && (
        <p className="form-error admin-banner" role="alert">
          {sp.error}
        </p>
      )}

      <div style={{ marginBottom: 16 }}>
        <a className="button button-small button-outline" href="/admin/gift-cards">
          ← Back to all gift cards
        </a>
      </div>

      <div className="admin-grid">
        {/* Visual Card + Sender & Recipient Details */}
        <section className="admin-panel">
          <div
            className="crud-card"
            style={{
              background: 'linear-gradient(145deg, #263f28 0%, #1a2d1c 100%)',
              color: '#ffffff',
              marginBottom: 18,
              border: '1px solid rgba(248, 204, 195, 0.3)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 11, letterSpacing: '.16em', color: '#d7ba8e', fontWeight: 700 }}>{card.code}</span>
              <span className="status-pill">{card.status.toUpperCase()}</span>
            </div>
            <strong style={{ fontSize: 28, color: '#f8ccc3', display: 'block', marginBottom: 6 }}>{amountLabel}</strong>
            <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.86)' }}>
              {card.service || 'Any Spa Service'} · {card.branch}
            </div>
          </div>

          <div className="crud-list">
            <div className="crud-card">
              <strong style={{ display: 'block', marginBottom: 6 }}>Sender Details</strong>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}><strong>Name:</strong> {card.sender_name}</p>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}>
                <strong>Phone / WhatsApp:</strong>{' '}
                <a href={`tel:${card.sender_phone.replace(/[^+\d]/g, '')}`} style={{ textDecoration: 'underline' }}>
                  {card.sender_phone}
                </a>
              </p>
              <p style={{ margin: 0, fontSize: 13.5 }}>
                <strong>Email:</strong>{' '}
                <a href={`mailto:${card.sender_email}`} style={{ textDecoration: 'underline' }}>
                  {card.sender_email}
                </a>
              </p>
            </div>

            <div className="crud-card">
              <strong style={{ display: 'block', marginBottom: 6 }}>Recipient &amp; Gift Info</strong>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}><strong>Recipient Name:</strong> {card.recipient_name}</p>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}>
                <strong>Recipient Contact:</strong> {card.recipient_contact || 'Not provided'}
              </p>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}><strong>Branch:</strong> {card.branch}</p>
              <p style={{ margin: '0 0 4px', fontSize: 13.5 }}>
                <strong>Service / Treatments:</strong> {card.service || 'Any Spa Service'}
              </p>
              <p style={{ margin: 0, fontSize: 13.5 }}>
                <strong>Gift Message:</strong> {card.message || 'None'}
              </p>
            </div>
          </div>
        </section>

        {/* Decision & Reply Panel */}
        <section className="admin-panel">
          <div className="panel-title">
            <div>
              <p className="eyebrow">ACCEPT, DECLINE OR REPLY</p>
              <h2>Manage Gift Card</h2>
            </div>
          </div>

          <form action={updateGiftCardAction} className="admin-form">
            <input type="hidden" name="id" value={card.id} />
            <input type="hidden" name="code" value={card.code} />
            <input type="hidden" name="sender_email" value={card.sender_email} />
            <input type="hidden" name="sender_name" value={card.sender_name} />
            <input type="hidden" name="returnTo" value={`/admin/gift-cards/${card.id}`} />

            <label>
              Decision / Status
              <select name="status" defaultValue={card.status}>
                <option value="pending">Pending</option>
                <option value="accepted">Accept Gift Card</option>
                <option value="declined">Decline Gift Card</option>
                <option value="redeemed">Mark Redeemed</option>
              </select>
            </label>

            <label>
              Admin Note / Reply Message to {card.sender_name}
              <textarea
                name="admin_note"
                rows={4}
                defaultValue={card.admin_note || ''}
                placeholder="Write a personal reply or payment/delivery instructions (leave blank to send the default status message)..."
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" name="notify_customer" value="true" defaultChecked style={{ width: 16, height: 16 }} />
              <span>Send email notification to {card.sender_email}</span>
            </label>

            <button className="button button-dark" type="submit">
              Save Decision &amp; Send Reply →
            </button>
          </form>

          <form action={deleteGiftCardAction} style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <input type="hidden" name="id" value={card.id} />
            <button className="button button-small button-outline" type="submit">
              Delete Gift Card Request
            </button>
          </form>
        </section>
      </div>
    </AdminShell>
  )
}
