import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, settings } from '@/lib/schema'
import { siteCopyFields } from '@/lib/site-copy'
import { laravelApi } from '@/lib/laravel-api'
import { isAdmin, updateSettings } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminContentPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const settingRows = db.select().from(settings).all()
  const remoteDashboard = await laravelApi.getAdminDashboard()
  const remoteSettings = (remoteDashboard?.settings && typeof remoteDashboard.settings === 'object'
    ? remoteDashboard.settings
    : {}) as Record<string, string>
  const values = { ...Object.fromEntries(settingRows.map((row) => [row.key, row.value])), ...remoteSettings }
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="content"
      eyebrow="CONTENT & SEARCH"
      title="Website Copy & SEO"
      subtitle="Edit every English headline, WhatsApp number, Instagram link, footer tagline, and Google SEO metadata."
      newBookingsCount={newCount}
    >
      {params.saved === 'copy' && (
        <p className="price-saved-message admin-banner" role="status">All website text and SEO settings saved.</p>
      )}

      <section className="admin-panel site-copy-panel" id="site-copy">
        <div className="panel-title">
          <div><p className="eyebrow">MAKE IT YOURS</p><h2>All homepage text, links &amp; SEO</h2></div>
          <span className="status-pill">LIVE SITE</span>
        </div>
        <p>Changes here update the public website and search engine metadata immediately.</p>
        <form action={updateSettings} className="admin-form">
          <input type="hidden" name="returnTo" value="/admin/content?saved=copy" />
          {[...new Set(siteCopyFields.map((field) => field.group))].map((group) => (
            <fieldset className="copy-fieldset" key={group}>
              <legend>{group}</legend>
              <div className="copy-fields-grid">
                {siteCopyFields.filter((field) => field.group === group).map((field) => (
                  <label key={field.key} className={field.multiline ? 'copy-field-full' : ''}>
                    {field.label}
                    {field.multiline ? (
                      <textarea name={field.key} defaultValue={values[field.key] ?? field.fallback} required={!field.optional} maxLength={1200} rows={3} />
                    ) : (
                      <input name={field.key} defaultValue={values[field.key] ?? field.fallback} required={!field.optional} maxLength={1200} />
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button className="button button-dark" type="submit">Save all text &amp; SEO <span aria-hidden="true">→</span></button>
        </form>
      </section>
    </AdminShell>
  )
}
