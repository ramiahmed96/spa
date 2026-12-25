import type { Metadata } from 'next'
import Link from 'next/link'
import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { contactProfiles, settings } from '@/lib/schema'
import { formatSlotLabel, getBranchTimezone, getTodayInTimezone } from '@/lib/availability'
import { getClientSession } from '@/lib/client-auth'
import { laravelApi, type LaravelBookingLookup, type LaravelOrder } from '@/lib/laravel-api'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Track Order or Booking | Renee Niuvell Spa',
  description: 'Track your skincare order or spa appointment booking status in real time at Renee Niuvell Spa.',
}

const ORDER_STEPS = [
  { key: 'pending', label: 'Order Received', labelAr: 'تم استلام الطلب', desc: 'We have received your order.', descAr: 'تم استلام طلبك بنجاح.' },
  { key: 'confirmed', label: 'Confirmed', labelAr: 'تم التأكيد', desc: 'Your items are being prepared.', descAr: 'جاري تجهيز منتجاتك.' },
  { key: 'shipped', label: 'Shipped', labelAr: 'تم الشحن', desc: 'Your order is on the way.', descAr: 'الطلب في طريقه إليك.' },
  { key: 'completed', label: 'Delivered', labelAr: 'تم التوصيل', desc: 'Completed & delivered.', descAr: 'تم التسليم بنجاح.' },
] as const

function orderStepIndex(status: string) {
  if (status === 'completed') return 4
  if (status === 'shipped') return 3
  if (status === 'confirmed') return 2
  if (status === 'cancelled') return 0
  return 1
}

function bookingStepIndex(status: string) {
  if (status === 'confirmed') return 3
  if (status === 'contacted') return 2
  if (status === 'closed') return 0
  return 1
}

