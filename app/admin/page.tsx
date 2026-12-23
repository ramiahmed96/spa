import { asc, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, branches, galleryImages, menuPrices, offers, services } from '@/lib/schema'
import { isAdmin, toggleBranch } from './actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen error={params.error} />

  const branchRows = db.select().from(branches).orderBy(asc(branches.sortOrder), asc(branches.id)).all()
  const openBranchCount = branchRows.filter((b) => b.isOpen).length

  const serviceRows = db.select().from(services).all()
  const offerRows = db.select().from(offers).all()
  const priceRows = db.select().from(menuPrices).all()
  const galleryRows = db.select().from(galleryImages).all()
  const recentBookings = db.select().from(bookingRequests).orderBy(desc(bookingRequests.createdAt)).limit(5).all()
  const newBookingsCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="overview"
      eyebrow="OWNER STUDIO"
      title="Good to see you, Bestie."
      subtitle="Manage your branches, bookings, calendar, services, photos, visitors, and SEO from one organized place."
      newBookingsCount={newBookingsCount}
    >
      {params.saved === 'branch' && (
        <p className="price-saved-message admin-banner" role="status">Branch status updated on the live website.</p>
      )}

      <div className="admin-stats" aria-label="Spa overview">
        <div className="admin-stat-card">
          <span className="eyebrow">BRANCHES OPEN</span>
          <strong>{openBranchCount} / {branchRows.length}</strong>
          <span>{branchRows.map((b) => `${b.city}: ${b.isOpen ? 'Open' : 'Closed'}`).join(' · ')}</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">NEW BOOKINGS</span>
          <strong>{newBookingsCount}</strong>
          <span>Waiting for confirmation</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">SERVICES &amp; MENU</span>
          <strong>{serviceRows.filter((s) => s.active).length} / {priceRows.length}</strong>
          <span>Active services / menu prices</span>
        </div>
        <div className="admin-stat-card">
          <span className="eyebrow">MEDIA &amp; OFFERS</span>
          <strong>{galleryRows.length} / {offerRows.filter((o) => o.active).length}</strong>
          <span>Gallery photos / active offers</span>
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
                    <strong>{request.name}</strong>
                    <span>{request.phone}</span>
                  </div>
                  <div className="booking-details">
                    <span><strong>{request.service}</strong> · {request.location}</span>
                    <span className="booking-created">{request.requestedDate || 'Flexible date'}{request.requestedTime ? ` at ${request.requestedTime}` : ''}</span>
                  </div>
                  <span className="status-pill">{request.status.toUpperCase()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="booking-empty">No booking requests yet.</p>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">QUICK JUMP</p><h2>Studio sections</h2></div>
          </div>
          <p>Jump directly to the section you want to update:</p>
          <div className="quick-links-grid">
            <a className="quick-link-card" href="/admin/services"><strong>Services &amp; Pricing</strong><span>Edit treatments, offers, and EGP/USD prices</span></a>
            <a className="quick-link-card" href="/admin/availability"><strong>Calendar &amp; Hours</strong><span>Set free days/hours and block dates</span></a>
            <a className="quick-link-card" href="/admin/visitors"><strong>Visitors &amp; Charts</strong><span>See who visited and from where</span></a>
            <a className="quick-link-card" href="/admin/locations"><strong>Branches &amp; Locations</strong><span>Add branches, close/open, edit addresses</span></a>
          </div>
        </section>
      </div>
    </AdminShell>
  )
}
