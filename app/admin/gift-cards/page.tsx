import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi, type LaravelGiftCard } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'
import { isAdmin } from '../actions'
import { deleteGiftCardAction, updateGiftCardAction } from './actions'

export const dynamic = 'force-dynamic'

const STATUS_TABS = ['all', 'pending', 'accepted', 'declined', 'redeemed'] as const

export default async function AdminGiftCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; status?: string; page?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const cardsRaw = await laravelApi.getAdminGiftCards()
  const allCards = (Array.isArray(cardsRaw) ? cardsRaw : []) as LaravelGiftCard[]
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const statusFilter = (params.status || 'all').toLowerCase()
  const filtered = allCards.filter((c) => statusFilter === 'all' || c.status.toLowerCase() === statusFilter)
  const { paged: pagedCards, page, totalPages, totalItems } = paginateSlice(filtered, params.page, 10)

  const countByStatus = (s: string) => allCards.filter((c) => c.status.toLowerCase() === s).length

  return (
    <AdminShell
      active="gift-cards"
      eyebrow="DIGITAL & STUDIO GIFTS"
      title="Gift Cards"
      subtitle="Accept, decline, mark redeemed, and reply directly to gift card requests stored in Laravel."
      newBookingsCount={newCount}
    >
      {params.saved === 'updated' && (
        <p className="price-saved-message admin-banner" role="status">
          Gift card status &amp; note saved.
        </p>
      )}
      {params.saved === 'emailed' && (
        <p className="price-saved-message admin-banner" role="status">
          Gift card updated &amp; email sent to sender!
        </p>
      )}
      {params.saved === 'deleted' && (
        <p className="price-saved-message admin-banner" role="status">
          Gift card deleted.
        </p>
      )}
      {params.error && (
        <p className="form-error admin-banner" role="alert">
          {params.error}
        </p>
      )}

      <div className="orders-kpi-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <div className="orders-kpi-card">
          <span>Total Requests</span>
          <strong>{allCards.length}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Pending</span>
          <strong>{countByStatus('pending')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Accepted</span>
          <strong>{countByStatus('accepted')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Declined</span>
          <strong>{countByStatus('declined')}</strong>
        </div>
        <div className="orders-kpi-card">
          <span>Redeemed</span>
          <strong>{countByStatus('redeemed')}</strong>
        </div>
      </div>

      <section className="admin-panel orders-panel" id="gift-cards-panel">
        <div className="orders-toolbar">
          <div className="orders-tabs" role="tablist" aria-label="Filter gift cards by status">
            {STATUS_TABS.map((tab) => {
              const count = tab === 'all' ? allCards.length : countByStatus(tab)
              return (
                <a
                  key={tab}
                  href={`/admin/gift-cards?status=${tab}`}
                  className={`orders-tab ${statusFilter === tab ? 'is-active' : ''}`}
                >
                  <span>{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
                  <span className="orders-tab-count">{count}</span>
                </a>
              )
            })}
          </div>
        </div>

        {pagedCards.length === 0 ? (
          <div className="orders-empty-state">
            <p>No gift card requests yet.</p>
          </div>
        ) : (
          <div className="orders-list">
            {pagedCards.map((card) => {
              const amountLabel = card.currency === 'USD' ? `$${card.amount}` : `${card.amount.toLocaleString()} EGP`
              return (
                <article className="order-row-card" key={card.id}>
                  <div className="order-row-top">
                    <div className="order-row-id">
                      <a href={`/admin/gift-cards/${card.id}`} className="order-number-link">{card.code}</a>
                      <span className={`order-status-badge status-${card.status === 'accepted' ? 'completed' : card.status === 'declined' ? 'cancelled' : card.status === 'redeemed' ? 'confirmed' : 'pending'}`}>
                        {card.status.toUpperCase()}
                      </span>
                      {card.created_at && <span className="order-date">{card.created_at}</span>}
                    </div>
                    <div className="order-row-total">{amountLabel}</div>
                  </div>

                  <div className="order-row-body">
                    <div className="order-col-customer">
                      <strong>From: {card.sender_name}</strong>
                      <div className="order-meta-line">
                        <a href={`tel:${card.sender_phone.replace(/[^+\d]/g, '')}`}>{card.sender_phone}</a> ·{' '}
                        <a href={`mailto:${card.sender_email}`}>{card.sender_email}</a>
                      </div>
                      <div className="order-meta-line">
                        <strong>Branch:</strong> {card.branch}
                      </div>
                      {card.service && (
                        <div className="order-meta-line">
                          <strong>Service:</strong> {card.service}
                        </div>
                      )}
                    </div>

                    <div className="order-col-items">
                      <div>
                        <strong>For: {card.recipient_name}</strong>
                        {card.recipient_contact && (
                          <div className="order-meta-line">{card.recipient_contact}</div>
                        )}
                      </div>
                      {card.message && <div className="order-note-pill">Gift Note: “{card.message}”</div>}
                    </div>
                  </div>

                  <div className="order-row-actions">
                    <form action={updateGiftCardAction} className="order-status-form" style={{ flex: 1 }}>
                      <input type="hidden" name="id" value={card.id} />
                      <input type="hidden" name="code" value={card.code} />
                      <input type="hidden" name="sender_email" value={card.sender_email} />
                      <input type="hidden" name="sender_name" value={card.sender_name} />
                      <select name="status" defaultValue={card.status} aria-label={`Decision for ${card.code}`}>
                        <option value="pending">Pending</option>
                        <option value="accepted">Accept</option>
                        <option value="declined">Decline</option>
                        <option value="redeemed">Mark Redeemed</option>
                      </select>
                      <input
                        type="text"
                        name="admin_note"
                        defaultValue={card.admin_note || ''}
                        placeholder="Write message/note to sender (blank = default)"
                        style={{ flex: '1 1 220px', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12.5 }}
                      />
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                        <input type="checkbox" name="notify_customer" value="true" defaultChecked />
                        <span>Email sender</span>
                      </label>
                      <button className="button button-small button-dark" type="submit">
                        Save &amp; Reply
                      </button>
                    </form>

                    <div className="order-row-links">
                      <a className="button button-small button-outline" href={`/admin/gift-cards/${card.id}`}>
                        Details →
                      </a>
                      <form action={deleteGiftCardAction}>
                        <input type="hidden" name="id" value={card.id} />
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
          basePath="/admin/gift-cards"
          query={{ status: statusFilter !== 'all' ? statusFilter : undefined }}
        />
      </section>
    </AdminShell>
  )
}