function settingMap() {
  const rows = db.select().from(settings).all()
  return Object.fromEntries(rows.map((row) => [row.key, row.value]))
}

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; type?: string; order?: string; contact?: string; lookup?: string }>
}) {
  const sp = await searchParams
  const isArabic = sp.lang === 'ar'
  const trackType = sp.type === 'booking' ? 'booking' : 'order'
  const orderParam = (sp.order || '').trim().toUpperCase()
  const contactParam = (sp.contact || '').trim()
  const bookingLookupParam = (sp.lookup || '').trim()

  const client = await getClientSession().catch(() => null)
  const localValues = settingMap()
  const remoteSite = await laravelApi.getFrontSite()
  const values = { ...localValues, ...(remoteSite?.settings ?? {}) }
  const get = (key: string, fallback: string) => values[key] || fallback

  const localProfiles = db.select().from(contactProfiles).orderBy(asc(contactProfiles.id)).all()
  const profiles = remoteSite?.contact_profiles?.length
    ? remoteSite.contact_profiles.map((p) => ({
        id: p.id,
        label: p.label,
        phone: p.phone,
        whatsapp: p.whatsapp,
        email: p.email,
        address: p.address,
        noticeText: p.notice_text,
        isActive: Boolean(p.is_active),
      }))
    : localProfiles
  const activeContacts = profiles.filter((p) => p.isActive)
  const visibleContacts = activeContacts.length ? activeContacts : profiles.slice(0, 2)
  const contact = visibleContacts[0] ?? profiles[0]
  const siteName = get('site_name', 'Renee Niuvell Spa')
  const instagramUrl = get('instagram_url', 'https://www.instagram.com/reneeniuvellespa/')
  const facebookUrl = values.facebook_url !== undefined ? values.facebook_url : 'https://www.facebook.com/'
  const tiktokUrl = values.tiktok_url !== undefined ? values.tiktok_url : 'https://www.tiktok.com/'
  const whatsappEgypt = get('pricing_whatsapp_1', '+20 104 145 0849')
  const waEgyptHref = `https://wa.me/${whatsappEgypt.replace(/[^\d]/g, '')}`
  const homePrefix = isArabic ? '/?lang=ar' : '/'
  const bookingHref = isArabic ? '/booking?lang=ar' : '/booking'

  let order: LaravelOrder | null = null
  let orderLookupAttempted = false

  if (trackType === 'order') {
    if (orderParam && contactParam) {
      orderLookupAttempted = true
      order = await laravelApi.trackOrder(orderParam, contactParam)
    } else if (orderParam && client) {
      const myOrders = (await laravelApi.getClientOrders(client.id, client.email)) ?? []
      order = myOrders.find((o) => o.order_number.toUpperCase() === orderParam) ?? null
      if (!order) {
        order = await laravelApi.trackOrder(orderParam, client.phone || client.email)
      }
      orderLookupAttempted = true
    }
  }

  let bookingResults: LaravelBookingLookup[] = []
  let bookingLookupAttempted = false
  const todayStr = getTodayInTimezone(getBranchTimezone('Cairo, Egypt'))
  if (trackType === 'booking' && bookingLookupParam.length >= 3) {
    bookingLookupAttempted = true
    const raw = (await laravelApi.lookupBookings(bookingLookupParam)) ?? []
    const upcoming = raw.filter((b) => b.status !== 'closed' && b.requested_date >= todayStr)
    const pastOrClosed = raw.filter((b) => b.status === 'closed' || b.requested_date < todayStr)
    bookingResults = [...upcoming, ...pastOrClosed]
  }

  const fmt = (amount: number, currency: string) =>
    currency === 'USD' ? `$${Number(amount).toLocaleString()}` : `${Number(amount).toLocaleString()} EGP`

  const step = order ? orderStepIndex(order.status) : 0

  return (
    <main lang={isArabic ? 'ar' : 'en'} dir={isArabic ? 'rtl' : 'ltr'} style={{ minHeight: '100vh', background: 'var(--cream)' }}>
      <div className="announcement">
        <span>{isArabic ? 'امنحي نفسك لحظة من الراحة.' : get('announcement', 'A little more you-time looks good on you.')}</span>
        <div className="announcement-phones">
          {visibleContacts.map((c) => (
            <a key={c.id} href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}>{c.label} · {c.phone}</a>
          ))}
        </div>
      </div>

      <header className="site-header">
        <Link className="brand" href={homePrefix} aria-label={`${siteName} home`}>
          <span className="brand-mark">R</span>
          <span>
            {siteName.toUpperCase()}
            <small>SPA · CAIRO · PHILADELPHIA</small>
          </span>
        </Link>
        <nav aria-label={isArabic ? 'التنقل الرئيسي' : 'Main navigation'}>
          <Link href={`${homePrefix}#philosophy`}>{isArabic ? 'قصتنا' : 'Our story'}</Link>
          <Link href={`${homePrefix}#services`}>{isArabic ? 'الخدمات' : 'Services'}</Link>
          <Link href={`${homePrefix}#pricing`}>{isArabic ? 'الأسعار' : 'Pricing'}</Link>
          <Link href={`${homePrefix}#products`}>{isArabic ? 'المنتجات' : 'Products'}</Link>
          <Link href={`${homePrefix}#gallery`}>{isArabic ? 'أجواؤنا' : 'The spa'}</Link>
          <Link href={`${homePrefix}#locations`}>{isArabic ? 'مواقعنا' : 'Locations'}</Link>
          <Link href={bookingHref}>{isArabic ? 'احجزي' : 'Book'}</Link>
        </nav>
        <div className="header-actions">
          <Link className="language-switch" href={`/track-order?type=${trackType}&lang=${isArabic ? 'en' : 'ar'}`}>
            {isArabic ? 'English' : 'العربية'}
          </Link>
          <Link className="language-switch" href="/account">
            {client ? (isArabic ? 'حسابي' : 'My account') : isArabic ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
          <Link className="button button-dark header-book" href={bookingHref}>
            {isArabic ? 'احجزي موعدك' : 'Book a visit'} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <div className="mobile-quick-nav" aria-label={isArabic ? 'روابط سريعة' : 'Quick links'}>
        <Link href={`${homePrefix}#services`}>{isArabic ? 'الخدمات' : 'Services'}</Link>
        <Link href={`${homePrefix}#products`}>{isArabic ? 'المنتجات' : 'Products'}</Link>
        <Link href={`${homePrefix}#pricing`}>{isArabic ? 'الأسعار' : 'Pricing'}</Link>
        <Link href={bookingHref}>{isArabic ? 'احجزي الآن' : 'Book'}</Link>
        <Link href="/track-order">{isArabic ? 'تتبع' : 'Track'}</Link>
        <Link href="/account">{client ? (isArabic ? 'حسابي' : 'My Account') : isArabic ? 'دخول' : 'Sign In'}</Link>
      </div>

      <section className="section-wrap" style={{ paddingTop: 52, paddingBottom: 80 }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <p className="eyebrow">{isArabic ? 'متابعة فورية' : 'REAL-TIME STATUS TRACKER'}</p>
          <h1 style={{ fontFamily: 'var(--font-cormorant), Georgia, serif', fontSize: 'clamp(38px, 4.5vw, 56px)', fontWeight: 500, lineHeight: 1.05, marginBottom: 12 }}>
            {trackType === 'booking'
              ? (isArabic ? <>تتبعي <em>حجزكِ.</em></> : <>Track your <em>booking.</em></>)
              : (isArabic ? <>تتبعي <em>طلبكِ.</em></> : <>Track your <em>order.</em></>)}
          </h1>
          <p style={{ color: 'var(--muted)', marginBottom: 22 }}>
            {trackType === 'booking'
              ? (isArabic ? 'أدخلي رقم الحجز (BK-...) أو البريد الإلكتروني أو رقم الهاتف لعرض حالة موعدكِ.' : 'Enter your booking number (BK-...), email, or phone number to see your appointment status.')
              : (isArabic ? 'أدخلي رقم الطلب (RN-...) ورقم الهاتف أو البريد المستخدم عند الشراء.' : 'Enter your unique order number (RN-...) and the phone number or email used at checkout.')}
          </p>

          {/* Mode Toggle: Track Order (default) vs Track Booking */}
          <div className="orders-tabs" role="tablist" aria-label="Tracker mode" style={{ marginBottom: 20 }}>
            <Link
              href={`/track-order?type=order${isArabic ? '&lang=ar' : ''}`}
              className={`orders-tab ${trackType === 'order' ? 'is-active' : ''}`}
            >
              {isArabic ? 'تتبع طلب منتج' : 'Track Product Order'}
            </Link>
            <Link
              href={`/track-order?type=booking${isArabic ? '&lang=ar' : ''}`}
              className={`orders-tab ${trackType === 'booking' ? 'is-active' : ''}`}
            >
              {isArabic ? 'تتبع حجز موعد' : 'Track Spa Booking'}
            </Link>
          </div>

          {trackType === 'order' ? (
            <>
              <section className="admin-panel" style={{ marginBottom: 24 }}>
                <form method="GET" action="/track-order" className="admin-form">
                  <input type="hidden" name="type" value="order" />
                  {isArabic && <input type="hidden" name="lang" value="ar" />}
                  <div className="admin-inline-fields">
                    <label>
                      {isArabic ? 'رقم الطلب *' : 'Order Number *'}
                      <input
                        name="order"
                        required
                        defaultValue={orderParam}
                        placeholder="RN-A1B2C3D4"
                        style={{ textTransform: 'uppercase' }}
                      />
                    </label>
                    <label>
                      {isArabic ? 'الهاتف أو البريد' : `Phone or Email ${client ? '(optional if signed in)' : '*'}`}
                      <input
                        name="contact"
                        required={!client}
                        defaultValue={contactParam || client?.phone || ''}
                        placeholder="+20 10... or you@example.com"
                      />
                    </label>
                  </div>
                  <button className="button button-dark" type="submit">
                    {isArabic ? 'تتبع الطلب →' : 'Track Order →'}
                  </button>
                </form>
              </section>

              {orderLookupAttempted && !order && (
                <p className="form-error admin-banner" role="alert">
                  {isArabic
                    ? 'لم يتم العثور على طلب مطابق لرقم الطلب والهاتف/البريد.'
                    : 'No order matched that Order Number and Phone/Email. Please double-check your order code and try again.'}
                </p>
              )}

              {order && (
                <section className="admin-panel">
                  <div className="panel-title">
                    <div>
                      <p className="eyebrow">ORDER {order.order_number}</p>
                      <h2>
                        {order.customer_name} · {fmt(order.total_amount, order.currency)}
                      </h2>
                    </div>
                    <span className="status-pill">{order.status.toUpperCase()}</span>
                  </div>

                  {order.status === 'cancelled' ? (
                    <div className="cart-alert cart-alert-error" style={{ marginBottom: 18 }}>
                      <strong>{isArabic ? 'تم إلغاء الطلب' : 'Order Cancelled'}</strong>
                      <p>{isArabic ? 'تم إلغاء هذا الطلب. تواصلي معنا لأي استفسار.' : 'This order has been cancelled. Contact the spa if you have any questions.'}</p>
                    </div>
                  ) : (
                    <div className="order-timeline" aria-label="Order progress">
                      {ORDER_STEPS.map((s, idx) => {
                        const stepNum = idx + 1
                        const done = step >= stepNum
                        return (
                          <div key={s.key} className={`order-step ${done ? 'is-done' : ''}`}>
                            <span className="order-step-dot">{done ? '✓' : stepNum}</span>
                            <div>
                              <strong>{isArabic ? s.labelAr : s.label}</strong>
                              <small>{isArabic ? s.descAr : s.desc}</small>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <div className="admin-grid" style={{ marginTop: 20 }}>
                    <div className="crud-card">
                      <strong>{isArabic ? 'تفاصيل التوصيل' : 'Delivery Details'}</strong>
                      <p style={{ margin: '6px 0 0', fontSize: 13.5 }}>
                        {order.city ? `${order.city} — ` : ''}
                        {order.shipping_address}
                      </p>
                      <p style={{ margin: '4px 0 0', fontSize: 13 }}>Phone: {order.customer_phone}</p>
                      {order.created_at && <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.7 }}>Placed: {order.created_at}</p>}
                    </div>

                    <div className="crud-card">
                      <strong>{isArabic ? 'المنتجات' : 'Items'} ({order.items?.length ?? 0})</strong>
                      <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13.5 }}>
                        {(order.items ?? []).map((item) => (
                          <li key={item.id}>
                            {item.product_name} × {item.quantity} — <strong>{fmt(item.subtotal, order.currency)}</strong>
                          </li>
                        ))}
                      </ul>
                      <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 12.5, display: 'grid', gap: 3 }}>
                        {typeof order.shipping_amount === 'number' && (
                          <div>Shipping: {order.shipping_amount > 0 ? fmt(order.shipping_amount, order.currency) : 'Free'}</div>
                        )}
                        {typeof order.tax_amount === 'number' && order.tax_amount > 0 && (
                          <div>Tax: {fmt(order.tax_amount, order.currency)}</div>
                        )}
                        <strong>Total: {fmt(order.total_amount, order.currency)}</strong>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </>
          ) : (
            <>
              <section className="admin-panel" style={{ marginBottom: 24 }}>
                <form method="GET" action="/track-order" className="admin-form">
                  <input type="hidden" name="type" value="booking" />
                  {isArabic && <input type="hidden" name="lang" value="ar" />}
                  <div className="admin-inline-fields">
                    <label>
                      {isArabic ? 'رقم الحجز أو البريد أو الهاتف *' : 'Booking Number, Email, or Phone *'}
                      <input
                        name="lookup"
                        required
                        minLength={3}
                        defaultValue={bookingLookupParam || client?.email || ''}
                        placeholder="BK-XXXXXXXX, email@example.com, or +20..."
                      />
                    </label>
                  </div>
                  <button className="button button-dark" type="submit">
                    {isArabic ? 'تتبع الحجز →' : 'Track Booking →'}
                  </button>
                </form>
              </section>

              {bookingLookupAttempted && bookingResults.length === 0 && (
                <p className="form-error admin-banner" role="alert">
                  {isArabic
                    ? 'لم يتم العثور على حجز مطابق.'
                    : 'No matching booking found. Please verify your booking number, email, or phone.'}
                </p>
              )}

              {bookingResults.length > 0 && (
                <section className="admin-panel">
                  <div className="panel-title">
                    <div>
                      <p className="eyebrow">{isArabic ? 'نتائج البحث' : 'BOOKING RESULTS'}</p>
                      <h2>{bookingResults.length} booking(s) found</h2>
                    </div>
                  </div>
                  <div className="crud-list">
                    {bookingResults.map((b) => {
                      const bStep = bookingStepIndex(b.status)
                      const isPast = b.requested_date < todayStr
                      return (
                        <div className="crud-card" key={b.id} style={isPast || b.status === 'closed' ? { opacity: 0.74 } : undefined}>
                          <div className="crud-card-head">
                            <div>
                              <strong>
                                {b.booking_number} · {b.service}
                              </strong>
                              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                                {b.name} · {b.location} · {b.requested_date}
                                {b.requested_time ? ` at ${formatSlotLabel(b.requested_time, isArabic)}` : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              {isPast && <span className="count-pill">{isArabic ? 'سابق' : 'PAST'}</span>}
                              <span className="status-pill">{b.status.toUpperCase()}</span>
                            </div>
                          </div>

                          {b.status !== 'closed' && (
                            <div className="tracker-steps" style={{ margin: '8px 0 10px' }}>
                              <span className={bStep >= 1 ? 'tracker-step-done' : ''}>{isArabic ? '١. تم الاستلام' : '1. Requested'}</span>
                              <span className={bStep >= 2 ? 'tracker-step-done' : ''}>{isArabic ? '٢. تم التواصل' : '2. Contacted'}</span>
                              <span className={bStep >= 3 ? 'tracker-step-done' : ''}>{isArabic ? '٣. مؤكد' : '3. Confirmed'}</span>
                            </div>
                          )}

                          {b.treatments && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                              {b.treatments.split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
                                <span key={t} className="count-pill">{t}</span>
                              ))}
                            </div>
                          )}

                          {b.message && (
                            <p style={{ margin: 0, fontSize: 13, whiteSpace: 'pre-line', color: 'var(--muted)' }}>
                              {b.message}
                            </p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </section>

      <footer id="contact" className="footer">
        <div className="footer-main">
          <div>
            <Link className="brand footer-brand" href={homePrefix}>
              <span className="brand-mark">R</span>
              <span>{siteName.toUpperCase()}<small>SPA · CAIRO · PHILADELPHIA</small></span>
            </Link>
            <p className="footer-tagline">{isArabic ? 'القليل من العناية يصنع فرقاً كبيراً.' : get('footer_tagline', 'A little care goes a long way.')}</p>
            <div className="footer-social-links" aria-label="Social media">
              <a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg></a>
              {facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a>}
              {tiktokUrl && <a href={tiktokUrl} target="_blank" rel="noreferrer" aria-label="TikTok"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg></a>}
              <a href={waEgyptHref} target="_blank" rel="noreferrer" aria-label="WhatsApp"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></a>
            </div>
          </div>
          <div className="footer-detail">
            <p className="eyebrow">{isArabic ? 'تواصلي معنا' : 'COME SAY HI'}</p>
            {visibleContacts.map((c) => <a key={`phone-${c.id}`} href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}>{c.label}: {c.phone}</a>)}
            <a href={`mailto:${contact?.email ?? 'Aestheticalillc@gmail.com'}`}>{contact?.email ?? 'Aestheticalillc@gmail.com'}</a>
          </div>
          <div className="footer-detail">
            <p className="eyebrow">{isArabic ? 'اعثري علينا' : 'FIND YOUR WAY'}</p>
            {visibleContacts.map((c) => <a key={`addr-${c.id}`} href={`https://maps.google.com/?q=${encodeURIComponent(c.address)}`} target="_blank" rel="noreferrer">{c.label}: {c.address} <span aria-hidden="true">↗</span></a>)}
            <p>{contact?.noticeText ?? 'Please give 48hr turn around'}</p>
          </div>
          <div className="footer-detail">
            <p className="eyebrow">{isArabic ? 'حددي موعدكِ' : 'MAKE IT A DATE'}</p>
            <Link href={bookingHref}>{isArabic ? 'احجزي موعداً →' : 'Request an appointment →'}</Link>
            <Link href="/track-order">{isArabic ? 'تتبعي طلبكِ →' : 'Track an order →'}</Link>
            <a href={instagramUrl} target="_blank" rel="noreferrer">Instagram ↗</a>
            {facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer">Facebook ↗</a>}
            {tiktokUrl && <a href={tiktokUrl} target="_blank" rel="noreferrer">TikTok ↗</a>}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {siteName}. {isArabic ? 'تم التطوير وحقوق النشر بواسطة ' : 'Developed & Copyright by '}<a href="https://zynqor.org/" target="_blank" rel="noreferrer">Zynqor Tech Company</a>.</span>
          <a href="/admin">{isArabic ? 'دخول المالكة' : 'Owner login'}</a>
          <span>{isArabic ? 'القاهرة · فيلادلفيا' : 'Cairo, Egypt · Philadelphia, PA'}</span>
        </div>
      </footer>
      <a className="floating-whatsapp" href={waEgyptHref} target="_blank" rel="noreferrer" aria-label={isArabic ? 'تواصلي معنا عبر واتساب' : 'Chat on WhatsApp'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <span>{isArabic ? 'واتساب' : 'WhatsApp'}</span>
      </a>
    </main>
  )
}
