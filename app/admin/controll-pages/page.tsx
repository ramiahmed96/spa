import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, settings } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { PAGE_SECTION_TOGGLES } from '@/lib/page-sections'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { isAdmin } from '../actions'
import { savePageVisibilityAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminControlPagesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const localRows = db.select().from(settings).all()
  const dashboard = await laravelApi.getAdminDashboard()
  const remoteSettings = (dashboard?.settings && typeof dashboard.settings === 'object'
    ? dashboard.settings
    : {}) as Record<string, string>
  const values = { ...Object.fromEntries(localRows.map((r) => [r.key, r.value])), ...remoteSettings }
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const hiddenCount = PAGE_SECTION_TOGGLES.filter((s) => values[s.key] === 'false').length

  return (
    <AdminShell
      active="controll-pages"
      eyebrow="HOMEPAGE VISIBILITY"
      title="Control Pages & Sections"
      subtitle="Show or hide any section on the homepage instantly without deleting its content."
      newBookingsCount={newCount}
    >
      {params.saved === '1' && (
        <p className="price-saved-message admin-banner" role="status">
          Homepage section visibility updated on the live site!
        </p>
      )}

      <section className="admin-panel" id="control-pages-panel">
        <div className="panel-title">
          <div>
            <p className="eyebrow">TOGGLE SECTIONS</p>
            <h2>Home Page Sections</h2>
          </div>
          <span className="count-pill">
            {PAGE_SECTION_TOGGLES.length - hiddenCount} visible · {hiddenCount} hidden
          </span>
        </div>
        <p>Choose whether each section is visible or hidden on your public homepage, then click Save.</p>

        <form action={savePageVisibilityAction} className="admin-form">
          <div className="crud-list">
            {PAGE_SECTION_TOGGLES.map((section) => {
              const isVisible = values[section.key] !== 'false'
              return (
                <div
                  className="crud-card"
                  key={section.key}
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong>{section.label}</strong>
                      <span className="status-pill">{isVisible ? 'VISIBLE' : 'HIDDEN'}</span>
                    </div>
                    <div style={{ fontSize: 12.5, opacity: 0.78, marginTop: 3 }}>{section.description}</div>
                  </div>
                  <select
                    name={section.key}
                    defaultValue={isVisible ? 'true' : 'false'}
                    aria-label={section.label}
                    style={{ minWidth: 150, padding: '8px 12px', borderRadius: 10 }}
                  >
                    <option value="true">Show on Home</option>
                    <option value="false">Hide from Home</option>
                  </select>
                </div>
              )
            })}
          </div>

          <button className="button button-dark" type="submit" style={{ marginTop: 8 }}>
            Save Homepage Visibility →
          </button>
        </form>
      </section>
    </AdminShell>
  )
}
