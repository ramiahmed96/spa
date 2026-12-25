import type { Metadata } from 'next'
import Link from 'next/link'
import { and, asc, eq, gte, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { blockedSlots, bookingRequests, branches, contactProfiles, menuPrices, services, settings } from '@/lib/schema'
import { formatSlotLabel, getBranchScheduleFromRow, getBranchTimezone, getTodayInTimezone, type BranchSchedule } from '@/lib/availability'
import { getClientSession } from '@/lib/client-auth'
import { laravelApi } from '@/lib/laravel-api'
import { BookingCalendar } from '@/components/booking-calendar'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Book an Appointment | Renee Niuvell Spa',
  description: 'Choose your branch, service, treatments, date, and time to book your visit at Renee Niuvell Spa in Cairo or Philadelphia.',
}

function settingMap() {
  const rows = db.select().from(settings).all()
  return Object.fromEntries(rows.map((row) => [row.key, row.value]))
}

function bookingStepIndex(status: string) {
  if (status === 'confirmed') return 3
  if (status === 'contacted') return 2
  if (status === 'closed') return 0
  return 1
}

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; booking?: string; code?: string; service?: string; location?: string; lookup?: string }>
}) {
  const params = await searchParams
  const isArabic = params.lang === 'ar'
  const client = await getClientSession()
  const localValues = settingMap()
  const remoteSite = await laravelApi.getFrontSite()
  const values = { ...localValues, ...(remoteSite?.settings ?? {}) }
  const get = (key: string, fallback: string) => values[key] || fallback

  const localBranchRows = db.select().from(branches).orderBy(asc(branches.sortOrder), asc(branches.id)).all()
  const remoteBranches = remoteSite?.branches?.length
    ? remoteSite.branches.map((b) => ({
        name: b.name,
        city: b.city,
        cityArabic: b.city_arabic || b.city,
        region: b.region,
        regionArabic: b.region_arabic || b.region,
        isOpen: Boolean(b.is_open),
        availDays: b.avail_days || '0,1,2,3,4,5,6',
        availStart: b.avail_start || '10:00',
        availEnd: b.avail_end || '18:00',
      }))
    : null
  const branchRows = remoteBranches ?? localBranchRows
  const openLocations = branchRows
    .filter((b) => b.isOpen)
    .map((branch) => ({
      value: branch.name,
      city: branch.city,
      cityArabic: branch.cityArabic || branch.city,
      region: branch.region,
      regionArabic: branch.regionArabic || branch.region,
      availDays: branch.availDays,
      availStart: branch.availStart,
      availEnd: branch.availEnd,
    }))

  const serviceList = remoteSite?.services?.length
    ? remoteSite.services.map((s) => ({ id: s.id, title: s.title }))
    : db
        .select({ id: services.id, title: services.title })
        .from(services)
        .where(eq(services.active, true))
        .orderBy(asc(services.sortOrder))
        .all()

  const priceList = remoteSite?.prices?.length
    ? remoteSite.prices.map((p) => ({
        id: p.id,
        groupKey: p.group_key,
        name: p.name,
        nameArabic: p.name_arabic,
        duration: p.duration,
        durationArabic: p.duration_arabic,
        price: p.price,
        priceUsd: p.price_usd,
      }))
    : db.select().from(menuPrices).orderBy(asc(menuPrices.groupKey), asc(menuPrices.sortOrder)).all()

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
  const phone = contact?.phone ?? '215.526.1800'
  const instagramUrl = get('instagram_url', 'https://www.instagram.com/reneeniuvellespa/')
  const facebookUrl = values.facebook_url !== undefined ? values.facebook_url : 'https://www.facebook.com/'
  const tiktokUrl = values.tiktok_url !== undefined ? values.tiktok_url : 'https://www.tiktok.com/'
  const whatsappEgypt = get('pricing_whatsapp_1', '+20 104 145 0849')
  const waEgyptHref = `https://wa.me/${whatsappEgypt.replace(/[^\d]/g, '')}`
  const homePrefix = isArabic ? '/?lang=ar' : '/'

  const selectedService = serviceList.find((s) => s.title === params.service)?.title ?? ''
  const selectedLocation = openLocations.find((l) => l.value === params.location)?.value ?? openLocations[0]?.value ?? ''
  const todayStr = getTodayInTimezone(getBranchTimezone(selectedLocation || 'Cairo, Egypt'))
  const queryFloorStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  const slotMinutes = Number(get('avail_slot_minutes', '60'))
  const schedules: Record<string, BranchSchedule> = Object.fromEntries(
    openLocations.map((loc) => [loc.value, getBranchScheduleFromRow(loc, slotMinutes)])
  )

  const bookedSlotRows = remoteSite?.booked_slots
    ? remoteSite.booked_slots.map((b) => ({
        location: b.location,
        requestedDate: b.requested_date,
        requestedTime: b.requested_time,
      }))
    : db
        .select({
          location: bookingRequests.location,
          requestedDate: bookingRequests.requestedDate,
          requestedTime: bookingRequests.requestedTime,
        })
        .from(bookingRequests)
        .where(and(gte(bookingRequests.requestedDate, queryFloorStr), ne(bookingRequests.status, 'closed')))
        .all()

  const blockedSlotRows = remoteSite?.blocked_slots
    ? remoteSite.blocked_slots.map((s) => ({
        id: s.id,
        location: s.location,
        date: s.date,
        timeSlot: s.time_slot,
        reason: s.reason,
      }))
    : db.select().from(blockedSlots).where(gte(blockedSlots.date, queryFloorStr)).all()

  const lookupQuery = (params.lookup || '').trim()
  const rawLookupResults = lookupQuery.length >= 3 ? ((await laravelApi.lookupBookings(lookupQuery)) ?? []) : []
  // Put newest/upcoming active bookings first, and past/closed ones after
  const upcomingBookings = rawLookupResults.filter((b) => b.status !== 'closed' && b.requested_date >= todayStr)
  const pastOrClosedBookings = rawLookupResults.filter((b) => b.status === 'closed' || b.requested_date < todayStr)
  const lookupResults = [...upcomingBookings, ...pastOrClosedBookings]

  const siteName = get('site_name', 'Renee Niuvell Spa')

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
          <Link href={isArabic ? '/booking?lang=ar' : '/booking'}>{isArabic ? 'احجزي' : 'Book'}</Link>
        </nav>
        <div className="header-actions">
          <Link className="language-switch" href={isArabic ? '/booking?lang=en' : '/booking?lang=ar'}>
            {isArabic ? 'English' : 'العربية'}
          </Link>
          <Link className="language-switch" href="/account">
            {client ? (isArabic ? 'حسابي' : 'My account') : isArabic ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
          <Link className="button button-dark header-book" href={homePrefix}>
            {isArabic ? 'الرئيسية' : 'Home'} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>
      <div className="mobile-quick-nav" aria-label={isArabic ? 'روابط سريعة' : 'Quick links'}>
        <Link href={`${homePrefix}#services`}>{isArabic ? 'الخدمات' : 'Services'}</Link>
        <Link href={`${homePrefix}#products`}>{isArabic ? 'المنتجات' : 'Products'}</Link>
        <Link href={`${homePrefix}#pricing`}>{isArabic ? 'الأسعار' : 'Pricing'}</Link>
        <Link href={`${homePrefix}#gallery`}>{isArabic ? 'المعرض' : 'Gallery'}</Link>
        <Link href={`${homePrefix}#locations`}>{isArabic ? 'الفروع' : 'Branches'}</Link>
        <Link href="/track-order">{isArabic ? 'تتبع الطلب' : 'Track Order'}</Link>
        <Link href="/account">{client ? (isArabic ? 'حسابي' : 'My Account') : isArabic ? 'دخول' : 'Sign In'}</Link>
      </div>

      <section className="booking-steps section-wrap" aria-labelledby="booking-steps-title" style={{ paddingBottom: 32 }}>
        <div className="section-label">
          <span>{isArabic ? 'زيارتكِ بكل سهولة' : 'YOUR VISIT, MADE SIMPLE'}</span>
          <span>{isArabic ? 'كيف يعمل الحجز' : 'HOW BOOKING WORKS'}</span>
        </div>
        <h1 id="booking-steps-title" style={{ fontFamily: 'var(--font-cormorant), Georgia, serif', fontSize: 'clamp(38px, 4.4vw, 58px)', fontWeight: 500, lineHeight: 1.05, marginBottom: 24 }}>
          {isArabic ? (
            <>
              خطوات بسيطة،<br />
              <em>وقت لكِ.</em>
            </>
          ) : (
            <>
              A few details.<br />
              <em>Then it’s you-time.</em>
            </>
          )}
        </h1>
        <ol className="booking-steps-grid">
          <li>
            <span>01</span>
            <div>
              <h3>{isArabic ? 'اختاري المدينة' : 'Choose your city'}</h3>
              <p>{isArabic ? 'حددي القاهرة أو فيلادلفيا في طلبك.' : 'Select Cairo or Philadelphia in your request.'}</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>{isArabic ? 'أخبرينا بما تحتاجين' : 'Tell us what you need'}</h3>
              <p>{isArabic ? 'اختاري الخدمة والعلاجات والموعد المناسب لكِ.' : 'Choose a service, treatments, and a date that suits you.'}</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>{isArabic ? 'احفظي رقم الحجز' : 'Save your booking code'}</h3>
              <p>{isArabic ? 'ستحصلين على رقم حجز فريد لمتابعة تفاصيل زيارتك في أي وقت.' : 'Get a unique booking number to check your visit status anytime.'}</p>
            </div>
          </li>
        </ol>
      </section>

      <section className="booking-section section-wrap" id="booking" style={{ paddingTop: 24 }}>
        <div className="booking-intro">
          <p className="eyebrow">{isArabic ? 'ابدئي بلحظة لنفسك' : get('booking_kicker', 'LET’S FIND YOUR MOMENT')}</p>
          <h2 className="editable-copy-heading">
            {isArabic ? (
              <>
                لنخطط لزيارتكِ<br />
                <em>يا جميلة.</em>
              </>
            ) : (
              get('booking_heading', 'Let’s make room for you.')
            )}
          </h2>
          <p>
            {isArabic
              ? 'اختاري موقعكِ وخدمتكِ وأرسلي الطلب من هنا؛ سنتواصل معكِ لتأكيد الوقت المناسب.'
              : get('booking_intro', 'Choose your location, service, and treatments below, then send your request right here.')}
          </p>
          <a className="text-link" href="#check-booking">
            {isArabic ? 'لديكِ حجز مسبق؟ تحققي من التفاصيل ↓' : 'Already booked? Check your booking ↓'}
          </a>
          <br />
          <a className="text-link" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
            {isArabic ? `اتصلي بنا · ${phone}` : `Prefer to call? ${phone}`} <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="booking-form-wrap">
          <BookingCalendar
            isArabic={isArabic}
            openLocations={openLocations.map(({ value, city, cityArabic, region, regionArabic }) => ({
              value,
              city,
              cityArabic,
              region,
              regionArabic,
            }))}
            services={serviceList}
            menuPrices={priceList}
            schedules={schedules}
            bookedSlots={bookedSlotRows}
            blockedSlots={blockedSlotRows}
            defaultLocation={selectedLocation}
            defaultService={selectedService}
            defaultClient={client ? { name: client.name, email: client.email, phone: client.phone } : null}
            todayStr={todayStr}
            feedback={params.booking}
            bookingCode={params.code}
          />
        </div>
      </section>

      <section className="section-wrap" id="check-booking" style={{ paddingTop: 24, paddingBottom: 80 }}>
        <div className="admin-panel" style={{ maxWidth: 880, margin: '0 auto' }}>
          <div className="panel-title">
            <div>
              <p className="eyebrow">{isArabic ? 'متابعة الحجز' : 'BOOKING LOOKUP'}</p>
              <h2>{isArabic ? 'تحققي من تفاصيل حجزكِ' : 'Check your booking status'}</h2>
            </div>
          </div>
          <p>
            {isArabic
              ? 'أدخلي رقم الحجز (BK-...) أو البريد الإلكتروني أو رقم الهاتف لعرض تفاصيل موعدكِ.'
              : 'Enter your booking number (BK-...), email address, or phone number to view your booking details.'}
          </p>

          <form method="GET" action="/booking#check-booking" className="admin-form" style={{ marginBottom: 18 }}>
            {isArabic && <input type="hidden" name="lang" value="ar" />}
            <div className="admin-inline-fields">
              <label>
                {isArabic ? 'رقم الحجز أو البريد أو الهاتف' : 'Booking number, email, or phone'}
                <input
                  name="lookup"
                  required
                  minLength={3}
                  defaultValue={lookupQuery}
                  placeholder={isArabic ? 'BK-XXXXXXXX أو البريد أو الهاتف' : 'BK-XXXXXXXX, email@example.com, or +20...'}
                />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="button button-dark" type="submit">
                {isArabic ? 'بحث عن الحجز →' : 'Find my booking →'}
              </button>
              {lookupQuery && (
                <Link href={isArabic ? '/booking?lang=ar#check-booking' : '/booking#check-booking'} className="button button-outline">
                  {isArabic ? 'مسح البحث' : 'Clear'}
                </Link>
              )}
            </div>
          </form>

          {lookupQuery && lookupResults.length === 0 && (
            <p className="form-error">
              {isArabic
                ? 'لم يتم العثور على حجز مطابق. تأكدي من رقم الحجز أو البريد أو الهاتف.'
                : 'No matching booking found. Please verify your booking number, email, or phone.'}
            </p>
          )}

          {lookupResults.length > 0 && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>
                  {isArabic
                    ? `تم العثور على ${lookupResults.length} حجز (${upcomingBookings.length} قادم · ${pastOrClosedBookings.length} سابق)`
                    : `Found ${lookupResults.length} booking(s) (${upcomingBookings.length} upcoming · ${pastOrClosedBookings.length} past/closed)`}
                </strong>
              </div>
              <div className="crud-list">
                {lookupResults.map((b) => {
                  const step = bookingStepIndex(b.status)
                  const isPast = b.requested_date < todayStr
                  return (
                    <div className="crud-card" key={b.id} style={isPast || b.status === 'closed' ? { opacity: 0.72 } : undefined}>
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
                          <span className={step >= 1 ? 'tracker-step-done' : ''}>{isArabic ? '١. تم الاستلام' : '1. Requested'}</span>
                          <span className={step >= 2 ? 'tracker-step-done' : ''}>{isArabic ? '٢. تم التواصل' : '2. Contacted'}</span>
                          <span className={step >= 3 ? 'tracker-step-done' : ''}>{isArabic ? '٣. مؤكد' : '3. Confirmed'}</span>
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
            <Link href={isArabic ? '/booking?lang=ar' : '/booking'}>{isArabic ? 'احجزي موعداً →' : 'Request an appointment →'}</Link>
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
