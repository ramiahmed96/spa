import type { Metadata } from 'next'
import Link from 'next/link'
import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { branches, contactProfiles, menuPrices, services, settings } from '@/lib/schema'
import { getClientSession } from '@/lib/client-auth'
import { laravelApi } from '@/lib/laravel-api'
import { GiftCardForm } from '@/components/gift-card-form'
import { GiftCardCopyBadge, PrintableGiftCard } from '@/components/printable-gift-card'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Gift Cards | Renee Niuvell Spa',
  description: 'Give someone you love a moment to exhale with a Renee Niuvell Spa digital or studio gift card in Cairo or Philadelphia.',
}

function settingMap() {
  const rows = db.select().from(settings).all()
  return Object.fromEntries(rows.map((row) => [row.key, row.value]))
}

export default async function GiftCardsPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; sent?: string; code?: string; error?: string; lookup?: string }>
}) {
  const sp = await searchParams
  const isArabic = sp.lang === 'ar'
  const client = await getClientSession().catch(() => null)
  const localValues = settingMap()
  const remoteSite = await laravelApi.getFrontSite()
  const values = { ...localValues, ...(remoteSite?.settings ?? {}) }
  const get = (key: string, fallback: string) => values[key] || fallback

  const branchNames = remoteSite?.branches?.length
    ? remoteSite.branches.map((b) => b.name)
    : db.select().from(branches).orderBy(asc(branches.sortOrder)).all().map((b) => b.name)

  const serviceTitles = remoteSite?.services?.length
    ? remoteSite.services.map((s) => s.title)
    : db.select().from(services).where(eq(services.active, true)).orderBy(asc(services.sortOrder)).all().map((s) => s.title)

  const priceList = remoteSite?.prices?.length
    ? remoteSite.prices.map((p) => ({
        id: p.id,
        groupKey: p.group_key,
        name: p.name,
        nameArabic: p.name_arabic,
        duration: p.duration,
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

  const lookupQuery = (sp.lookup || '').trim()
  const lookupCards = lookupQuery.length >= 3 ? ((await laravelApi.lookupGiftCards(lookupQuery)) ?? []) : []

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
          <Link href="/gift-cards">{isArabic ? 'بطاقات الهدايا' : 'Gift Cards'}</Link>
          <Link href={bookingHref}>{isArabic ? 'احجزي' : 'Book'}</Link>
        </nav>
        <div className="header-actions">
          <Link className="language-switch" href={isArabic ? '/gift-cards?lang=en' : '/gift-cards?lang=ar'}>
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
        <Link href="/gift-cards">{isArabic ? 'بطاقات الهدايا' : 'Gift Cards'}</Link>
        <Link href={bookingHref}>{isArabic ? 'احجزي' : 'Book'}</Link>
        <Link href="/track-order">{isArabic ? 'تتبع' : 'Track'}</Link>
      </div>

      <section className="section-wrap" style={{ paddingTop: 52, paddingBottom: 88 }}>
        <p className="eyebrow">{isArabic ? 'أهدي لحظة هدوء' : 'GIVE A LITTLE GLOW'}</p>
        <h1 style={{ fontFamily: 'var(--font-cormorant), Georgia, serif', fontSize: 'clamp(40px, 4.8vw, 60px)', fontWeight: 500, lineHeight: 1.05, marginBottom: 12 }}>
          {isArabic ? <>بطاقات الهدايا<br /><em>من Renee Niuvell.</em></> : <>Spa Gift <em>Cards.</em></>}
        </h1>
        <p style={{ color: 'var(--muted)', maxWidth: 600, marginBottom: 28 }}>
          {isArabic
            ? 'أهدي من تحبين جلسة مساج، عناية بالبشرة، أو منتجات السبا في القاهرة أو فيلادلفيا.'
            : 'Give someone you love a moment to exhale — redeemable for treatments, mobile massage, or botanical skincare in Cairo & Philadelphia.'}
        </p>

        {sp.sent === '1' && (
          <div className="price-saved-message admin-banner" role="status" style={{ marginBottom: 24 }}>
            <strong>
              {isArabic
                ? `تم استلام طلب بطاقة الهدية (${sp.code || ''})!`
                : `Gift Card Request Received (${sp.code || ''})!`}
            </strong>
            <p style={{ margin: '4px 0 0' }}>
              {isArabic
                ? 'أرسلنا نسخة لبريدك الإلكتروني وسيتواصل معك فريقنا قريباً لتأكيد التسليم.'
                : 'We sent a confirmation to your email. Copy your gift card number below to check status or print once confirmed:'}
            </p>
            {sp.code && <GiftCardCopyBadge code={sp.code} isArabic={isArabic} />}
          </div>
        )}

        {sp.error === 'invalid' && (
          <p className="form-error admin-banner" role="alert" style={{ marginBottom: 24 }}>
            {isArabic ? 'يرجى التحقق من جميع الحقول المطلوبة.' : 'Please fill in all required gift card details.'}
          </p>
        )}

        <GiftCardForm
          isArabic={isArabic}
          branches={branchNames}
          services={serviceTitles}
          menuPrices={priceList}
          defaultClient={client ? { name: client.name, email: client.email, phone: client.phone } : null}
        />

        <div id="lookup-gift-card" className="admin-panel" style={{ marginTop: 36 }}>
          <div className="panel-title">
            <div>
              <p className="eyebrow">{isArabic ? 'البحث والطباعة' : 'GIFT CARD LOOKUP'}</p>
              <h2>{isArabic ? 'ابحثي عن بطاقة الهدية أو اطبعيها' : 'Check & Print Your Gift Card'}</h2>
            </div>
          </div>
          <p>
            {isArabic
              ? 'أدخلي رقم بطاقة الهدية (GC-...) أو البريد الإلكتروني أو الهاتف لعرض البطاقة وطباعتها عند تأكيدها.'
              : 'Enter your gift card number (GC-...), email, or phone number to view status and print your voucher once confirmed.'}
          </p>

          <form method="GET" action="/gift-cards#lookup-gift-card" className="admin-form" style={{ marginBottom: 18 }}>
            {isArabic && <input type="hidden" name="lang" value="ar" />}
            <div className="admin-inline-fields">
              <label>
                {isArabic ? 'رقم البطاقة أو البريد أو الهاتف' : 'Gift card code, email, or phone'}
                <input
                  name="lookup"
                  required
                  minLength={3}
                  defaultValue={lookupQuery}
                  placeholder="GC-XXXXXXXX, email@example.com, or +20..."
                />
              </label>
            </div>
            <button className="button button-dark" type="submit">
              {isArabic ? 'بحث عن البطاقة →' : 'Find Gift Card →'}
            </button>
          </form>

          {lookupQuery && lookupCards.length === 0 && (
            <p className="form-error">
              {isArabic
                ? 'لم يتم العثور على بطاقة هدية مطابقة.'
                : 'No matching gift card found. Please check your code, email, or phone number.'}
            </p>
          )}

          {lookupCards.length > 0 && (
            <div className="crud-list">
              {lookupCards.map((card) => (
                <PrintableGiftCard key={card.id} card={card} isArabic={isArabic} />
              ))}
            </div>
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
