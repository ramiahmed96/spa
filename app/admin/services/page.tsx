import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, offers, services } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { addOffer, addService, deleteOffer, deleteService, isAdmin, toggleOffer, toggleService, updateOffer, updateService } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminServicesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const dashboard = await laravelApi.getAdminDashboard()
  const serviceRows = Array.isArray(dashboard?.services)
    ? (dashboard.services as Array<{ id: number; title: string; description: string; button_label: string; href: string; active: boolean | number }>).map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        buttonLabel: s.button_label,
        href: s.href,
        active: Boolean(s.active),
      }))
    : db.select().from(services).orderBy(asc(services.sortOrder)).all()
  const offerRows = Array.isArray(dashboard?.offers)
    ? (dashboard.offers as Array<{ id: number; title: string; description: string; badge: string | null; href: string | null; active: boolean | number }>).map((o) => ({
        id: o.id,
        title: o.title,
        description: o.description,
        badge: o.badge,
        href: o.href,
        active: Boolean(o.active),
      }))
    : db.select().from(offers).orderBy(asc(offers.sortOrder)).all()
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="services"
      eyebrow="OFFERINGS & GIFTS"
      title="Services & Offers"
      subtitle="Edit your featured services and gift & glow offers."
      newBookingsCount={newCount}
    >
      {params.saved === 'services' && <p className="price-saved-message admin-banner" role="status">Services updated on the live site.</p>}
      {params.saved === 'offers' && <p className="price-saved-message admin-banner" role="status">Offers &amp; gifts updated on the live site.</p>}

      <div className="admin-grid">
        <section className="admin-panel service-overview" id="services-panel">
          <div className="panel-title">
            <div><p className="eyebrow">ON THE MENU</p><h2>Services</h2></div>
            <span className="count-pill">{serviceRows.length} services</span>
          </div>
          <p>Edit service names, descriptions, and button labels, hide them from the public site, or add new ones.</p>
          <div className="crud-list">
            {serviceRows.map((service) => (
              <div className="crud-card" key={service.id}>
                <div className="crud-card-head">
                  <strong>{service.title}</strong>
                  <div className="crud-card-badges">
                    <span className="status-pill">{service.active ? 'VISIBLE' : 'HIDDEN'}</span>
                    <form action={toggleService}>
                      <input type="hidden" name="id" value={service.id} />
                      <input type="hidden" name="active" value={String(!service.active)} />
                      <button className="button button-small button-outline" type="submit">{service.active ? 'Hide' : 'Show'}</button>
                    </form>
                    <form action={deleteService}>
                      <input type="hidden" name="id" value={service.id} />
                      <button className="button button-small button-outline" type="submit">Delete</button>
                    </form>
                  </div>
                </div>
                <form action={updateService} className="admin-form">
                  <input type="hidden" name="id" value={service.id} />
                  <label>Service name<input name="title" defaultValue={service.title} required maxLength={80} /></label>
                  <label>Description<textarea name="description" defaultValue={service.description} required maxLength={240} rows={2} /></label>
                  <div className="admin-inline-fields">
                    <label>Button label<input name="buttonLabel" defaultValue={service.buttonLabel} required maxLength={40} /></label>
                    <label>Link<input name="href" defaultValue={service.href} required maxLength={500} /></label>
                  </div>
                  <button className="button button-small button-dark" type="submit">Save service</button>
                </form>
              </div>
            ))}
          </div>
          <details className="add-profile">
            <summary>+ Add a service</summary>
            <form action={addService} className="admin-form profile-form">
              <label>Service name<input name="title" required maxLength={80} /></label>
              <label>Description<input name="description" required maxLength={240} /></label>
              <label>Button label<input name="buttonLabel" defaultValue="Book this service" required maxLength={40} /></label>
              <label>Booking or detail link<input name="href" defaultValue="/#booking" required maxLength={500} /></label>
              <button className="button button-dark" type="submit">Add to services</button>
            </form>
          </details>
        </section>

        <section className="admin-panel service-overview" id="offers-panel">
          <div className="panel-title">
            <div><p className="eyebrow">LITTLE TREATS</p><h2>Offers &amp; gifts</h2></div>
            <span className="count-pill">{offerRows.length} offers</span>
          </div>
          <p>Edit the Gift &amp; Glow cards (Skin Care, Subscription, Gift Cards) or add new offers.</p>
          <div className="crud-list">
            {offerRows.map((offer) => (
              <div className="crud-card" key={offer.id}>
                <div className="crud-card-head">
                  <strong>{offer.title}</strong>
                  <div className="crud-card-badges">
                    <span className="status-pill">{offer.active ? 'VISIBLE' : 'HIDDEN'}</span>
                    <form action={toggleOffer}>
                      <input type="hidden" name="id" value={offer.id} />
                      <input type="hidden" name="active" value={String(!offer.active)} />
                      <button className="button button-small button-outline" type="submit">{offer.active ? 'Hide' : 'Show'}</button>
                    </form>
                    <form action={deleteOffer}>
                      <input type="hidden" name="id" value={offer.id} />
                      <button className="button button-small button-outline" type="submit">Delete</button>
                    </form>
                  </div>
                </div>
                <form action={updateOffer} className="admin-form">
                  <input type="hidden" name="id" value={offer.id} />
                  <label>Offer title<input name="title" defaultValue={offer.title} required maxLength={80} /></label>
                  <label>Description<textarea name="description" defaultValue={offer.description} required maxLength={240} rows={2} /></label>
                  <div className="admin-inline-fields">
                    <label>Badge (optional)<input name="badge" defaultValue={offer.badge ?? ''} maxLength={40} placeholder="e.g. Coming soon" /></label>
                    <label>External link (optional)<input name="href" defaultValue={offer.href ?? ''} maxLength={500} placeholder="https://" /></label>
                  </div>
                  <button className="button button-small button-dark" type="submit">Save offer</button>
                </form>
              </div>
            ))}
          </div>
          <details className="add-profile">
            <summary>+ Add an offer</summary>
            <form action={addOffer} className="admin-form profile-form">
              <label>Offer title<input name="title" required maxLength={80} /></label>
              <label>Description<input name="description" required maxLength={240} /></label>
              <label>Badge (optional)<input name="badge" maxLength={40} placeholder="e.g. New" /></label>
              <label>External link (optional)<input name="href" maxLength={500} placeholder="https://" /></label>
              <button className="button button-dark" type="submit">Add offer</button>
            </form>
          </details>
        </section>
      </div>
    </AdminShell>
  )
}
