import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, branches, contactProfiles } from '@/lib/schema'
import { activateProfile, addBranch, addContactProfile, deleteBranch, isAdmin, toggleBranch, updateBranch, updateContactProfile } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminLocationsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const branchRows = db.select().from(branches).orderBy(asc(branches.sortOrder), asc(branches.id)).all()
  const profiles = db.select().from(contactProfiles).orderBy(asc(contactProfiles.id)).all()
  const openBranchCount = branchRows.filter((b) => b.isOpen).length
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="locations"
      eyebrow="BRANCHES & LOCATIONS"
      title="Branches & Locations"
      subtitle="Add new spa branches or locations, edit their address, phone, and photo, or close any branch temporarily."
      newBookingsCount={newCount}
    >
      {params.saved === 'branch' && (
        <p className="price-saved-message admin-banner" role="status">Branches updated. The live website and booking calendar have been refreshed.</p>
      )}
      {params.saved === 'location' && (
        <p className="price-saved-message admin-banner" role="status">Contact profile saved.</p>
      )}
      {params.error === 'image' && (
        <p className="form-error admin-banner" role="alert">Please choose a valid image file under 15 MB.</p>
      )}

      <section className="admin-panel admin-panel-wide" id="branches-panel">
        <div className="panel-title">
          <div><p className="eyebrow">ALL LOCATIONS</p><h2>Manage branches</h2></div>
          <span className="status-pill">{openBranchCount} / {branchRows.length} OPEN</span>
        </div>
        <p>Every branch here appears in the Locations section and Booking Calendar on your website. Close a branch temporarily or add new ones anytime.</p>

        <div className="branch-grid">
          {branchRows.map((branch) => (
            <div className={`branch-card ${branch.isOpen ? 'branch-card-open' : 'branch-card-closed'}`} key={branch.id}>
              <div className="branch-card-top">
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <img src={branch.image} alt={branch.name} style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />
                  <div>
                    <span className="eyebrow">{branch.countryLabel || branch.region}</span>
                    <h3>{branch.name}</h3>
                  </div>
                </div>
                <span className={`branch-badge ${branch.isOpen ? 'branch-badge-open' : 'branch-badge-closed'}`}>
                  {branch.isOpen ? 'OPEN' : 'CLOSED'}
                </span>
              </div>

              <div className="crud-card-badges">
                <form action={toggleBranch} className="branch-toggle-form">
                  <input type="hidden" name="id" value={branch.id} />
                  <input type="hidden" name="open" value={String(!branch.isOpen)} />
                  <input type="hidden" name="returnTo" value="/admin/locations?saved=branch#branches-panel" />
                  <button className={`button button-small ${branch.isOpen ? 'button-outline' : 'button-dark'}`} type="submit">
                    {branch.isOpen ? 'Close branch' : 'Reopen branch'}
                  </button>
                </form>
                {branchRows.length > 1 && (
                  <form action={deleteBranch}>
                    <input type="hidden" name="id" value={branch.id} />
                    <button className="button button-small button-outline" type="submit">Delete branch</button>
                  </form>
                )}
              </div>

              <details className="add-profile">
                <summary>Edit {branch.name} details &amp; photo</summary>
                <form action={updateBranch} className="admin-form profile-form">
                  <input type="hidden" name="id" value={branch.id} />
                  <div className="admin-inline-fields">
                    <label>Branch name<input name="name" defaultValue={branch.name} required maxLength={120} /></label>
                    <label>Phone<input name="phone" defaultValue={branch.phone} maxLength={40} /></label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>City (EN)<input name="city" defaultValue={branch.city} required maxLength={80} /></label>
                    <label>City (AR)<input name="cityArabic" dir="rtl" defaultValue={branch.cityArabic} maxLength={80} /></label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>Region / Country (EN)<input name="region" defaultValue={branch.region} required maxLength={120} /></label>
                    <label>Region / Country (AR)<input name="regionArabic" dir="rtl" defaultValue={branch.regionArabic} maxLength={120} /></label>
                  </div>
                  <label>Address<input name="address" defaultValue={branch.address} required maxLength={240} /></label>
                  <label>Closed notice (shown when closed)<input name="closedNote" defaultValue={branch.closedNote} maxLength={240} /></label>
                  <label>Replace photo (any image · max 15 MB)<input name="image" type="file" accept="image/*" /></label>
                  <button className="button button-small button-dark" type="submit">Save branch</button>
                </form>
              </details>
            </div>
          ))}
        </div>

        <details className="add-profile" style={{ marginTop: 22 }}>
          <summary>+ Add a new branch / location</summary>
          <form action={addBranch} className="admin-form profile-form">
            <div className="admin-inline-fields">
              <label>Branch display name<input name="name" placeholder="e.g. Alexandria, Egypt" required maxLength={120} /></label>
              <label>Phone (optional)<input name="phone" placeholder="+20 ..." maxLength={40} /></label>
            </div>
            <div className="admin-inline-fields">
              <label>City (English)<input name="city" placeholder="Alexandria" required maxLength={80} /></label>
              <label>City (Arabic)<input name="cityArabic" dir="rtl" placeholder="الإسكندرية" maxLength={80} /></label>
            </div>
            <div className="admin-inline-fields">
              <label>Region / Country (English)<input name="region" placeholder="Egypt" required maxLength={120} /></label>
              <label>Region / Country (Arabic)<input name="regionArabic" dir="rtl" placeholder="مصر" maxLength={120} /></label>
            </div>
            <label>Address<input name="address" placeholder="Street or neighborhood" required maxLength={240} /></label>
            <label>Branch photo (optional · max 15 MB)<input name="image" type="file" accept="image/*" /></label>
            <button className="button button-dark" type="submit">Add branch</button>
          </form>
        </details>
      </section>

      <section className="admin-panel location-panel" id="locations-panel">
        <div className="panel-title">
          <div><p className="eyebrow">HEADER &amp; FOOTER CONTACT</p><h2>Active contact profiles (Both Branches)</h2></div>
          <span className="status-pill">{profiles.filter((p) => p.isActive).length} LIVE</span>
        </div>
        <p>Toggle which branches appear in the top bar and footer (both USA &amp; Egypt can be live at the same time), or edit any profile.</p>
        <div className="profile-list">
          {profiles.map((profile) => (
            <div className={`crud-card ${profile.isActive ? 'profile-active-card' : ''}`} key={profile.id}>
              <div className="profile-row">
                <div>
                  <strong>{profile.label}</strong>
                  <span>{profile.phone} · {profile.email} · {profile.address}</span>
                </div>
                <form action={activateProfile}>
                  <input type="hidden" name="id" value={profile.id} />
                  <button className={profile.isActive ? 'button button-small button-dark' : 'button button-small button-outline'} type="submit">
                    {profile.isActive ? 'Shown in Header & Footer' : 'Show in Header & Footer'}
                  </button>
                </form>
              </div>
              <details className="add-profile">
                <summary>Edit {profile.label} details</summary>
                <form action={updateContactProfile} className="admin-form profile-form">
                  <input type="hidden" name="id" value={profile.id} />
                  <label>Location label<input name="label" defaultValue={profile.label} required /></label>
                  <label>Phone<input name="phone" defaultValue={profile.phone} required /></label>
                  <label>WhatsApp (optional)<input name="whatsapp" defaultValue={profile.whatsapp ?? ''} /></label>
                  <label>Email<input name="email" type="email" defaultValue={profile.email} required /></label>
                  <label>Address<input name="address" defaultValue={profile.address} required /></label>
                  <label>Notice<input name="noticeText" defaultValue={profile.noticeText} /></label>
                  <button className="button button-small button-dark" type="submit">Save location</button>
                </form>
              </details>
            </div>
          ))}
        </div>
        <details className="add-profile">
          <summary>+ Add another contact profile</summary>
          <form action={addContactProfile} className="admin-form profile-form">
            <label>Location label<input name="label" placeholder="Egypt" required /></label>
            <label>Phone<input name="phone" placeholder="+20 ..." required /></label>
            <label>WhatsApp (optional)<input name="whatsapp" placeholder="+20 ..." /></label>
            <label>Email<input name="email" type="email" required /></label>
            <label>Address<input name="address" required /></label>
            <label>Notice<input name="noticeText" defaultValue="Please give 48hr turn around" /></label>
            <button className="button button-dark" type="submit">Save location</button>
          </form>
        </details>
      </section>
    </AdminShell>
  )
}
