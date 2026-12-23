import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, visitorLogs } from '@/lib/schema'
import { clearVisitorLogs, isAdmin } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

function countBy(items: string[]): { label: string; count: number }[] {
  const map = new Map<string, number>()
  for (const item of items) {
    const key = item || 'Unknown'
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
}

export default async function AdminVisitorsPage({ searchParams }: { searchParams: Promise<{ saved?: string; page?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const allVisits = db.select().from(visitorLogs).orderBy(desc(visitorLogs.createdAt)).all()
  const pageSize = 20
  const totalPages = Math.max(1, Math.ceil(allVisits.length / pageSize))
  const currentPage = Math.min(totalPages, Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1))
  const pagedVisits = allVisits.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const todayStr = new Date().toISOString().slice(0, 10)
  const sevenDaysAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)

  const totalVisits = allVisits.length
  const uniqueIpCount = new Set(allVisits.map((v) => v.ipAddress)).size
  const todayVisits = allVisits.filter((v) => v.createdAt.slice(0, 10) === todayStr).length
  const weekVisits = allVisits.filter((v) => v.createdAt.slice(0, 10) >= sevenDaysAgo).length

  const byLocation = countBy(allVisits.map((v) => (v.city ? `${v.country} · ${v.city}` : v.country)))
  const byReferrer = countBy(allVisits.map((v) => v.referrer))
  const byDevice = countBy(allVisits.map((v) => v.device))
  const byLang = countBy(allVisits.map((v) => (v.lang === 'ar' ? 'Arabic (العربية)' : 'English')))

  // Build last 14 days series
  const dailySeries: { date: string; shortLabel: string; count: number }[] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000)
    const dateStr = d.toISOString().slice(0, 10)
    const count = allVisits.filter((v) => v.createdAt.slice(0, 10) === dateStr).length
    dailySeries.push({
      date: dateStr,
      shortLabel: `${dateStr.slice(5, 7)}/${dateStr.slice(8, 10)}`,
      count,
    })
  }
  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.count))
  const maxLocation = Math.max(1, ...byLocation.map((l) => l.count))
  const maxReferrer = Math.max(1, ...byReferrer.map((r) => r.count))

  return (
    <AdminShell
      active="visitors"
      eyebrow="TRAFFIC & INSIGHTS"
      title="Visitors & Charts"
      subtitle="Unique visitors are recorded once per IP address every 6 hours (repeat visits from the same IP within 6 hours are ignored)."
      newBookingsCount={newCount}
    >
      <p className="price-saved-message admin-banner" role="note">
        <strong>6-Hour Unique Visitor Rule:</strong> Each IP address is recorded at most once every 6 hours. If the same visitor returns after 6 hours, a new visit is recorded.
      </p>
      {params.saved === 'cleared' && (
        <p className="price-saved-message admin-banner" role="status">Visitor logs cleared.</p>
      )}

      <div className="admin-stats" aria-label="Visitor summary">
        <div className="admin-stat-card">
          <span className="eyebrow">UNIQUE VISITS (6H)</span>
          <strong>{totalVisits}</strong>
          <span>{uniqueIpCount} distinct IP addresses</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">TODAY</span>
          <strong>{todayVisits}</strong>
          <span>{todayStr}</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">LAST 7 DAYS</span>
          <strong>{weekVisits}</strong>
          <span>Recent weekly traffic</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">TOP LOCATION</span>
          <strong style={{ fontSize: 24 }}>{byLocation[0]?.label ?? '—'}</strong>
          <span>{byLocation[0] ? `${byLocation[0].count} visits` : 'No visits yet'}</span>
        </div>
      </div>

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">DAILY TRAFFIC</p><h2>Visits over the last 14 days</h2></div>
          <span className="status-pill">{totalVisits} TOTAL</span>
        </div>
        <div className="visitor-bar-chart" role="img" aria-label="Daily visits bar chart for the last 14 days">
          {dailySeries.map((day) => {
            const pct = Math.round((day.count / maxDaily) * 100)
            return (
              <div className="visitor-bar-col" key={day.date} title={`${day.date}: ${day.count} visits`}>
                <span className="visitor-bar-count">{day.count}</span>
                <div className="visitor-bar-track">
                  <div className="visitor-bar-fill" style={{ height: `${Math.max(day.count > 0 ? 8 : 2, pct)}%` }} />
                </div>
                <span className="visitor-bar-date">{day.shortLabel}</span>
              </div>
            )
          })}
        </div>
      </section>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">GEOGRAPHY</p><h2>Where visitors are from</h2></div>
            <span className="count-pill">{byLocation.length} places</span>
          </div>
          {byLocation.length ? (
            <div className="hbar-list">
              {byLocation.slice(0, 10).map((item) => (
                <div className="hbar-row" key={item.label}>
                  <div className="hbar-head">
                    <span>{item.label}</span>
                    <strong>{item.count} ({Math.round((item.count / totalVisits) * 100)}%)</strong>
                  </div>
                  <div className="hbar-track">
                    <div className="hbar-fill" style={{ width: `${Math.round((item.count / maxLocation) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="booking-empty">No visitor locations recorded yet. Visit the homepage to record your first visit.</p>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">ACQUISITION &amp; DEVICES</p><h2>Traffic sources &amp; devices</h2></div>
          </div>
          <div className="hbar-list">
            {byReferrer.slice(0, 6).map((item) => (
              <div className="hbar-row" key={item.label}>
                <div className="hbar-head">
                  <span>Source: {item.label}</span>
                  <strong>{item.count}</strong>
                </div>
                <div className="hbar-track">
                  <div className="hbar-fill hbar-fill-gold" style={{ width: `${Math.round((item.count / maxReferrer) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="split-pills">
            <div>
              <p className="eyebrow">DEVICES</p>
              <div className="mini-stat-row">
                {byDevice.map((d) => (
                  <span key={d.label} className="count-pill">{d.label}: {d.count}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="eyebrow">LANGUAGES</p>
              <div className="mini-stat-row">
                {byLang.map((l) => (
                  <span key={l.label} className="count-pill">{l.label}: {l.count}</span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="admin-panel" id="visitor-log-table">
        <div className="panel-title">
          <div><p className="eyebrow">LIVE LOG</p><h2>Recent visitors (Page {currentPage} of {totalPages})</h2></div>
          <form action={clearVisitorLogs}>
            <button className="button button-small button-outline" type="submit">Clear logs</button>
          </form>
        </div>
        {pagedVisits.length ? (
          <>
            <div className="visitor-table-wrap">
              <table className="visitor-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>IP Address</th>
                    <th>From (Location)</th>
                    <th>Source</th>
                    <th>Device</th>
                    <th>Language</th>
                    <th>Page</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedVisits.map((visit) => (
                    <tr key={visit.id}>
                      <td>{visit.createdAt.slice(0, 16).replace('T', ' ')}</td>
                      <td>{visit.ipAddress}</td>
                      <td>{visit.city ? `${visit.country} · ${visit.city}` : visit.country}</td>
                      <td>{visit.referrer}</td>
                      <td>{visit.device}</td>
                      <td>{visit.lang === 'ar' ? 'Arabic' : 'English'}</td>
                      <td>{visit.path}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <nav className="admin-pagination" aria-label="Visitor log pages">
                {currentPage > 1 ? (
                  <a className="button button-small button-outline" href={`/admin/visitors?page=${currentPage - 1}#visitor-log-table`}>← Previous</a>
                ) : (
                  <span className="admin-page-disabled">← Previous</span>
                )}
                <span className="admin-page-info">
                  Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, allVisits.length)} of {allVisits.length}
                </span>
                {currentPage < totalPages ? (
                  <a className="button button-small button-outline" href={`/admin/visitors?page=${currentPage + 1}#visitor-log-table`}>Next →</a>
                ) : (
                  <span className="admin-page-disabled">Next →</span>
                )}
              </nav>
            )}
          </>
        ) : (
          <p className="booking-empty">No visitors recorded yet.</p>
        )}
      </section>
    </AdminShell>
  )
}
