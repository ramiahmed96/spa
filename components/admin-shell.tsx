import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminNotifications } from '@/lib/schema'
import { login, logout } from '@/app/admin/actions'
import { AdminNotificationBell } from './admin-notification-bell'

type AdminPageKey =
  | 'overview'
  | 'notifications'
  | 'bookings'
  | 'availability'
  | 'tickets'
  | 'clients'
  | 'visitors'
  | 'services'
  | 'pricing'
  | 'products'
  | 'orders'
  | 'gift-cards'
  | 'categories'
  | 'media'
  | 'content'
  | 'controll-pages'
  | 'locations'
  | 'settings'

const navItems: { key: AdminPageKey; href: string; label: string }[] = [
  { key: 'overview', href: '/admin', label: 'Overview' },
  { key: 'notifications', href: '/admin/notifications', label: 'Notifications' },
  { key: 'bookings', href: '/admin/bookings', label: 'Bookings' },
  { key: 'availability', href: '/admin/availability', label: 'Calendar & Hours' },
  { key: 'clients', href: '/admin/clients', label: 'Clients' },
  { key: 'tickets', href: '/admin/tickets', label: 'Tickets & Security' },
  { key: 'visitors', href: '/admin/visitors', label: 'Visitors & Charts' },
  { key: 'services', href: '/admin/services', label: 'Services & Offers' },
  { key: 'pricing', href: '/admin/pricing', label: 'Pricing' },
  { key: 'products', href: '/admin/products', label: 'Products' },
  { key: 'orders', href: '/admin/orders', label: 'Orders' },
  { key: 'gift-cards', href: '/admin/gift-cards', label: 'Gift Cards' },
  { key: 'categories', href: '/admin/categories', label: 'Categories' },
  { key: 'media', href: '/admin/media', label: 'Photos & Gallery' },
  { key: 'content', href: '/admin/content', label: 'Copy & SEO' },
  { key: 'controll-pages', href: '/admin/controll-pages', label: 'Control Pages' },
  { key: 'locations', href: '/admin/locations', label: 'Branches & Contact' },
  { key: 'settings', href: '/admin/settings', label: 'API & SMTP Settings' },
]

export function AdminLoginScreen({ error }: { error?: string }) {
  return (
    <main className="admin-shell">
      <section className="login-card">
        <a className="brand" href="/"><span className="brand-mark">R</span><span>RENEENIUVELLESPA<small>SPA · OWNER STUDIO</small></span></a>
        <p className="eyebrow">A LITTLE BACKSTAGE MAGIC</p>
        <h1>Welcome back,<br /><em>Bestie.</em></h1>
        <p>Sign in to keep your spa feeling like you.</p>
        {error && <p className="form-error" role="alert">That email and password combination didn&apos;t match.</p>}
        <form action={login} className="admin-form">
          <label>Email address<input name="email" type="email" required autoComplete="username" /></label>
          <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
          <button className="button button-dark" type="submit">Sign in <span aria-hidden="true">→</span></button>
        </form>
        <a className="back-link" href="/">← Back to the spa</a>
      </section>
    </main>
  )
}

export function AdminShell({
  active,
  title,
  eyebrow,
  subtitle,
  newBookingsCount = 0,
  children,
}: {
  active: AdminPageKey
  title: string
  eyebrow: string
  subtitle: string
  newBookingsCount?: number
  children: React.ReactNode
}) {
  const unreadNotifs = db.select({ id: adminNotifications.id }).from(adminNotifications).where(eq(adminNotifications.isRead, false)).all().length

  return (
    <main className="admin-shell admin-dashboard">
      <header className="admin-top">
        <a className="brand" href="/admin"><span className="brand-mark">R</span><span>RENEENIUVELLESPA<small>SPA · OWNER STUDIO</small></span></a>
        <div>
          <AdminNotificationBell initialUnread={unreadNotifs} />
          <a className="text-link" href="/" target="_blank">View live site ↗</a>
          <form action={logout}><button className="button button-outline button-small" type="submit">Sign out</button></form>
        </div>
      </header>

      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="Owner studio navigation">
          <nav className="admin-side-nav">
            {navItems.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className={`admin-nav-link ${active === item.key ? 'admin-nav-active' : ''}`}
              >
                <span>{item.label}</span>
                {item.key === 'bookings' && newBookingsCount > 0 && (
                  <span className="admin-nav-badge">{newBookingsCount}</span>
                )}
                {item.key === 'notifications' && unreadNotifs > 0 && (
                  <span className="admin-nav-badge">{unreadNotifs}</span>
                )}
              </a>
            ))}
          </nav>
          <div className="admin-sidebar-note">
            <strong>Real-time SQLite</strong>
            <p>Every edit saves straight to your local database and updates the live site immediately.</p>
          </div>
        </aside>

        <div className="admin-main">
          <div className="admin-page-head">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          {children}
        </div>
      </div>

      <footer className="admin-footer">RENEENIUVELLESPA <span>·</span> COPYRIGHT BY <a href="https://zynqor.org/" target="_blank" rel="noreferrer">ZYNQOR</a></footer>
    </main>
  )
}
