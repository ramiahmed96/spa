'use client'

import { useMemo, useState } from 'react'
import { requestGiftCardAction } from '@/app/gift-cards/actions'

const PRESETS_EGP = [500, 1000, 1500, 2500]
const PRESETS_USD = [35, 50, 100, 150]

export type GiftServiceMenuOption = {
  id: number
  groupKey: string
  name: string
  nameArabic?: string
  duration?: string | null
  price: number
  priceUsd: number
}

export function GiftCardForm({
  isArabic,
  branches,
  services = [],
  menuPrices = [],
  defaultClient,
}: {
  isArabic: boolean
  branches: string[]
  services?: string[]
  menuPrices?: GiftServiceMenuOption[]
  defaultClient?: { name: string; email: string; phone: string } | null
}) {
  const [currency, setCurrency] = useState<'EGP' | 'USD'>('EGP')
  const [amount, setAmount] = useState<number>(1000)
  const [selectedService, setSelectedService] = useState<string>('Any Spa Service')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [recipientName, setRecipientName] = useState('')
  const [message, setMessage] = useState('')

  const allServiceTitles = useMemo(() => {
    const base = [...services]
    for (const extra of ['Massage', 'Waxing']) {
      if (!base.includes(extra)) base.push(extra)
    }
    return base
  }, [services])

  const selectedTreatments = useMemo(
    () => menuPrices.filter((p) => selectedIds.includes(p.id)),
    [menuPrices, selectedIds]
  )

  const combinedService = useMemo(() => {
    const names = selectedTreatments.map((p) => `${p.name}${p.duration ? ` (${p.duration})` : ''}`)
    if (names.length === 0) return selectedService
    return `${selectedService}: ${names.join(', ')}`
  }, [selectedService, selectedTreatments])

  const presets = currency === 'USD' ? PRESETS_USD : PRESETS_EGP
  const amountLabel = currency === 'USD' ? `$${amount}` : `${amount.toLocaleString()} EGP`

  function toggleTreatment(item: GiftServiceMenuOption) {
    const exists = selectedIds.includes(item.id)
    const nextIds = exists ? selectedIds.filter((id) => id !== item.id) : [...selectedIds, item.id]
    setSelectedIds(nextIds)
    const sum = menuPrices
      .filter((p) => nextIds.includes(p.id))
      .reduce((acc, p) => acc + (currency === 'USD' ? p.priceUsd : p.price), 0)
    if (sum > 0) {
      setAmount(sum)
    }
  }

  function handleCurrencySwitch(nextCurrency: 'EGP' | 'USD') {
    setCurrency(nextCurrency)
    if (selectedTreatments.length > 0) {
      const sum = selectedTreatments.reduce((acc, p) => acc + (nextCurrency === 'USD' ? p.priceUsd : p.price), 0)
      setAmount(sum)
    } else {
      setAmount(nextCurrency === 'USD' ? 50 : 1000)
    }
  }

  return (
    <div className="gift-card-layout">
      {/* Live Gift Card Preview */}
      <div className="admin-panel gift-card-preview" style={{ background: 'linear-gradient(145deg, #263f28 0%, #1a2d1c 100%)', color: '#ffffff', border: '1px solid rgba(248, 204, 195, 0.35)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <span style={{ fontSize: 11, letterSpacing: '.18em', color: '#d7ba8e', fontWeight: 700 }}>
            RENEE NIUVELL SPA · GIFT CARD
          </span>
          <span style={{ fontSize: 22, fontFamily: 'var(--font-cormorant), serif', color: '#f8ccc3', fontWeight: 600 }}>
            {amountLabel}
          </span>
        </div>

        <h2 style={{ fontFamily: 'var(--font-cormorant), Georgia, serif', fontSize: 'clamp(30px, 3.4vw, 42px)', fontWeight: 500, color: '#f8ccc3', margin: '0 0 10px', lineHeight: 1.1 }}>
          {isArabic ? 'هدية لحظة استرخاء' : 'A moment to exhale.'}
        </h2>
        <p style={{ color: '#d7ba8e', fontSize: 13, fontWeight: 600, letterSpacing: '.04em', marginBottom: 10 }}>
          {selectedService}
        </p>
        {selectedTreatments.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
            {selectedTreatments.map((t) => (
              <span
                key={t.id}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(248, 204, 195, 0.16)',
                  border: '1px solid rgba(248, 204, 195, 0.3)',
                  color: '#f8ccc3',
                  fontSize: 11.5,
                }}
              >
                {t.name}{t.duration ? ` · ${t.duration}` : ''}
              </span>
            ))}
          </div>
        )}
        <p style={{ color: 'rgba(255,255,255,0.82)', fontSize: 14, marginBottom: 20 }}>
          {recipientName
            ? isArabic
              ? `إلى: ${recipientName}`
              : `Prepared especially for ${recipientName}`
            : isArabic
              ? 'صالحة لجلسات المساج، العناية بالبشرة، الحناء، والمنتجات'
              : 'Redeemable for massage, facials, waxing, henna art, or skincare products.'}
        </p>

        {message && (
          <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(248,204,195,0.22)', fontSize: 13.5, fontStyle: 'italic', color: '#f8ccc3', marginBottom: 16 }}>
            “{message}”
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'rgba(255,255,255,0.68)', paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.14)' }}>
          <span>Cairo, Egypt · Philadelphia, USA</span>
          <span>Valid 12 months</span>
        </div>
      </div>

      {/* Request Form */}
      <form action={requestGiftCardAction} className="admin-panel admin-form">
        <div className="panel-title">
          <div>
            <p className="eyebrow">{isArabic ? 'صممي هديتكِ' : 'CUSTOMIZE YOUR GIFT'}</p>
            <h2>{isArabic ? 'اطلبي بطاقة هدية' : 'Order a Gift Card'}</h2>
          </div>
          <div className="currency-toggle">
            <button
              type="button"
              className={currency === 'EGP' ? 'is-active' : ''}
              onClick={() => handleCurrencySwitch('EGP')}
            >
              EGP
            </button>
            <button
              type="button"
              className={currency === 'USD' ? 'is-active' : ''}
              onClick={() => handleCurrencySwitch('USD')}
            >
              USD
            </button>
          </div>
        </div>

        <input type="hidden" name="currency" value={currency} />
        <input type="hidden" name="service" value={combinedService} />

        <label>
          {isArabic ? 'الخدمة الرئيسية' : 'Service'}
          <select value={selectedService} onChange={(e) => setSelectedService(e.target.value)}>
            <option value="Any Spa Service">{isArabic ? 'أي خدمة سبا (رصيد مفتوح)' : 'Choose a service / Any Spa Service'}</option>
            {allServiceTitles.map((title) => (
              <option key={title} value={title}>{title}</option>
            ))}
          </select>
        </label>

        {menuPrices.length > 0 && (
          <div className="booking-treatments-box" style={{ margin: '4px 0 6px' }}>
            <span className="booking-cal-label">
              {isArabic ? 'ما الذي تودين إهداءه؟ (اختاري واحدة أو أكثر)' : 'WHAT WOULD YOU LIKE TO GIFT? (SELECT ONE OR MORE)'}
            </span>
            <div className="booking-treatments-groups">
              {(['massage', 'waxing'] as const).map((group) => {
                const items = menuPrices.filter((p) => p.groupKey === group)
                if (!items.length) return null
                return (
                  <div key={group} className="booking-treatment-group">
                    <strong>{group === 'massage' ? (isArabic ? 'المساج' : 'MASSAGE') : isArabic ? 'الواكس' : 'WAXING'}</strong>
                    <div className="booking-treatment-pills">
                      {items.map((item) => {
                        const title = isArabic && item.nameArabic ? item.nameArabic : item.name
                        const checked = selectedIds.includes(item.id)
                        const priceText = currency === 'USD' ? `$${item.priceUsd}` : `EGP ${item.price}`
                        return (
                          <label key={item.id} className={`booking-treatment-pill ${checked ? 'is-selected' : ''}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTreatment(item)}
                            />
                            <span>
                              {title} {item.duration ? `· ${item.duration}` : ''} <b>{priceText}</b>
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {selectedTreatments.length > 0 ? (
          <div style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--sage-soft)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <span style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--muted)' }}>
                {isArabic ? 'إجمالي الخدمات المختارة' : 'Selected Treatments Total'}
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                {selectedTreatments.length} {isArabic ? 'خدمة مختارة' : 'treatment(s) selected'}
              </span>
            </div>
            <strong style={{ fontSize: 22, color: 'var(--plum)' }}>{amountLabel}</strong>
            <input type="hidden" name="amount" value={amount} />
          </div>
        ) : (
          <div>
            <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>
              {isArabic ? 'قيمة بطاقة الهدية (رصيد مفتوح)' : 'Gift card amount (open credit)'}
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {presets.map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`products-filter-pill ${amount === val ? 'is-active' : ''}`}
                  onClick={() => setAmount(val)}
                >
                  {currency === 'USD' ? `$${val}` : `${val.toLocaleString()} EGP`}
                </button>
              ))}
            </div>
            <label>
              {isArabic ? 'أو اكتبي مبلغاً مخصصاً' : `Or enter custom amount (${currency})`}
              <input
                name="amount"
                type="number"
                min={5}
                max={100000}
                required
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
          </div>
        )}

        <div className="admin-inline-fields">
          <label>
            {isArabic ? 'اسم المستلمة *' : 'Recipient name *'}
            <input
              name="recipientName"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder={isArabic ? 'اسم من تحبين' : 'Favorite human’s name'}
            />
          </label>
          <label>
            {isArabic ? 'بريد أو واتساب المستلمة (اختياري)' : 'Recipient email or WhatsApp (optional)'}
            <input name="recipientContact" placeholder="recipient@example.com or +20..." />
          </label>
        </div>

        <label>
          {isArabic ? 'الفرع' : 'Preferred branch'}
          <select name="branch" defaultValue={branches[0] || 'Cairo, Egypt'}>
            {branches.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </label>

        <div className="admin-inline-fields">
          <label>
            {isArabic ? 'اسمكِ *' : 'Your name *'}
            <input name="senderName" required defaultValue={defaultClient?.name ?? ''} placeholder="Your full name" />
          </label>
          <label>
            {isArabic ? 'رقم هاتفكِ *' : 'Your phone / WhatsApp *'}
            <input name="senderPhone" type="tel" required defaultValue={defaultClient?.phone ?? ''} placeholder="+20 10... or +1..." />
          </label>
        </div>

        <label>
          {isArabic ? 'بريدكِ الإلكتروني *' : 'Your email *'}
          <input name="senderEmail" type="email" required defaultValue={defaultClient?.email ?? ''} placeholder="you@example.com" />
        </label>

        <label>
          {isArabic ? 'رسالة إهداء شخصية (اختياري)' : 'Personal gift note (optional)'}
          <textarea
            name="message"
            rows={2}
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={isArabic ? 'اكتبي كلمة لطيفة للهدية...' : 'Wishing you a calm, glowing day...'}
          />
        </label>

        <button className="button button-dark" type="submit">
          {isArabic ? `إرسال طلب بطاقة الهدية · ${amountLabel}` : `Request Gift Card · ${amountLabel}`} →
        </button>
      </form>
    </div>
  )
}
