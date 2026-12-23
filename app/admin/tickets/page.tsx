import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { blockedIps, bookingRequests, clientLoginLogs, clients, supportTickets, ticketMessages } from '@/lib/schema'
import { blockIpAddress, isAdmin, replyTicketAdmin, unblockIpAddress, updateTicketStatusAdmin } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

const savedMessages: Record<string, string> = {
  reply: 'Reply sent to client ticket.',
  status: 'Ticket status updated.',
  blocked: 'IP address blocked from client login & registration.',
  unblocked: 'IP address unblocked.',
}

export default async function AdminTicketsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const tickets = db.select().from(supportTickets).orderBy(desc(supportTickets.updatedAt)).all()
  const messages = db.select().from(ticketMessages).all()
  const clientRows = db.select().from(clients).orderBy(desc(clients.createdAt)).all()
  const loginLogs = db.select().from(clientLoginLogs).orderBy(desc(clientLoginLogs.createdAt)).limit(60).all()
  const blocked = db.select().from(blockedIps).orderBy(desc(blockedIps.createdAt)).all()
  const blockedSet = new Set(blocked.map((b) => b.ipAddress))
  const newBookingsCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const clientMap = new Map(clientRows.map((c) => [c.id, c]))

  return (
    <AdminShell
      active="tickets"
      eyebrow="CLIENT PORTAL & SECURITY"
      title="Tickets, Logins & IP Blocks"
      subtitle="Reply directly to client support tickets, monitor client login activity, and block abusive IP addresses."
      newBookingsCount={newBookingsCount}
    >
      {params.saved && savedMessages[params.saved] && (
        <p className="price-saved-message admin-banner" role="status">{savedMessages[params.saved]}</p>
      )}

      <div className="admin-stats" aria-label="Client summary">
        <div className="admin-stat-card">
          <span className="eyebrow">OPEN TICKETS</span>
          <strong>{tickets.filter((t) => t.status === 'open').length}</strong>
          <span>{tickets.length} total tickets</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">REGISTERED CLIENTS</span>
          <strong>{clientRows.length}</strong>
          <span>Client accounts</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">LOGIN LOGS</span>
          <strong>{loginLogs.length}</strong>
          <span>Recent login attempts</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">BLOCKED IPS</span>
          <strong>{blocked.length}</strong>
          <span>Blocked from login/register</span>
        </div>
      </div>

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">DIRECT SUPPORT</p><h2>Client support tickets</h2></div>
          <span className="count-pill">{tickets.length} tickets</span>
        </div>
        <p>Clients can open tickets from their account page to report problems or ask questions. Reply directly below.</p>
        {tickets.length ? (
          <div className="crud-list">
            {tickets.map((ticket) => {
              const client = clientMap.get(ticket.clientId)
              const msgs = messages.filter((m) => m.ticketId === ticket.id)
              return (
                <div className="ticket-card" key={ticket.id}>
                  <div className="crud-card-head">
                    <div>
                      <strong>#{ticket.id} · {ticket.subject}</strong>
                      <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>
                        {ticket.category} · {client ? `${client.name} (${client.email} · ${client.phone})` : `Client #${ticket.clientId}`}
                      </span>
                    </div>
                    <form action={updateTicketStatusAdmin} className="ticket-status-inline">
                      <input type="hidden" name="ticketId" value={ticket.id} />
                      <select name="status" defaultValue={ticket.status}>
                        <option value="open">Open</option>
                        <option value="answered">Answered</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button className="button button-small button-outline" type="submit">Update</button>
                    </form>
                  </div>

                  <div className="ticket-thread">
                    {msgs.map((m) => (
                      <div key={m.id} className={m.senderRole === 'owner' ? 'ticket-msg ticket-msg-owner' : 'ticket-msg ticket-msg-client'}>
                        <div className="ticket-msg-meta">
                          <strong>{m.senderRole === 'owner' ? 'Owner (You)' : m.senderName}</strong>
                          <span>{m.createdAt.slice(0, 16).replace('T', ' ')}</span>
                        </div>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>

                  <form action={replyTicketAdmin} className="ticket-reply-form">
                    <input type="hidden" name="ticketId" value={ticket.id} />
                    <input name="body" required maxLength={2000} placeholder="Write a reply to this client..." />
                    <button className="button button-small button-dark" type="submit">Send reply</button>
                  </form>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="booking-empty">No support tickets yet.</p>
        )}
      </section>

      <div className="admin-grid" id="ip-security">
        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">CLIENT ACTIVITY</p><h2>Client login &amp; register logs</h2></div>
            <span className="count-pill">{loginLogs.length} recent</span>
          </div>
          <p>See every client login and registration attempt with their IP address. Click &ldquo;Block IP&rdquo; to block an IP from signing in or registering.</p>
          {loginLogs.length ? (
            <div className="visitor-table-wrap">
              <table className="visitor-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Email</th>
                    <th>IP Address</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loginLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{log.createdAt.slice(0, 16).replace('T', ' ')}</td>
                      <td>{log.email}</td>
                      <td>{log.ipAddress}</td>
                      <td>
                        <span className={`branch-badge ${log.status === 'success' ? 'branch-badge-open' : 'branch-badge-closed'}`}>
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {!blockedSet.has(log.ipAddress) ? (
                          <form action={blockIpAddress}>
                            <input type="hidden" name="ipAddress" value={log.ipAddress} />
                            <input type="hidden" name="reason" value={`Blocked from login log (${log.email})`} />
                            <button className="button button-small button-outline" type="submit">Block IP</button>
                          </form>
                        ) : (
                          <span style={{ fontSize: 11, color: '#8b2e2e', fontWeight: 600 }}>Blocked</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="booking-empty">No client login attempts recorded yet.</p>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">ACCESS CONTROL</p><h2>Blocked IP addresses</h2></div>
            <span className="count-pill">{blocked.length} blocked</span>
          </div>
          <p>Blocked IPs cannot register new accounts or sign in to the client portal.</p>
          <form action={blockIpAddress} className="admin-form" style={{ marginBottom: 18 }}>
            <div className="admin-inline-fields">
              <label>IP Address<input name="ipAddress" required maxLength={64} placeholder="e.g. 203.0.113.42" /></label>
              <label>Reason (optional)<input name="reason" maxLength={140} placeholder="e.g. Spam or abuse" /></label>
            </div>
            <button className="button button-small button-dark" type="submit">Block IP address</button>
          </form>

          {blocked.length ? (
            <ul className="booking-list">
              {blocked.map((item) => (
                <li key={item.id}>
                  <div className="booking-guest">
                    <strong>{item.ipAddress}</strong>
                    <span className="booking-created">Blocked {item.createdAt.slice(0, 10)}</span>
                  </div>
                  <div className="booking-details">
                    <span>{item.reason || 'Blocked by admin'}</span>
                  </div>
                  <form action={unblockIpAddress}>
                    <input type="hidden" name="id" value={item.id} />
                    <button className="button button-small button-outline" type="submit">Unblock</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="booking-empty">No blocked IP addresses.</p>
          )}
        </section>
      </div>
    </AdminShell>
  )
}
