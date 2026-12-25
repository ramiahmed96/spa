import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, supportTickets, ticketMessages } from '@/lib/schema'
import { getClientSession } from '@/lib/client-auth'
import { formatSlotLabel } from '@/lib/availability'
import { laravelApi } from '@/lib/laravel-api'
import { changeClientPassword, createSupportTicket, loginClient, logoutClient, registerClient, replySupportTicket, updateClientProfile } from './actions'

export const dynamic = 'force-dynamic'

const errorMessages: Record<string, string> = {
  ip_blocked: 'Your IP address has been blocked from signing in or registering. Please contact the spa directly.',
  rate_limited: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
  invalid: 'Please check your email and password (minimum 8 characters with letters and numbers).',
  mismatch: 'Passwords do not match. Please re-enter them.',
  exists: 'An account with this email already exists. Please sign in instead.',
  phone_exists: 'This phone number is already linked to another account.',
  profile: 'Please enter a valid name and phone number.',
  weak_password: 'New password must be at least 8 characters and include both letters and numbers.',
  wrong_password: 'Your current password was incorrect.',
  ticket: 'Please fill in a subject and message for your ticket.',
  reply: 'Please enter a message before sending.',
}

function stepIndex(status: string) {
  if (status === 'confirmed') return 3
  if (status === 'contacted') return 2
  if (status === 'closed') return 0
  return 1
}

