import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, settings } from '@/lib/schema'
import { getLaravelApiBase } from '@/lib/laravel-api'
import { getSmtpConfig } from '@/lib/mailer'
import { isAdmin, sendTestEmail, updateSystemSettings } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; testSent?: string; testError?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const settingRows = db.select().from(settings).all()
  const values = Object.fromEntries(settingRows.map((r) => [r.key, r.value]))
  const apiBase = getLaravelApiBase()
  const smtp = getSmtpConfig()
  const newBookingsCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="settings"
      eyebrow="SYSTEM CONFIGURATION"
      title="API & SMTP Settings"
      subtitle="Configure the Laravel Backend API base URL and Gmail/SMTP email settings for instant booking & ticket notifications."
      newBookingsCount={newBookingsCount}
    >
      {params.saved === '1' && (
        <p className="price-saved-message admin-banner" role="status">API &amp; SMTP settings saved successfully.</p>
      )}
      {params.testSent === '1' && (
        <p className="price-saved-message admin-banner" role="status">Test email sent to {smtp.notifyTo}!</p>
      )}
      {params.testError && (
        <p className="form-error admin-banner" role="alert">Email test failed: {params.testError}</p>
      )}

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">BACKEND &amp; EMAIL</p><h2>API Provider &amp; SMTP Mailer</h2></div>
          <span className="status-pill">{smtp.enabled ? 'EMAIL ACTIVE' : 'EMAIL PAUSED'}</span>
        </div>
        <p>Changes here apply immediately to all website API calls and booking email notifications.</p>

        <form action={updateSystemSettings} className="admin-form">
          <fieldset className="copy-fieldset">
            <legend>Laravel Backend API</legend>
            <label>API Base URL (provides site data, bookings, clients &amp; sync)
              <input name="laravel_api_url" type="url" defaultValue={apiBase} required placeholder="https://api-spa.mr-zynqor.lat/api" />
            </label>
          </fieldset>

          <fieldset className="copy-fieldset">
            <legend>Email Notifications (SMTP)</legend>
            <div className="copy-fields-grid">
              <label>Receive notifications at (To Email)
                <input name="notify_email_to" type="email" defaultValue={smtp.notifyTo} required placeholder="devmarcel25@gmail.com" />
              </label>
              <label>Sender display name
                <input name="smtp_from_name" defaultValue={smtp.fromName} required placeholder="Renee Niuvell Spa" />
              </label>
              <label>SMTP Host
                <input name="smtp_host" defaultValue={smtp.host} required placeholder="smtp.gmail.com" />
              </label>
              <label>SMTP Port
                <input name="smtp_port" type="number" defaultValue={String(smtp.port)} required placeholder="465" />
              </label>
              <label>SMTP Username / Gmail
                <input name="smtp_user" type="email" defaultValue={smtp.user} required placeholder="devmarcel25@gmail.com" />
              </label>
              <label>SMTP App Password (leave blank to keep current)
                <input name="smtp_pass" type="password" defaultValue={values.smtp_pass ?? ''} placeholder="16-character app password" autoComplete="new-password" />
              </label>
              <label>Send email on new bookings &amp; tickets
                <select name="smtp_enabled" defaultValue={smtp.enabled ? 'true' : 'false'}>
                  <option value="true">Enabled (Send emails)</option>
                  <option value="false">Disabled</option>
                </select>
              </label>
            </div>
          </fieldset>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <button className="button button-dark" type="submit">Save settings <span aria-hidden="true">→</span></button>
          </div>
        </form>

        <form action={sendTestEmail} style={{ marginTop: 16 }}>
          <button className="button button-outline button-small" type="submit">Send test email to {smtp.notifyTo || 'receiver'}</button>
        </form>
      </section>
    </AdminShell>
  )
}
