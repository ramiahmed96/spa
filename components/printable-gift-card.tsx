'use client'

import { useState } from 'react'
import type { LaravelGiftCard } from '@/lib/laravel-api'

export function GiftCardCopyBadge({ code, isArabic }: { code: string; isArabic: boolean }) {
  const [copied, setCopied] = useState(false)
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 }}>
      <code
        style={{
          padding: '8px 14px',
          borderRadius: 10,
          background: 'var(--paper)',
          border: '1px solid var(--border)',
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: '.06em',
        }}
      >
        {code}
      </code>
      <button
        type="button"
        className="button button-small button-dark"
        onClick={() => {
          navigator.clipboard?.writeText(code)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? (isArabic ? 'تم النسخ ✓' : 'Copied ✓') : isArabic ? 'نسخ الرقم' : 'Copy Code'}
      </button>
      <a href={`/gift-cards?lookup=${encodeURIComponent(code)}#lookup-gift-card`} className="button button-small button-outline">
        {isArabic ? 'عرض وطباعة البطاقة ↓' : 'Check & Print Card ↓'}
      </a>
    </div>
  )
}

export function PrintableGiftCard({ card, isArabic }: { card: LaravelGiftCard; isArabic: boolean }) {
  const [copied, setCopied] = useState(false)
  const amountLabel = card.currency === 'USD' ? `$${card.amount}` : `${card.amount.toLocaleString()} EGP`
  const isConfirmed = card.status === 'accepted'

  return (
    <div className={`crud-card ${isConfirmed ? 'printable-gift-card-wrap' : ''}`} style={{ padding: 20 }}>
      <div className="crud-card-head" style={{ marginBottom: 12 }}>
        <div>
          <strong style={{ fontSize: 16 }}>{card.code}</strong>
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            {amountLabel} · {card.branch} · {card.service || 'Any Spa Service'}
          </div>
        </div>
        <span
          className={`order-status-badge status-${
            card.status === 'accepted'
              ? 'completed'
              : card.status === 'declined'
                ? 'cancelled'
                : card.status === 'redeemed'
                  ? 'confirmed'
                  : 'pending'
          }`}
        >
          {card.status.toUpperCase()}
        </span>
      </div>

      {card.admin_note && (
        <p style={{ margin: '0 0 12px', fontSize: 13, padding: '8px 12px', borderRadius: 10, background: 'var(--sage-soft)' }}>
          <strong>{isArabic ? 'ملاحظة الإدارة:' : 'Spa Note:'}</strong> {card.admin_note}
        </p>
      )}

      {isConfirmed ? (
        <>
          {/* Official Printable Gift Voucher */}
          <div
            className="printable-gift-card"
            style={{
              padding: '28px 26px',
              borderRadius: 20,
              background: 'linear-gradient(145deg, #263f28 0%, #1a2d1c 100%)',
              color: '#ffffff',
              border: '1.5px solid #d7ba8e',
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <span style={{ fontSize: 11, letterSpacing: '.18em', color: '#d7ba8e', fontWeight: 700 }}>
                RENEE NIUVELL SPA · OFFICIAL GIFT VOUCHER
              </span>
              <span style={{ fontSize: 26, fontFamily: 'var(--font-cormorant), serif', color: '#f8ccc3', fontWeight: 600 }}>
                {amountLabel}
              </span>
            </div>

            <h3 style={{ fontFamily: 'var(--font-cormorant), Georgia, serif', fontSize: 34, fontWeight: 500, color: '#f8ccc3', margin: '0 0 8px' }}>
              {isArabic ? `إلى: ${card.recipient_name}` : `For ${card.recipient_name}`}
            </h3>
            <p style={{ color: '#d7ba8e', fontSize: 13.5, fontWeight: 600, margin: '0 0 8px' }}>
              {card.service || 'Any Spa Service'} · {card.branch}
            </p>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13.5, margin: '0 0 14px' }}>
              {isArabic ? `مقدمة من: ${card.sender_name}` : `Gifted with love by ${card.sender_name}`}
            </p>

            {card.message && (
              <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(248,204,195,0.25)', color: '#f8ccc3', fontStyle: 'italic', fontSize: 13.5, marginBottom: 14 }}>
                “{card.message}”
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.16)', fontSize: 12 }}>
              <span>Code: <strong>{card.code}</strong></span>
              <span style={{ color: '#9ee0aa', fontWeight: 700 }}>CONFIRMED &amp; VALID</span>
            </div>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="button button-small button-dark" onClick={() => window.print()}>
              {isArabic ? 'طباعة / حفظ PDF 🖨️' : 'Print / Save Gift Card 🖨️'}
            </button>
            <button
              type="button"
              className="button button-small button-outline"
              onClick={() => {
                navigator.clipboard?.writeText(card.code)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? (isArabic ? 'تم النسخ ✓' : 'Copied ✓') : isArabic ? 'نسخ الكود' : 'Copy Code'}
            </button>
          </div>
        </>
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
          {card.status === 'pending'
            ? isArabic
              ? 'البطاقة قيد المراجعة — بمجرد تأكيدها من الإدارة يمكنك طباعتها واستخدامها هنا.'
              : 'Pending confirmation — once accepted by our spa team, your printable gift voucher will appear here.'
            : card.status === 'redeemed'
              ? isArabic
                ? 'تم استخدام هذه البطاقة مسبقاً.'
                : 'This gift card has already been redeemed.'
              : isArabic
                ? 'لم يتم قبول هذا الطلب. يرجى التواصل معنا.'
                : 'This gift card request was declined. Please contact us for details.'}
        </p>
      )}
    </div>
  )
}