export default async function ClientAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; saved?: string }>
}) {
  const params = await searchParams
  const client = await getClientSession()

  if (!client) {
    const isRegister = params.mode === 'register'
    return (
      <main className="admin-shell">
        <section className="login-card">
          <a className="brand" href="/">
            <span className="brand-mark">R</span>
            <span>RENEENIUVELLESPA<small>SPA · CLIENT PORTAL</small></span>
          </a>
          <p className="eyebrow">WELCOME, BESTIE</p>
          <h1>{isRegister ? <>Create your<br /><em>account.</em></> : <>Sign in to<br /><em>your space.</em></>}</h1>
          <p>Track your bookings, check appointment status, and message the spa owner directly with support tickets.</p>

          <div className="auth-tabs" role="tablist">
            <a href="/account" className={`auth-tab ${!isRegister ? 'auth-tab-active' : ''}`}>Sign in</a>
            <a href="/account?mode=register" className={`auth-tab ${isRegister ? 'auth-tab-active' : ''}`}>Create account</a>
          </div>

          {params.saved === 'password_reset' && (
            <p className="price-saved-message" role="status" style={{ marginBottom: 14 }}>
              Your password has been updated! Sign in with your new password.
            </p>
          )}
          {params.error && errorMessages[params.error] && (
            <p className="form-error" role="alert">{errorMessages[params.error]}</p>
          )}

          {isRegister ? (
            <form action={registerClient} className="admin-form">
              <label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name" placeholder="Full name" /></label>
              <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" /></label>
              <label>Phone number<input name="phone" type="tel" required minLength={5} maxLength={30} autoComplete="tel" placeholder="+20 ... or +1 ..." /></label>
              <label>Password (8+ chars, letters &amp; numbers)<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
              <label>Confirm password<input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
              <button className="button button-dark" type="submit">Create account &amp; continue <span aria-hidden="true">→</span></button>
            </form>
          ) : (
            <form action={loginClient} className="admin-form">
              <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
              <label>Password<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="button button-dark" type="submit">Sign in <span aria-hidden="true">→</span></button>
                <a href="/account/forgot-password" className="text-link" style={{ fontSize: 13 }}>
                  Forgot password? →
                </a>
              </div>
            </form>
          )}
          <a className="back-link" href="/">← Back to the spa</a>
        </section>
      </main>
    )
  }

  const myBookings = db
    .select()
    .from(bookingRequests)
    .where(eq(bookingRequests.clientId, client.id))
    .orderBy(desc(bookingRequests.createdAt))
    .all()

  const myTickets = db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.clientId, client.id))
    .orderBy(desc(supportTickets.updatedAt))
    .all()

  const allMessages = db.select().from(ticketMessages).all()
  const myOrders = (await laravelApi.getClientOrders(client.id, client.email)) ?? []

  return (
    <main className="admin-shell account-shell">
      <header className="admin-top">
        <a className="brand" href="/">
          <span className="brand-mark">R</span>
          <span>RENEENIUVELLESPA<small>SPA · CLIENT PORTAL</small></span>
        </a>
        <div>
          <a className="button button-small button-dark" href="/booking">Book new visit →</a>
          <a className="text-link" href="/">Back to spa</a>
          <form action={logoutClient}><button className="button button-outline button-small" type="submit">Sign out</button></form>
        </div>
      </header>

      <div className="admin-welcome">
        <p className="eyebrow">CLIENT PORTAL</p>
        <h1>Hi, <em>{client.name}.</em></h1>
        <p>Signed in as {client.email} · {client.phone}. Track your appointment bookings and open support tickets directly with our owner.</p>
      </div>

      {params.saved === 'welcome' && (
        <p className="price-saved-message admin-banner" role="status">Welcome! Your account is ready.</p>
      )}
      {params.saved === 'profile' && (
        <p className="price-saved-message admin-banner" role="status">Profile details updated.</p>
      )}
      {params.saved === 'password' && (
        <p className="price-saved-message admin-banner" role="status">Password changed successfully.</p>
      )}
      {params.saved === 'ticket' && (
        <p className="price-saved-message admin-banner" role="status">Support ticket opened! Our owner will reply soon.</p>
      )}
      {params.saved === 'reply' && (
        <p className="price-saved-message admin-banner" role="status">Reply sent to your ticket.</p>
      )}
      {params.error && errorMessages[params.error] && (
        <p className="form-error admin-banner" role="alert">{errorMessages[params.error]}</p>
      )}

      <div className="admin-grid">
        <section className="admin-panel" id="my-bookings">
          <div className="panel-title">
            <div><p className="eyebrow">BOOKING TRACKER</p><h2>Your appointments</h2></div>
            <span className="count-pill">{myBookings.length} bookings</span>
          </div>
          <p>Live status of your spa bookings. <a href="/booking" style={{ textDecoration: 'underline' }}>Book another visit →</a></p>

          {myBookings.length ? (
            <div className="crud-list">
              {myBookings.map((booking) => {
                const step = stepIndex(booking.status)
                return (
                  <div className="crud-card" key={booking.id}>
                    <div className="crud-card-head">
                      <div>
                        <strong>{booking.service}</strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                          {booking.location} · {booking.requestedDate}{booking.requestedTime ? ` at ${formatSlotLabel(booking.requestedTime)}` : ''}
                        </span>
                      </div>
                      <span className="status-pill">{booking.status.toUpperCase()}</span>
                    </div>
                    {booking.status === 'closed' ? (
                      <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>This booking request was closed.</p>
                    ) : (
                      <div className="tracker-steps" aria-label="Booking progress">
                        <span className={step >= 1 ? 'tracker-step-done' : ''}>1. Requested</span>
                        <span className={step >= 2 ? 'tracker-step-done' : ''}>2. Contacted</span>
                        <span className={step >= 3 ? 'tracker-step-done' : ''}>3. Confirmed</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="booking-empty">No bookings yet. <a href="/booking" style={{ textDecoration: 'underline' }}>Book your first visit →</a></p>
          )}
        </section>

        <section className="admin-panel" id="my-orders">
          <div className="panel-title">
            <div><p className="eyebrow">SKINCARE ORDERS</p><h2>Your product orders</h2></div>
            <span className="count-pill">{myOrders.length} orders</span>
          </div>
          <p>
            Track your apothecary orders or look up any order on the{' '}
            <a href="/track-order" style={{ textDecoration: 'underline' }}>Order Tracker →</a>
          </p>

          {myOrders.length ? (
            <div className="crud-list">
              {myOrders.map((order) => {
                const fmt = (amt: number) =>
                  order.currency === 'USD' ? `$${amt.toLocaleString()}` : `${amt.toLocaleString()} EGP`
                const orderStep =
                  order.status === 'completed' ? 4 : order.status === 'shipped' ? 3 : order.status === 'confirmed' ? 2 : order.status === 'cancelled' ? 0 : 1
                return (
                  <div className="crud-card" key={order.id}>
                    <div className="crud-card-head">
                      <div>
                        <strong>{order.order_number}</strong>
                        <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                          {fmt(order.total_amount)} · {order.items?.length ?? 0} item(s)
                        </span>
                      </div>
                      <span className="status-pill">{order.status.toUpperCase()}</span>
                    </div>
                    {order.status !== 'cancelled' && (
                      <div className="tracker-steps" aria-label="Order progress" style={{ marginBottom: 10 }}>
                        <span className={orderStep >= 1 ? 'tracker-step-done' : ''}>1. Received</span>
                        <span className={orderStep >= 2 ? 'tracker-step-done' : ''}>2. Confirmed</span>
                        <span className={orderStep >= 3 ? 'tracker-step-done' : ''}>3. Shipped</span>
                        <span className={orderStep >= 4 ? 'tracker-step-done' : ''}>4. Delivered</span>
                      </div>
                    )}
                    {order.items && order.items.length > 0 && (
                      <ul style={{ margin: '6px 0 10px', paddingLeft: 18, fontSize: 12.5 }}>
                        {order.items.map((item) => (
                          <li key={item.id}>
                            {item.product_name} × {item.quantity} ({fmt(item.subtotal)})
                          </li>
                        ))}
                      </ul>
                    )}
                    <a className="button button-small button-outline" href={`/track-order?order=${encodeURIComponent(order.order_number)}`}>
                      Track Order &amp; Details →
                    </a>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="booking-empty">No product orders yet. <a href="/#products" style={{ textDecoration: 'underline' }}>Explore Skincare →</a></p>
          )}
        </section>

        <section className="admin-panel" id="tickets">
          <div className="panel-title">
            <div><p className="eyebrow">DIRECT SUPPORT</p><h2>Help &amp; Tickets</h2></div>
            <span className="count-pill">{myTickets.length} tickets</span>
          </div>
          <p>Have a question, reschedule request, or problem? Open a ticket to message the owner directly.</p>

          <form action={createSupportTicket} className="admin-form" style={{ marginBottom: 22 }}>
            <div className="admin-inline-fields">
              <label>Subject<input name="subject" required minLength={3} maxLength={140} placeholder="e.g. Need to reschedule Friday" /></label>
              <label>Topic
                <select name="category" defaultValue="Booking Issue">
                  <option value="Booking Issue">Booking Issue</option>
                  <option value="Reschedule">Reschedule</option>
                  <option value="Service Question">Service Question</option>
                  <option value="Problem / Complaint">Problem / Complaint</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>
            <label>Message<textarea name="message" required minLength={3} maxLength={2000} rows={3} placeholder="Write your message to the spa owner..." /></label>
            <button className="button button-small button-dark" type="submit">Open ticket →</button>
          </form>

          {myTickets.length > 0 && (
            <div className="crud-list">
              {myTickets.map((ticket) => {
                const msgs = allMessages.filter((m) => m.ticketId === ticket.id)
                return (
                  <div className="ticket-card" key={ticket.id}>
                    <div className="crud-card-head">
                      <div>
                        <strong>#{ticket.id} · {ticket.subject}</strong>
                        <span style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)' }}>{ticket.category}</span>
                      </div>
                      <span className={`branch-badge ${ticket.status === 'closed' ? 'branch-badge-closed' : 'branch-badge-open'}`}>
                        {ticket.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="ticket-thread">
                      {msgs.map((m) => (
                        <div key={m.id} className={m.senderRole === 'owner' ? 'ticket-msg ticket-msg-owner' : 'ticket-msg ticket-msg-client'}>
                          <div className="ticket-msg-meta">
                            <strong>{m.senderRole === 'owner' ? 'Owner' : m.senderName}</strong>
                            <span>{m.createdAt.slice(0, 16).replace('T', ' ')}</span>
                          </div>
                          <p>{m.body}</p>
                        </div>
                      ))}
                    </div>

                    {ticket.status !== 'closed' && (
                      <form action={replySupportTicket} className="ticket-reply-form">
                        <input type="hidden" name="ticketId" value={ticket.id} />
                        <input name="body" required maxLength={2000} placeholder="Write a reply..." />
                        <button className="button button-small button-dark" type="submit">Send</button>
                      </form>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <section className="admin-panel" style={{ marginTop: 20 }}>
        <div className="panel-title">
          <div><p className="eyebrow">ACCOUNT SETTINGS</p><h2>Profile &amp; Password</h2></div>
        </div>
        <div className="admin-grid" style={{ marginTop: 14, marginBottom: 0 }}>
          <form action={updateClientProfile} className="admin-form">
            <label>Your name<input name="name" defaultValue={client.name} required minLength={2} maxLength={100} /></label>
            <label>Phone number<input name="phone" defaultValue={client.phone} required minLength={5} maxLength={30} /></label>
            <button className="button button-small button-dark" type="submit">Save profile</button>
          </form>
          <form action={changeClientPassword} className="admin-form">
            <label>Current password<input name="currentPassword" type="password" required autoComplete="current-password" /></label>
            <label>New password (8+ chars, letters &amp; numbers)<input name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
            <label>Confirm new password<input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
            <button className="button button-small button-outline" type="submit">Change password</button>
          </form>
        </div>
      </section>
    </main>
  )
}
