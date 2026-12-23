import type { Metadata } from 'next'
import Image from 'next/image'
import { and, asc, eq, gte, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { blockedSlots, bookingRequests, branches, contactProfiles, galleryImages, menuPrices, offers, services, settings } from '@/lib/schema'
import { getBranchScheduleFromRow, type BranchSchedule } from '@/lib/availability'
import { getClientSession } from '@/lib/client-auth'
import { laravelApi } from '@/lib/laravel-api'
import { recordPageVisit } from '@/lib/visitor-tracker'
import { BookingCalendar } from '@/components/booking-calendar'
import { PricingSection } from '@/components/pricing-section'

export const dynamic = 'force-dynamic'

function settingMap() {
  const rows = db.select().from(settings).all()
  return Object.fromEntries(rows.map((row) => [row.key, row.value]))
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  const params = await searchParams
  const isArabic = params.lang === 'ar'
  await recordPageVisit(isArabic ? 'ar' : 'en')
  const client = await getClientSession()
  const values = settingMap()
  const siteName = values.site_name || 'Renee Niuvell Spa'
  const title = isArabic
    ? 'Renee Niuvell Spa | منتجع وسبا في القاهرة وفيلادلفيا'
    : (values.seo_title || 'Renee Niuvell Spa | Luxury Spa, Massage, Waxing & Henna in Cairo & Philadelphia')
  const description = isArabic
    ? 'دلّلي نفسكِ في Renee Niuvell Spa في القاهرة أو فيلادلفيا. احجزي جلسات المساج والواكس والعناية بالبشرة والحناء مباشرة من موقعنا.'
    : (values.seo_description || 'Find your feel-good at Renee Niuvell Spa in Cairo, Egypt and Philadelphia, USA. Book mobile massage, waxing, facials, and henna art directly on our website.')
  const keywords = (values.seo_keywords || 'reneeniuvellespa, Renee Niuvell Spa, spa Cairo, spa Philadelphia, mobile massage Cairo, waxing Cairo, henna art')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: isArabic ? '/?lang=ar' : '/',
      languages: {
        en: '/?lang=en',
        ar: '/?lang=ar',
      },
    },
    openGraph: {
      title,
      description,
      siteName,
      type: 'website',
      locale: isArabic ? 'ar_EG' : 'en_US',
      images: [{ url: '/aestheticali-hero.png', width: 1200, height: 630, alt: siteName }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/aestheticali-hero.png'],
    },
    robots: { index: true, follow: true },
  }
}

