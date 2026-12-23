'use client'

import { useState } from 'react'

type PriceItem = {
  id: number
  groupKey: string
  name: string
  duration: string | null
  price: number
  priceUsd: number
  nameArabic: string
  durationArabic: string | null
}

type PricingCopy = {
  kicker: string
  heading: string
  lead: string
  note: string
  whatsapp1: string
  whatsapp2: string
  instagramHandle: string
  instagramUrl: string
}

const promotions = [
  { english: 'Glow & Relax', englishDetail: 'Any wax + any massage — save 10%', arabic: 'توهج واسترخاء', arabicDetail: 'أي خدمة واكس + أي مساج — وفّري ١٠٪' },
  { english: 'Bring a friend', englishDetail: 'Refer a friend — you both get 10% off', arabic: 'أحضري صديقة', arabicDetail: 'أحيلي صديقة — واحصلا معاً على خصم ١٠٪' },
  { english: 'Book together', englishDetail: '2+ bookings, same area, same day — 15% off each', arabic: 'احجزن معاً', arabicDetail: 'حجزان أو أكثر، في المنطقة نفسها واليوم نفسه — خصم ١٥٪ لكل حجز' },
]

function formatBranchPrice(
  item: PriceItem,
  branch: 'cairo' | 'usa',
  currency: 'EGP' | 'USD',
  outsideArea: boolean,
  egpPerUsd: number
) {
  const rate = egpPerUsd > 0 ? egpPerUsd : 50
  const baseInEgp = branch === 'cairo' ? item.price : item.priceUsd * rate
  const baseInUsd = branch === 'usa' ? item.priceUsd : item.price / rate
  const multiplier = outsideArea ? 1.1 : 1

  if (currency === 'EGP') {
    const val = Math.round(baseInEgp * multiplier)
    return `EGP ${val.toLocaleString('en-US')}`
  }
  const val = Math.round(baseInUsd * multiplier)
  return `$${val.toLocaleString('en-US')}`
}

function waHref(phone: string) {
  return `https://wa.me/${phone.replace(/[^\d]/g, '')}`
}

export function PricingSection({
  isArabic,
  prices,
  copy,
  egpPerUsd,
}: {
  isArabic: boolean
  prices: PriceItem[]
  copy: PricingCopy
  egpPerUsd: number
}) {
  const [branch, setBranch] = useState<'cairo' | 'usa'>('cairo')
  const [currency, setCurrency] = useState<'EGP' | 'USD'>('EGP')
  const [outsideArea, setOutsideArea] = useState(false)

  const handleBranchChange = (nextBranch: 'cairo' | 'usa') => {
    setBranch(nextBranch)
    setCurrency(nextBranch === 'cairo' ? 'EGP' : 'USD')
  }

  const serviceGroups = [
    { key: 'massage', title: isArabic ? 'المساج' : 'Massage' },
    { key: 'waxing', title: isArabic ? 'إزالة الشعر بالشمع' : 'Waxing' },
  ].map((group) => ({
    ...group,
    items: prices.filter((price) => price.groupKey === group.key),
  }))

  return (
    <section className="pricing-section" id="pricing" aria-labelledby="pricing-title" lang={isArabic ? 'ar' : 'en'} dir={isArabic ? 'rtl' : 'ltr'}>
      <div className="pricing-inner">
        <div className="pricing-heading">
          <p className="eyebrow">{isArabic ? 'عناية تصل إليكِ' : copy.kicker}</p>
          <h2 id="pricing-title" className="editable-copy-heading">{isArabic ? <>المساج والواكس،<br /><em>على طريقتكِ.</em></> : copy.heading}</h2>
          <p className="pricing-lead">{isArabic ? 'أخصائية تجميل مرخصة · خبرة ٤ سنوات · خدمات متنقلة في منزلكِ' : copy.lead}</p>
        </div>

        <div className="pricing-controls-bar">
          <div className="pricing-area-control" role="group" aria-label={isArabic ? 'اختاري الفرع' : 'Choose branch'}>
            <button type="button" aria-pressed={branch === 'cairo'} onClick={() => handleBranchChange('cairo')}>
              {isArabic ? 'فرع القاهرة · مصر' : 'Cairo, Egypt'}
            </button>
            <button type="button" aria-pressed={branch === 'usa'} onClick={() => handleBranchChange('usa')}>
              {isArabic ? 'فرع فيلادلفيا · أمريكا' : 'Philadelphia, USA'}
            </button>
          </div>

          <div className="pricing-area-control" role="group" aria-label={isArabic ? 'اختاري العملة' : 'Choose currency'}>
            <button type="button" aria-pressed={currency === 'EGP'} onClick={() => setCurrency('EGP')}>
              {isArabic ? 'جنيه مصري (EGP)' : 'Pound · EGP'}
            </button>
            <button type="button" aria-pressed={currency === 'USD'} onClick={() => setCurrency('USD')}>
              {isArabic ? 'دولار أمريكي ($)' : 'Dollar · USD ($)'}
            </button>
          </div>

          <div className="pricing-area-control" role="group" aria-label={isArabic ? 'اختاري منطقة الخدمة' : 'Choose service area'}>
            <button type="button" aria-pressed={!outsideArea} onClick={() => setOutsideArea(false)}>
              {isArabic ? 'داخل منطقة الخدمة' : 'Within service area'}
            </button>
            <button type="button" aria-pressed={outsideArea} onClick={() => setOutsideArea(true)}>
              {isArabic ? 'خارج المنطقة · +١٠٪' : 'Outside service area · +10%'}
            </button>
          </div>
        </div>

        <div className="pricing-groups">
          {serviceGroups.map((group) => (
            <section className="price-group" key={group.title} aria-label={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <span className="price-item-name">
                      {isArabic ? item.nameArabic : item.name}
                      {item.duration && <small>{isArabic ? item.durationArabic : item.duration}</small>}
                    </span>
                    <span className="price-value">
                      {formatBranchPrice(item, branch, currency, outsideArea, egpPerUsd)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <p className="pricing-note">
          {isArabic
            ? `الأسعار المعروضة لفرع ${branch === 'cairo' ? 'القاهرة' : 'فيلادلفيا'} بعملة ${currency === 'EGP' ? 'الجنيه المصري' : 'الدولار الأمريكي'} (١ دولار ≈ ${egpPerUsd} جنيه). السعر خارج منطقة الخدمة يزيد ١٠٪.`
            : `${copy.note} Showing ${branch === 'cairo' ? 'Cairo, Egypt' : 'Philadelphia, USA'} prices in ${currency} (1 USD ≈ ${egpPerUsd} EGP).`}
        </p>

        <div className="pricing-promotions">
          {promotions.map((promotion) => (
            <article key={promotion.english}>
              <h3>{isArabic ? promotion.arabic : promotion.english}</h3>
              <p>{isArabic ? promotion.arabicDetail : promotion.englishDetail}</p>
            </article>
          ))}
        </div>

        <div className="pricing-contact">
          <p>{isArabic ? 'للحجز والاستفسار عبر واتساب' : 'Book or ask a question on WhatsApp'}</p>
          <div>
            <a href={waHref(copy.whatsapp1)} target="_blank" rel="noreferrer">{copy.whatsapp1}</a>
            <a href={waHref(copy.whatsapp2)} target="_blank" rel="noreferrer">{copy.whatsapp2}</a>
          </div>
          <a className="pricing-instagram" href={copy.instagramUrl} target="_blank" rel="noreferrer">{copy.instagramHandle} ↗</a>
        </div>
      </div>
    </section>
  )
}