export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string; booking?: string; service?: string; location?: string }> }) {
  const params = await searchParams
  const isArabic = params.lang === 'ar'
  await recordPageVisit(isArabic ? 'ar' : 'en')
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
        countryLabel: b.region,
        countryLabelArabic: b.region_arabic || b.region,
        address: b.address,
        phone: b.phone || '',
        image: b.image || '/images/cairo-location.png',
        isOpen: Boolean(b.is_open),
        closedNote: b.closed_note || 'Temporarily closed — please book with another branch.',
        availDays: b.avail_days || '0,1,2,3,4,5,6',
        availStart: b.avail_start || '10:00',
        availEnd: b.avail_end || '18:00',
      }))
    : null
  const branchRows = remoteBranches ?? localBranchRows
  const bookingLocations = branchRows.map((branch) => ({
    value: branch.name,
    city: branch.city,
    cityArabic: branch.cityArabic || branch.city,
    region: branch.region,
    regionArabic: branch.regionArabic || branch.region,
    countryLabel: branch.countryLabel || branch.region,
    countryLabelArabic: branch.countryLabelArabic || branch.regionArabic || branch.region,
    address: branch.address,
    phone: branch.phone,
    image: branch.image,
    alt: `${branch.city} spa location`,
    isOpen: branch.isOpen,
    closedNote: branch.closedNote,
    availDays: branch.availDays,
    availStart: branch.availStart,
    availEnd: branch.availEnd,
  }))
  const openLocations = bookingLocations.filter((location) => location.isOpen)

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
  const activeContacts = profiles.filter((profile) => profile.isActive)
  const visibleContacts = activeContacts.length ? activeContacts : profiles.slice(0, 2)
  const contact = visibleContacts[0] ?? profiles[0]
  const usaContact = profiles.find((profile) => /usa|united states|philadelphia/i.test(`${profile.label} ${profile.address}`))

  const serviceList = remoteSite?.services?.length
    ? remoteSite.services.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        buttonLabel: s.button_label,
        href: s.href,
      }))
    : db.select().from(services).where(eq(services.active, true)).orderBy(asc(services.sortOrder)).all()

  const offerList = remoteSite?.offers?.length
    ? remoteSite.offers.map((o) => ({
        id: o.id,
        title: o.title,
        description: o.description,
        badge: o.badge,
        href: o.href,
      }))
    : db.select().from(offers).where(eq(offers.active, true)).orderBy(asc(offers.sortOrder)).all()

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

  const galleryList = remoteSite?.gallery?.length
    ? remoteSite.gallery
    : db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder)).all()

  const siteName = get('site_name', 'Renee Niuvell Spa')
  const phone = contact?.phone ?? '215.526.1800'
  const address = contact?.address ?? '4647 Stenton Ave, Philadelphia, PA'
  const usaAddress = usaContact?.address ?? '4647 Stenton Ave, Philadelphia, PA'
  const instagramUrl = get('instagram_url', 'https://www.instagram.com/reneeniuvellespa/')
  const instagramHandle = get('instagram_handle', '@RENEENIUVELLSPA')
  const facebookUrl = values.facebook_url !== undefined ? values.facebook_url : 'https://www.facebook.com/'
  const tiktokUrl = values.tiktok_url !== undefined ? values.tiktok_url : 'https://www.tiktok.com/'
  const whatsappEgypt = get('pricing_whatsapp_1', '+20 104 145 0849')
  const whatsappUsa = get('pricing_whatsapp_2', '+1 267 258 3670')
  const waEgyptHref = `https://wa.me/${whatsappEgypt.replace(/[^\d]/g, '')}`
  const waUsaHref = `https://wa.me/${whatsappUsa.replace(/[^\d]/g, '')}`
  const marqueeWords = get('marquee_text', 'PAMPER, INDULGE, REJUVENATE, BESTIES')
    .split(',')
    .map((word) => word.trim())
    .filter(Boolean)

  const localBusiness = {
    '@context': 'https://schema.org',
    '@type': 'DaySpa',
    name: siteName,
    description: get('seo_description', 'Find your feel-good at Renee Niuvell Spa in Cairo, Egypt and Philadelphia, USA.'),
    telephone: usaContact?.phone ?? phone,
    email: usaContact?.email ?? contact?.email ?? 'Aestheticalillc@gmail.com',
    priceRange: '$$',
    sameAs: [instagramUrl, get('pricing_instagram_url', 'https://instagram.com/reneenouvellespa'), facebookUrl, tiktokUrl].filter(Boolean),
    address: { '@type': 'PostalAddress', streetAddress: usaAddress, addressLocality: 'Philadelphia', addressRegion: 'PA', addressCountry: 'US' },
    areaServed: ['Philadelphia, Pennsylvania, USA', 'Cairo, Egypt'],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Spa Services',
      itemListElement: serviceList.map((service) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: service.title,
          description: service.description,
        },
      })),
    },
  }
  const serviceArabic: Record<string, { title: string; description: string; button: string }> = {
    'Henna Art': { title: 'فن الحناء', description: 'نقوش حناء جميلة تضيف لمسة مميزة إلى مناسبتك.', button: 'اكتشفي فن الحناء' },
    Rejuvenate: { title: 'استعادة النشاط', description: 'اختاري لحظة عناية تساعدكِ على الشعور بالتجدد والراحة.', button: 'احجزي موعداً' },
  }
  const offerArabic: Record<string, { title: string; description: string }> = {
    'Skin Care': { title: 'العناية بالبشرة', description: 'اشتركي، أو قدّمي هدية، أو تسوّقي منتجات العناية بالبشرة.' },
    Subscription: { title: 'الاشتراك', description: 'طقس صغير من العناية يصلكِ بانتظام.' },
    'Gift Cards': { title: 'بطاقات الهدايا', description: 'أهدي من تحبين لحظة من الهدوء والاسترخاء.' },
    'Gift Card': { title: 'بطاقة هدية', description: 'أهدي من تحبين لحظة من الهدوء والاسترخاء.' },
  }
  const bookingHref = (service?: string, location?: string) => {
    const query = new URLSearchParams()
    if (isArabic) query.set('lang', 'ar')
    if (service) query.set('service', service)
    if (location) query.set('location', location)
    const queryString = query.toString()
    return `${queryString ? `/?${queryString}` : '/'}#booking`
  }
  const selectedService = serviceList.find((service) => service.title === params.service)?.title ?? ''
  const selectedLocation = openLocations.find((location) => location.value === params.location)?.value ?? openLocations[0]?.value ?? ''
  const todayStr = new Date().toISOString().slice(0, 10)
  const slotMinutes = Number(get('avail_slot_minutes', '60'))
  const schedules: Record<string, BranchSchedule> = Object.fromEntries(
    bookingLocations.map((loc) => [loc.value, getBranchScheduleFromRow(loc, slotMinutes)])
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
        .where(and(gte(bookingRequests.requestedDate, todayStr), ne(bookingRequests.status, 'closed')))
        .all()
  const blockedSlotRows = remoteSite?.blocked_slots
    ? remoteSite.blocked_slots.map((s) => ({
        id: s.id,
        location: s.location,
        date: s.date,
        timeSlot: s.time_slot,
        reason: s.reason,
      }))
    : db.select().from(blockedSlots).where(gte(blockedSlots.date, todayStr)).all()

  const egpPerUsdRaw = Number(get('egp_per_usd', '50'))
  const egpPerUsd = Number.isFinite(egpPerUsdRaw) && egpPerUsdRaw > 0 ? egpPerUsdRaw : 50

  const pricingCopy = {
    kicker: get('pricing_kicker', 'CARE THAT COMES TO YOU'),
    heading: get('pricing_heading', 'Massage & waxing, at your place.'),
    lead: get('pricing_lead', 'Licensed esthetician · 4 years of experience · Mobile treatments at your home'),
    note: get('pricing_note', 'Prices in EGP. Travel fees are not included. Outside-area prices are 10% higher.'),
    whatsapp1: get('pricing_whatsapp_1', '+20 104 145 0849'),
    whatsapp2: get('pricing_whatsapp_2', '+1 267 258 3670'),
    instagramHandle: get('pricing_instagram_handle', '@reneenouvellespa'),
    instagramUrl: get('pricing_instagram_url', 'https://instagram.com/reneenouvellespa'),
  }

  return (
    <main lang={isArabic ? 'ar' : 'en'} dir={isArabic ? 'rtl' : 'ltr'}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness).replace(/</g, '\\u003c') }} />
      <div className="announcement">
        <span>{isArabic ? 'امنحي نفسك لحظة من الراحة.' : get('announcement', 'A little more you-time looks good on you.')}</span>
        <div className="announcement-phones">
          {visibleContacts.map((c) => (
            <a key={c.id} href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}>{c.label} · {c.phone}</a>
          ))}
        </div>
      </div>
      <header className="site-header">
        <a className="brand" href="#home" aria-label={`${siteName} home`}><span className="brand-mark">R</span><span>{siteName.toUpperCase()}<small>SPA · CAIRO · PHILADELPHIA</small></span></a>
        <nav aria-label={isArabic ? 'التنقل الرئيسي' : 'Main navigation'}><a href="#philosophy">{isArabic ? 'قصتنا' : 'Our story'}</a><a href="#services">{isArabic ? 'الخدمات' : 'Services'}</a><a href="#pricing">{isArabic ? 'الأسعار' : 'Pricing'}</a><a href="#gallery">{isArabic ? 'أجواؤنا' : 'The spa'}</a><a href="#locations">{isArabic ? 'مواقعنا' : 'Our locations'}</a><a href="#treats">{isArabic ? 'الهدايا والعناية' : 'Gift & glow'}</a><a href="#booking">{isArabic ? 'احجزي' : 'Request a visit'}</a></nav>
        <div className="header-actions"><a className="language-switch" href={isArabic ? '?lang=en' : '?lang=ar'} lang={isArabic ? 'en' : 'ar'} aria-label={isArabic ? 'Switch to English' : 'التبديل إلى العربية'}>{isArabic ? 'English' : 'العربية'}</a><a className="language-switch" href="/account">{client ? (isArabic ? 'حسابي' : 'My account') : (isArabic ? 'تسجيل الدخول' : 'Sign in')}</a><a className="button button-dark header-book" href={bookingHref()}>{isArabic ? <><span className="header-book-label">احجزي موعدك</span><span className="header-book-short">احجزي</span></> : <><span className="header-book-label">Book a visit</span><span className="header-book-short">Book</span></>} <span aria-hidden="true">→</span></a></div>
      </header>
      <div className="mobile-quick-nav" aria-label={isArabic ? 'روابط سريعة' : 'Quick links'}>
        <a href="#services">{isArabic ? 'الخدمات' : 'Services'}</a>
        <a href="#pricing">{isArabic ? 'الأسعار' : 'Pricing'}</a>
        <a href="#gallery">{isArabic ? 'المعرض' : 'Gallery'}</a>
        <a href="#locations">{isArabic ? 'الفروع' : 'Branches'}</a>
        <a href="#booking">{isArabic ? 'احجزي الآن' : 'Book'}</a>
        <a href="/account">{client ? (isArabic ? 'حسابي' : 'My Account') : (isArabic ? 'دخول' : 'Sign In')}</a>
      </div>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow">{isArabic ? 'ملاذكِ بين القاهرة وفيلادلفيا' : get('hero_kicker', 'A LITTLE ESCAPE IN CAIRO & PHILADELPHIA')}</p>
          <h1><span className="script">{isArabic ? 'أهلاً يا جميلات' : get('hero_script', 'Hey, Besties.')}</span><br />{isArabic ? 'دلّلي نفسك واستمتعي بوقتك' : get('hero_title', 'Pamper & Indulge Yourself Here')}</h1>
          <p className="hero-intro">{isArabic ? 'لحظتك لتتنفسي، وتستعيدي نشاطك، وتعودي أكثر قرباً من نفسك.' : get('hero_intro', 'Your moment to exhale, reconnect, and leave feeling a little more like you.')}</p>
          <div className="hero-cta-row">
            <a className="button button-dark" href={bookingHref()}>{isArabic ? 'اكتشفي لحظتك' : get('hero_cta', 'Find your feel-good')} <span aria-hidden="true">↗</span></a>
            <a className="button button-hero-ghost" href="#pricing">{isArabic ? 'تصفحي الأسعار' : 'View menu & prices'}</a>
          </div>
          <div className="hero-trust-pills">
            <span>{isArabic ? `${openLocations.length} فروع متاحة` : `${openLocations.length} Open Branches`}</span>
            <span>·</span>
            <span>{isArabic ? 'حجز فوري أونلاين' : 'Live Calendar Booking'}</span>
          </div>
          <div className="hero-note"><span>{isArabic ? <>كوني على طبيعتك.<br />وغادري بخفة.</> : get('hero_note', 'Come as you are. Leave a little lighter.')}</span></div>
        </div>
        <div className="hero-visual"><Image src={get('hero_image', '/aestheticali-hero.png')} alt={isArabic ? 'غرفة علاج هادئة ومشمسة في Renee Niuvell Spa' : 'A calming, sunlit treatment room at Renee Niuvell Spa'} fill priority unoptimized sizes="(max-width: 800px) 100vw, 55vw" className="hero-image"/><div className="image-caption"><span>{isArabic ? 'خصصي مساحة لنفسك' : get('hero_image_caption', 'MAKE ROOM FOR YOU')}</span><span>01 — 04</span></div><div className="hero-stamp">{isArabic ? <>لحظة<br/><i>لكِ</i><br/>تستحقينها</> : <>A little<br/><i>me time</i><br/>goes a<br/>long way</>}</div></div>
      </section>
      <div className="marquee" aria-label={isArabic ? 'دللي نفسك، استمتعي، تجددي، يا جميلات' : 'Pamper, indulge, rejuvenate, besties'}>
        <div>
          {isArabic ? (
            <>دلّلي نفسك <b>•</b> استمتعي <b>•</b> تجددي <b>•</b> يا جميلات <b>•</b> دلّلي نفسك <b>•</b> استمتعي <b>•</b> تجددي <b>•</b> يا جميلات <b>•</b></>
          ) : (
            [...marqueeWords, ...marqueeWords].map((word, index) => (
              <span key={`${word}-${index}`}>{word} <b>•</b> </span>
            ))
          )}
        </div>
      </div>

      <section className="philosophy section-wrap" id="philosophy"><div className="section-label"><span>{isArabic ? 'جوهر تجربتنا' : get('philosophy_kicker', 'THE HEART OF IT')}</span><span>{isArabic ? '01 / فلسفتنا' : '01 / OUR PHILOSOPHY'}</span></div><div className="philosophy-grid"><h2 className="editable-copy-heading">{isArabic ? <>عناية تشبه<br/><em>نَفَساً عميقاً.</em></> : get('philosophy_heading', 'Care that feels like a deep breath.')}</h2><div><p>{isArabic ? 'يهدف Renee Niuvell Spa إلى تقديم خدمات عالية الجودة والفخامة لصديقاتنا. كمنتجع متكامل، نسعى إلى تجديد النشاط في مساحة متوازنة ومتناغمة ومريحة تساعدكِ على الاسترخاء.' : get('philosophy_copy_1', 'Renee Niuvell Spa is dedicated to giving our Besties quality and luxury services. As a full-service spa, rejuvenation is the goal: a balanced, harmonious, and relaxing space where you can truly let go.')}</p><p>{isArabic ? 'من علاجات السبا وإزالة الشعر إلى التدليك والحناء، نسعى دائماً لتعودي إلينا راضية ومتجددة وأقرب إلى نفسك.' : get('philosophy_copy_2', 'From spa treatments and waxing to massages and henna, we always strive to leave you feeling pleased, restored, and very much yourself.')}</p><a className="text-link" href="#services">{isArabic ? 'اكتشفي خدماتنا' : 'Get to know our services'} <span aria-hidden="true">→</span></a></div></div></section>

      <section className="setting-section section-wrap" aria-labelledby="setting-title"><div className="setting-photo"><Image src={get('setting_image', '/images/aestheticali-greenhouse.jpg')} alt={isArabic ? 'مدخل أخضر مضاء بأشعة الشمس ونباتات استوائية' : 'A bright, leafy conservatory entrance with tropical plants'} fill unoptimized sizes="(max-width: 800px) 100vw, 48vw" className="setting-image"/><span>{isArabic ? 'لحظة من الهدوء' : get('setting_photo_caption', 'A MOMENT OF CALM')}</span></div><div className="setting-copy"><p className="eyebrow">{isArabic ? 'مكانكِ لتستعيدي توازنك' : get('setting_kicker', 'A LITTLE SPACE TO RESET')}</p><h2 id="setting-title" className="editable-copy-heading">{isArabic ? <>اتركي العالم بالخارج.<br/><em>هذه اللحظة لكِ.</em></> : get('setting_heading', 'Leave the world outside. This moment is yours.')}</h2><p>{isArabic ? 'استمتعي بلحظة هادئة، محاطة بالخضرة والضوء، وخذي وقتاً لنفسك قبل أن تكملي يومك.' : get('setting_copy', 'Take a slower breath, find a little quiet, and give yourself room to enjoy the moment before the rest of your day.')}</p><a className="text-link" href="#services">{isArabic ? 'اختاري خدمتك' : 'Explore our services'} <span aria-hidden="true">→</span></a></div></section>

      <section className="services-section" id="services"><div className="section-wrap"><div className="section-label"><span>{isArabic ? 'طقسكِ القادم' : 'YOUR NEXT LITTLE RITUAL'}</span><span>{isArabic ? '02 / أجمل ما لدينا' : '02 / THE GOOD STUFF'}</span></div><div className="section-heading"><div><p className="eyebrow">{isArabic ? 'لمسة تناسب كل جانب منكِ' : get('services_kicker', 'A LITTLE SOMETHING FOR EVERY YOU')}</p><h2 className="editable-copy-heading">{isArabic ? <>اختاري ما <em>يسعدكِ.</em></> : get('services_heading', 'Find your feel-good.')}</h2></div><p>{isArabic ? 'لدينا مجموعة من الخدمات لدعم راحتكِ. اختاري ما ترغبين بحجزه ودعينا نهتم بالباقي.' : get('services_intro', "We have a variety of services to support your wellness. Choose what you're looking to book and let us take it from there.")}</p></div><div className="service-grid">{serviceList.map((service, index) => <article className={`service-card service-card-${index % 2}`} key={service.id}><div className="service-card-top"><span>{String(index + 1).padStart(2, '0')}</span><span>•</span></div><div className="service-card-copy"><p className="eyebrow">{isArabic ? 'من اختيارات Renee Niuvell' : 'RENEENIUVELLESPA FAVORITE'}</p><h3>{isArabic ? serviceArabic[service.title]?.title ?? service.title : service.title}</h3><p>{isArabic ? serviceArabic[service.title]?.description ?? service.description : service.description}</p><a className="text-link" href={bookingHref(service.title)}>{isArabic ? serviceArabic[service.title]?.button ?? 'اختاري هذه الخدمة' : service.buttonLabel || 'Book this service'} <span aria-hidden="true">→</span></a></div></article>)}</div><p className="service-footnote">{isArabic ? 'يرجى اختيار الخدمة التي ترغبين بحجزها' : "PLEASE SELECT THE SERVICE YOU'RE LOOKING TO BOOK"}</p></div></section>

      <PricingSection isArabic={isArabic} prices={priceList} copy={pricingCopy} egpPerUsd={egpPerUsd} />

      <section className="treats section-wrap" id="treats"><div className="section-label"><span>{isArabic ? 'شاركي الشعور الجميل' : 'PASS THE GOOD FEELING ON'}</span><span>{isArabic ? '03 / هدايا صغيرة' : '03 / LITTLE TREATS'}</span></div><div className="section-heading"><div><p className="eyebrow">{isArabic ? 'لكِ أو لشخصكِ المفضل' : get('treats_kicker', 'FOR YOU OR YOUR FAVORITE HUMAN')}</p><h2 className="editable-copy-heading">{isArabic ? <>أهدي لمسة من <em>الإشراق.</em></> : get('treats_heading', 'Give a little glow.')}</h2></div><p>{isArabic ? 'لا تفوّتي فرصة تدليل نفسك أو من تحبين.' : get('treats_intro', 'Never miss the opportunity to pamper yourself or others.')}</p></div><div className="offer-grid">{offerList.map((offer, index) => <article className="offer-card" key={offer.id}><span className="offer-number">{String(index + 1).padStart(2, '0')}</span>{offer.badge && <span className="offer-badge">{isArabic && offer.badge.toLowerCase().includes('coming') ? 'قريباً' : offer.badge}</span>}<h3>{isArabic ? offerArabic[offer.title]?.title ?? offer.title : offer.title}</h3><p>{isArabic ? offerArabic[offer.title]?.description ?? offer.description : offer.description}</p>{offer.href ? <a href={offer.href} target="_blank" rel="noreferrer" className="text-link">{isArabic ? 'أهديها لمن تحبين' : 'Treat somebody'} <span aria-hidden="true">↗</span></a> : <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-link">{isArabic ? 'اتصلي للطلب' : 'Call to place an order'} <span aria-hidden="true">→</span></a>}</article>)}</div></section>

      <section className="gallery-section section-wrap" id="gallery"><div className="section-label"><span>{isArabic ? 'لحظات من مساحتنا' : 'A CLOSER LOOK AROUND'}</span><span>{isArabic ? '04 / أجواء السبا' : '04 / INSIDE THE SPA'}</span></div><div className="section-heading"><div><p className="eyebrow">{isArabic ? 'مكان هادئ لكِ' : get('gallery_kicker', 'A REAL MOMENT, JUST FOR YOU')}</p><h2 className="editable-copy-heading">{isArabic ? <>تفاصيل صغيرة،<br/><em>راحة كبيرة.</em></> : get('gallery_heading', 'Little details. A softer day.')}</h2></div><p>{isArabic ? 'شاهدي لمحة عن العناية والهدوء في انتظارك.' : get('gallery_intro', 'Step inside for a glimpse of the gentle care and quiet moments waiting for you.')}</p></div><div className="gallery-grid">{galleryList.map((photo, index) => <figure className={`gallery-photo gallery-photo-${index}`} key={photo.id}><div className="gallery-image-wrap"><Image src={photo.image} alt={photo.alt} fill unoptimized sizes="(max-width: 700px) 100vw, 33vw" className="gallery-image" /></div><figcaption><span>{photo.title}</span><span>{String(index + 1).padStart(2, '0')}</span></figcaption></figure>)}</div></section>

      <section className="spa-film section-wrap" aria-labelledby="spa-film-title">
        <div className="spa-film-copy">
          <p className="eyebrow">{isArabic ? 'لحظة هدوء قصيرة' : get('film_kicker', 'A QUIET MOMENT, IN MOTION')}</p>
          <h2 id="spa-film-title" className="editable-copy-heading">{isArabic ? <>خذي نفساً<br/><em>واسترخي.</em></> : get('film_heading', 'Take a breath. Stay awhile.')}</h2>
          <p>{isArabic ? 'مشهد هادئ من صور السبا، في فيديو قصير وصامت.' : get('film_intro', 'A short, silent moving collage made from moments around the spa.')}</p>
          <span className="spa-film-duration">{isArabic ? 'فيديو صامت · ٧ ثوانٍ' : 'SILENT MONTAGE · 7 SECONDS'}</span>
        </div>
        <video className="spa-film-video" controls playsInline preload="metadata" poster={get('film_poster', '/images/spa-massage.png')} aria-label={isArabic ? 'فيديو هادئ من صور السبا' : 'A quiet spa photo montage'}>
          <source src="/aestheticali-spa-moments.mp4" type="video/mp4" />
          {isArabic ? 'متصفحك لا يدعم تشغيل الفيديو.' : 'Your browser does not support video playback.'}
        </video>
      </section>

      <section className="instagram-feature section-wrap" aria-labelledby="instagram-title">
        <a className="instagram-visual" href={instagramUrl} target="_blank" rel="noreferrer" aria-label={isArabic ? 'شاهدي المزيد على إنستغرام' : 'Visit Renee Niuvell Spa on Instagram'}>
          <Image src={get('instagram_image', '/images/spa-room.png')} alt={isArabic ? 'غرفة علاج هادئة في السبا' : 'A quiet treatment room at the spa'} fill unoptimized sizes="(max-width: 700px) 100vw, 48vw" className="instagram-image" />
          <span className="instagram-handle">{instagramHandle}</span>
          <span className="instagram-play" aria-hidden="true">↗</span>
        </a>
        <div className="instagram-copy">
          <p className="eyebrow">{isArabic ? 'لحظات من الاستوديو' : get('instagram_kicker', 'A LITTLE MORE FROM THE STUDIO')}</p>
          <h2 id="instagram-title" className="editable-copy-heading">{isArabic ? <>شاهدي لحظات<br/><em>العناية اليومية.</em></> : get('instagram_heading', 'Come see the little rituals.')}</h2>
          <p>{isArabic ? 'تابعي ريني على إنستغرام لمشاهدة المزيد من لحظات السبا ومقاطع الفيديو.' : get('instagram_copy', 'Follow Renee for more spa moments and videos from the studio.')}</p>
          <a className="text-link" href={instagramUrl} target="_blank" rel="noreferrer">{isArabic ? 'شاهدي إنستغرام' : 'See studio videos on Instagram'} <span aria-hidden="true">↗</span></a>
          <div className="social-pills-row">
            <a href={instagramUrl} target="_blank" rel="noreferrer">Instagram ↗</a>
            {facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer">Facebook ↗</a>}
            {tiktokUrl && <a href={tiktokUrl} target="_blank" rel="noreferrer">TikTok ↗</a>}
            <a href={waEgyptHref} target="_blank" rel="noreferrer">{isArabic ? 'واتساب مصر ↗' : 'WhatsApp Egypt ↗'}</a>
            <a href={waUsaHref} target="_blank" rel="noreferrer">{isArabic ? 'واتساب أمريكا ↗' : 'WhatsApp USA ↗'}</a>
          </div>
        </div>
      </section>

      <section className="locations-section section-wrap" id="locations" aria-labelledby="locations-title"><div className="section-label"><span>{isArabic ? 'مساحتكِ في مدينتكِ' : 'A SOFTER PLACE, CLOSER TO YOU'}</span><span>{isArabic ? '05 / مواقعنا' : '05 / OUR LOCATIONS'}</span></div><div className="section-heading"><div><p className="eyebrow">{isArabic ? 'فروعنا' : 'OUR BRANCHES'}</p><h2 id="locations-title">{isArabic ? <>مواقعنا،<br/><em>لحظتكِ لكِ.</em></> : <>Our branches.<br/><em>Your moment.</em></>}</h2></div><p>{isArabic ? 'اختاري المدينة التي تناسبكِ، ثم أرسلي طلب زيارتكِ مباشرة من موقعنا.' : get('locations_intro', 'Choose the city that works for you, then send your appointment request right here on our website.')}</p></div><div className="location-grid">{bookingLocations.map((location) => <article className={`location-card ${location.isOpen ? '' : 'location-card-closed'}`} key={location.value}><div className="location-image-wrap"><Image src={location.image} alt={location.alt} fill unoptimized sizes="(max-width: 700px) 100vw, 40vw" className="location-image"/><span className="location-photo-label">{isArabic ? `${location.cityArabic} · ${location.regionArabic}` : `${location.city.toUpperCase()} · ${location.region.toUpperCase()}`}</span>{!location.isOpen && <span className="location-closed-badge">{isArabic ? 'مغلق مؤقتاً' : 'TEMPORARILY CLOSED'}</span>}</div><div className="location-card-copy"><p className="eyebrow">{isArabic ? location.countryLabelArabic : location.countryLabel}</p><h3>{isArabic ? location.cityArabic : location.city}</h3><p className="location-region">{isArabic ? location.regionArabic : location.region}</p><p className="location-address">{location.address}</p>{location.phone && location.isOpen && <a className="location-phone" href={`tel:${location.phone.replace(/[^+\d]/g, '')}`}>{isArabic ? `للاستفسار عن المواعيد · ${location.phone}` : `Appointment inquiries · ${location.phone}`}</a>}{location.isOpen ? <a className="button button-dark" href={bookingHref(undefined, location.value)}>{isArabic ? `احجزي في ${location.cityArabic}` : `Request ${location.city} visit`} <span aria-hidden="true">→</span></a> : <p className="location-closed-note">{isArabic ? 'هذا الفرع مغلق مؤقتاً للحجز. يرجى اختيار فرع آخر أو التواصل معنا.' : location.closedNote}</p>}</div></article>)}</div></section>

      <section className="booking-steps section-wrap" aria-labelledby="booking-steps-title"><div className="section-label"><span>{isArabic ? 'زيارتكِ بكل سهولة' : 'YOUR VISIT, MADE SIMPLE'}</span><span>{isArabic ? 'كيف يعمل الحجز' : 'HOW BOOKING WORKS'}</span></div><h2 id="booking-steps-title">{isArabic ? <>خطوات بسيطة،<br/><em>وقت لكِ.</em></> : <>A few details.<br/><em>Then it’s you-time.</em></>}</h2><ol className="booking-steps-grid"><li><span>01</span><div><h3>{isArabic ? 'اختاري المدينة' : 'Choose your city'}</h3><p>{isArabic ? 'حددي القاهرة أو فيلادلفيا في طلبك.' : 'Select Cairo or Philadelphia in your request.'}</p></div></li><li><span>02</span><div><h3>{isArabic ? 'أخبرينا بما تحتاجين' : 'Tell us what you need'}</h3><p>{isArabic ? 'اختاري الخدمة والموعد المناسب لكِ.' : 'Choose a service and a date that suits you.'}</p></div></li><li><span>03</span><div><h3>{isArabic ? 'نؤكد موعدكِ' : 'We confirm your visit'}</h3><p>{isArabic ? 'سنراجع طلبكِ ونتواصل معكِ لتأكيد التفاصيل.' : 'We’ll review your request and contact you to confirm the details.'}</p></div></li></ol></section>

      <section className="booking-section section-wrap" id="booking"><div className="booking-intro"><p className="eyebrow">{isArabic ? 'ابدئي بلحظة لنفسك' : get('booking_kicker', 'LET’S FIND YOUR MOMENT')}</p><h2 className="editable-copy-heading">{isArabic ? <>لنخطط لزيارتكِ<br/><em>يا جميلة.</em></> : get('booking_heading', 'Let’s make room for you.')}</h2><p>{isArabic ? 'اختاري موقعكِ وخدمتكِ وأرسلي الطلب من هنا؛ سنتواصل معكِ لتأكيد الوقت المناسب.' : get('booking_intro', 'Choose your location and service, send a request right here, and we’ll contact you to confirm a time that works.')}</p><a className="text-link" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>{isArabic ? `اتصلي بنا · ${phone}` : `Prefer to call? ${phone}`} <span aria-hidden="true">→</span></a></div><div className="booking-form-wrap"><BookingCalendar isArabic={isArabic} openLocations={openLocations.map(({ value, city, cityArabic, region, regionArabic }) => ({ value, city, cityArabic, region, regionArabic }))} services={serviceList.map((s) => ({ id: s.id, title: s.title }))} schedules={schedules} bookedSlots={bookedSlotRows} blockedSlots={blockedSlotRows} defaultLocation={selectedLocation} defaultService={selectedService} defaultClient={client ? { name: client.name, email: client.email, phone: client.phone } : null} todayStr={todayStr} feedback={params.booking} /></div></section>

      <section className="closing"><p className="eyebrow">{isArabic ? 'مساحتكِ الهادئة' : get('closing_kicker', 'YOUR SOFT PLACE TO LAND')}</p><h2 className="editable-copy-heading">{isArabic ? <>نتطلع لرؤيتكِ<br/><em>قريباً يا جميلة.</em></> : get('closing_heading', 'We hope to see you soon, Bestie.')}</h2><a className="button button-light" href={bookingHref()}>{isArabic ? 'احجزي وقتاً لنفسك' : get('closing_cta', 'Request your visit')} <span aria-hidden="true">→</span></a></section>
      <footer id="contact" className="footer"><div className="footer-main"><div><a className="brand footer-brand" href="#home"><span className="brand-mark">R</span><span>{siteName.toUpperCase()}<small>SPA · CAIRO · PHILADELPHIA</small></span></a><p className="footer-tagline">{isArabic ? 'القليل من العناية يصنع فرقاً كبيراً.' : get('footer_tagline', 'A little care goes a long way.')}</p><div className="footer-social-links" aria-label="Social media"><a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg></a>{facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a>}{tiktokUrl && <a href={tiktokUrl} target="_blank" rel="noreferrer" aria-label="TikTok"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg></a>}<a href={waEgyptHref} target="_blank" rel="noreferrer" aria-label="WhatsApp"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg></a></div></div><div className="footer-detail"><p className="eyebrow">{isArabic ? 'تواصلي معنا' : 'COME SAY HI'}</p>{visibleContacts.map((c) => <a key={`phone-${c.id}`} href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}>{c.label}: {c.phone}</a>)}<a href={`mailto:${contact?.email ?? 'Aestheticalillc@gmail.com'}`}>{contact?.email ?? 'Aestheticalillc@gmail.com'}</a></div><div className="footer-detail"><p className="eyebrow">{isArabic ? 'اعثري علينا' : 'FIND YOUR WAY'}</p>{visibleContacts.map((c) => <a key={`addr-${c.id}`} href={`https://maps.google.com/?q=${encodeURIComponent(c.address)}`} target="_blank" rel="noreferrer">{c.label}: {c.address} <span aria-hidden="true">↗</span></a>)}<p>{contact?.noticeText ?? 'Please give 48hr turn around'}</p></div><div className="footer-detail"><p className="eyebrow">{isArabic ? 'حددي موعدكِ' : 'MAKE IT A DATE'}</p><a href={bookingHref()}>{isArabic ? 'احجزي موعداً →' : 'Request an appointment →'}</a><a href={instagramUrl} target="_blank" rel="noreferrer">Instagram ↗</a>{facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer">Facebook ↗</a>}{tiktokUrl && <a href={tiktokUrl} target="_blank" rel="noreferrer">TikTok ↗</a>}</div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} {siteName}. {isArabic ? 'جميع الحقوق محفوظة لـ ' : 'Copyright by '}<a href="https://zynqor.org/" target="_blank" rel="noreferrer">Zynqor</a>.</span><a href="/admin">{isArabic ? 'دخول المالكة' : 'Owner login'}</a><span>{isArabic ? 'القاهرة · فيلادلفيا' : 'Cairo, Egypt · Philadelphia, PA'}</span></div></footer>
      <a className="floating-whatsapp" href={waEgyptHref} target="_blank" rel="noreferrer" aria-label={isArabic ? 'تواصلي معنا عبر واتساب' : 'Chat on WhatsApp'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        <span>{isArabic ? 'واتساب' : 'WhatsApp'}</span>
      </a>
    </main>
  )
}
