'use client'

import { useMemo, useState } from 'react'
import {
  getBranchTimezone,
  getCurrentMinutesInTimezone,
  getSlotsForDate,
  getTodayInTimezone,
  isDateOpenForBranch,
  type BlockedSlot,
  type BookedSlot,
  type BranchSchedule,
} from '@/lib/availability'
import { submitBookingRequest } from '@/app/booking-actions'

type OpenLocation = {
  value: string
  city: string
  cityArabic: string
  region: string
  regionArabic: string
}

type ServiceOption = {
  id: number
  title: string
}

type TreatmentOption = {
  id: number
  groupKey: string
  name: string
  nameArabic?: string | null
  duration?: string | null
  durationArabic?: string | null
  price: number
  priceUsd: number
}

const weekdayLabelsEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const weekdayLabelsAr = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function formatMonthTitle(year: number, month: number, isArabic: boolean) {
  const date = new Date(Date.UTC(year, month, 1))
  return date.toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function BookingCalendar({
  isArabic,
  openLocations,
  services,
  menuPrices = [],
  schedules,
  bookedSlots,
  blockedSlots,
  defaultLocation,
  defaultService,
  defaultClient,
  todayStr,
  feedback,
  bookingCode,
}: {
  isArabic: boolean
  openLocations: OpenLocation[]
  services: ServiceOption[]
  menuPrices?: TreatmentOption[]
  schedules: Record<string, BranchSchedule>
  bookedSlots: BookedSlot[]
  blockedSlots: BlockedSlot[]
  defaultLocation: string
  defaultService: string
  defaultClient?: { name: string; email: string; phone: string } | null
  todayStr: string
  feedback?: string
  bookingCode?: string
}) {
  const [location, setLocation] = useState(defaultLocation || openLocations[0]?.value || '')
  const branchTimezone = getBranchTimezone(location)
  const branchTodayStr = getTodayInTimezone(branchTimezone) || todayStr
  const branchNowMinutes = getCurrentMinutesInTimezone(branchTimezone)
  const [todayYear, todayMonth] = branchTodayStr.split('-').map(Number)
  const [viewYear, setViewYear] = useState(todayYear)
  const [viewMonth, setViewMonth] = useState(todayMonth - 1)

  const schedule = schedules[location] ?? { days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '18:00', slotMinutes: 60 }

  // Find first open date starting from branch today
  const firstOpenDate = useMemo(() => {
    const start = new Date(`${branchTodayStr}T12:00:00Z`)
    for (let i = 0; i < 60; i++) {
      const candidate = new Date(start.getTime() + i * 86400000)
      const str = candidate.toISOString().slice(0, 10)
      const mins = str === branchTodayStr ? branchNowMinutes : undefined
      const slots = getSlotsForDate(str, location, schedule, bookedSlots, blockedSlots, branchTodayStr, isArabic, mins)
      if (slots.some((s) => s.status === 'free')) return str
    }
    return branchTodayStr
  }, [branchTodayStr, branchNowMinutes, location, schedule, bookedSlots, blockedSlots, isArabic])

  const [selectedDate, setSelectedDate] = useState(firstOpenDate)
  const [selectedTime, setSelectedTime] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)
  const [selectedTreatments, setSelectedTreatments] = useState<string[]>([])

  const toggleTreatment = (label: string) => {
    setSelectedTreatments((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    )
  }

  const allServiceTitles = useMemo(() => {
    const base = services.map((s) => s.title)
    for (const extra of ['Massage', 'Waxing']) {
      if (!base.includes(extra)) base.push(extra)
    }
    return base
  }, [services])

  const effectiveDate = isDateOpenForBranch(selectedDate, location, schedule, blockedSlots, branchTodayStr)
    ? selectedDate
    : firstOpenDate

  const slotsForSelectedDate = useMemo(
    () =>
      getSlotsForDate(
        effectiveDate,
        location,
        schedule,
        bookedSlots,
        blockedSlots,
        branchTodayStr,
        isArabic,
        effectiveDate === branchTodayStr ? branchNowMinutes : undefined
      ),
    [effectiveDate, location, schedule, bookedSlots, blockedSlots, branchTodayStr, isArabic, branchNowMinutes]
  )

  const activeTime = slotsForSelectedDate.some((s) => s.time === selectedTime && s.status === 'free')
    ? selectedTime
    : ''

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate()
  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay()

  const prevMonthDisabled = viewYear === todayYear && viewMonth <= todayMonth - 1
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth((m) => m + 1)
    }
  }
  const prevMonth = () => {
    if (prevMonthDisabled) return
    if (viewMonth === 0) {
      setViewYear((y) => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  if (openLocations.length === 0) {
    return (
      <p className="booking-feedback">
        {isArabic
          ? 'الحجز متوقف مؤقتاً في جميع الفروع. يرجى الاتصال بنا مباشرة.'
          : 'Online booking is temporarily paused for all branches. Please call us directly.'}
      </p>
    )
  }

  return (
    <>
      {feedback === 'sent' && (
        <div className="booking-feedback" role="status" style={{ display: 'grid', gap: 10 }}>
          <strong>
            {isArabic
              ? 'تم استلام وحفظ حجزكِ بنجاح!'
              : 'Your booking is saved! Copy your booking number to check details anytime:'}
          </strong>
          {bookingCode && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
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
                {bookingCode}
              </code>
              <button
                type="button"
                className="button button-small button-dark"
                onClick={() => {
                  navigator.clipboard?.writeText(bookingCode)
                  setCopiedCode(true)
                  setTimeout(() => setCopiedCode(false), 2000)
                }}
              >
                {copiedCode ? (isArabic ? 'تم النسخ ✓' : 'Copied ✓') : isArabic ? 'نسخ الرقم' : 'Copy number'}
              </button>
              <a
                href={`/booking?lookup=${encodeURIComponent(bookingCode)}#check-booking`}
                className="button button-small button-outline"
              >
                {isArabic ? 'عرض تفاصيل الحجز ↓' : 'View booking details ↓'}
              </a>
            </div>
          )}
        </div>
      )}
      {feedback === 'taken' && (
        <p className="booking-feedback booking-feedback-error" role="alert">
          {isArabic ? 'عذراً، هذا الموعد تم حجزه للتو. يرجى اختيار وقت آخر متاح.' : 'Sorry, that time slot was just booked. Please choose another available time.'}
        </p>
      )}
      {feedback === 'failed' && (
        <p className="booking-feedback booking-feedback-error" role="alert">
          {isArabic ? 'لم يتم تأكيد الحجز بسبب مشكلة في الاتصال بالخادم. يرجى المحاولة مرة أخرى أو الاتصال بنا.' : 'Your booking was not confirmed because our booking server could not save it. Please try again or call us directly.'}
        </p>
      )}
      {feedback === 'invalid' && (
        <p className="booking-feedback booking-feedback-error" role="alert">
          {isArabic ? 'يرجى التحقق من التفاصيل واختيار يوم ووقت متاحين.' : 'Please check your details and select an available date and time.'}
        </p>
      )}

      <form action={submitBookingRequest} className="booking-form">
        <input type="hidden" name="requestedDate" value={effectiveDate} />
        <input type="hidden" name="requestedTime" value={activeTime} />

        <div className="booking-fields">
          <label>
            {isArabic ? 'الاسم' : 'Your name'}
            <input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={defaultClient?.name ?? ''} />
          </label>
          <label>
            {isArabic ? 'البريد الإلكتروني' : 'Email address'}
            <input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={defaultClient?.email ?? ''} />
          </label>
          <label>
            {isArabic ? 'رقم الهاتف' : 'Phone number'}
            <input name="phone" type="tel" autoComplete="tel" required minLength={5} maxLength={30} defaultValue={defaultClient?.phone ?? ''} />
          </label>
          <label>
            {isArabic ? 'الموقع' : 'Location'}
            <select
              name="location"
              required
              value={location}
              onChange={(e) => {
                setLocation(e.target.value)
                setSelectedTime('')
              }}
            >
              {openLocations.map((loc) => (
                <option key={loc.value} value={loc.value}>
                  {isArabic ? `${loc.cityArabic} · ${loc.regionArabic}` : `${loc.city} · ${loc.region}`}
                </option>
              ))}
            </select>
          </label>
          <label className="booking-message">
            {isArabic ? 'الخدمة الرئيسية' : 'Service'}
            <select name="service" required defaultValue={defaultService}>
              <option value="" disabled>{isArabic ? 'اختاري خدمة' : 'Choose a service'}</option>
              {allServiceTitles.map((title) => (
                <option key={title} value={title}>{title}</option>
              ))}
            </select>
          </label>
        </div>

        {menuPrices.length > 0 && (
          <div className="booking-treatments-box">
            <span className="booking-cal-label">
              {isArabic ? 'اختاري العلاجات التي ترغبين بها (اختياري)' : 'What would you like to do? (select one or more)'}
            </span>
            <div className="booking-treatments-groups">
              {(['massage', 'waxing'] as const).map((group) => {
                const items = menuPrices.filter((p) => p.groupKey === group)
                if (!items.length) return null
                return (
                  <div key={group} className="booking-treatment-group">
                    <strong>{group === 'massage' ? (isArabic ? 'المساج' : 'Massage') : isArabic ? 'الواكس' : 'Waxing'}</strong>
                    <div className="booking-treatment-pills">
                      {items.map((item) => {
                        const title = isArabic && item.nameArabic ? item.nameArabic : item.name
                        const dur = isArabic && item.durationArabic ? item.durationArabic : item.duration
                        const valueLabel = `${item.name}${item.duration ? ` (${item.duration})` : ''}`
                        const checked = selectedTreatments.includes(valueLabel)
                        const isUsa = /philadelphia|usa|united states/i.test(location)
                        const priceText = isUsa ? `$${item.priceUsd}` : `EGP ${item.price}`
                        return (
                          <label key={item.id} className={`booking-treatment-pill ${checked ? 'is-selected' : ''}`}>
                            <input
                              type="checkbox"
                              name="treatments"
                              value={valueLabel}
                              checked={checked}
                              onChange={() => toggleTreatment(valueLabel)}
                            />
                            <span>
                              {title} {dur ? `· ${dur}` : ''} <b>{priceText}</b>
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

        <div className="booking-calendar-box">
          <div className="booking-cal-header">
            <span className="booking-cal-label">{isArabic ? 'اختاري اليوم' : '1. Choose a date'}</span>
            <div className="booking-cal-nav">
              <button type="button" onClick={prevMonth} disabled={prevMonthDisabled} aria-label="Previous month">‹</button>
              <strong>{formatMonthTitle(viewYear, viewMonth, isArabic)}</strong>
              <button type="button" onClick={nextMonth} aria-label="Next month">›</button>
            </div>
          </div>

          <div className="booking-cal-weekdays" aria-hidden="true">
            {(isArabic ? weekdayLabelsAr : weekdayLabelsEn).map((d) => <span key={d}>{d}</span>)}
          </div>

          <div className="booking-cal-grid">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`empty-${i}`} className="booking-cal-empty" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1
              const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`
              const open = isDateOpenForBranch(dateStr, location, schedule, blockedSlots, branchTodayStr)
              const daySlots = open
                ? getSlotsForDate(
                    dateStr,
                    location,
                    schedule,
                    bookedSlots,
                    blockedSlots,
                    branchTodayStr,
                    isArabic,
                    dateStr === branchTodayStr ? branchNowMinutes : undefined
                  )
                : []
              const hasFree = daySlots.some((s) => s.status === 'free')
              const isSelected = dateStr === effectiveDate
              return (
                <button
                  key={dateStr}
                  type="button"
                  disabled={!open || !hasFree}
                  onClick={() => {
                    setSelectedDate(dateStr)
                    setSelectedTime('')
                  }}
                  className={`booking-cal-day ${isSelected ? 'booking-cal-day-selected' : ''} ${!open || !hasFree ? 'booking-cal-day-off' : ''}`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          <div className="booking-slots-section">
            <span className="booking-cal-label">
              {isArabic ? `2. اختاري الوقت المتاح (${effectiveDate})` : `2. Choose an available time (${effectiveDate})`}
            </span>
            {slotsForSelectedDate.length ? (
              <div className="booking-slots-grid">
                {slotsForSelectedDate.map((slot) => {
                  const isSelected = activeTime === slot.time
                  const isBooked = slot.status === 'booked'
                  const isBlocked = slot.status === 'blocked'
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={slot.status !== 'free'}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`booking-slot-pill ${isSelected ? 'booking-slot-selected' : ''} ${isBooked ? 'booking-slot-booked' : ''} ${isBlocked ? 'booking-slot-blocked' : ''}`}
                    >
                      <span>{slot.label}</span>
                      {isBooked && <small>{isArabic ? 'محجوز' : 'Booked'}</small>}
                      {isBlocked && <small>{isArabic ? 'غير متاح' : 'Unavailable'}</small>}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="booking-no-slots">
                {isArabic ? 'لا توجد أوقات متاحة في هذا اليوم. اختاري يوماً آخر.' : 'No available times on this day. Please pick another date.'}
              </p>
            )}
          </div>
        </div>

        <div className="booking-fields" style={{ marginTop: 16 }}>
          <label className="booking-message">
            {isArabic ? 'ملاحظة (اختياري)' : 'Anything you’d like us to know (optional)'}
            <textarea name="message" rows={3} maxLength={1000} />
          </label>
          <label className="booking-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        </div>

        <button className="button button-dark" type="submit" disabled={!activeTime}>
          {activeTime
            ? (isArabic ? 'تأكيد وحفظ الحجز' : 'Confirm & save booking')
            : (isArabic ? 'اختاري وقتاً أولاً' : 'Select a time slot first')}
          <span aria-hidden="true">→</span>
        </button>
        <p className="booking-privacy">
          {isArabic
            ? 'يتم حفظ موعدكِ مباشرة في نظامنا ولن يتمكن أي شخص آخر من حجز نفس الوقت.'
            : 'Your chosen slot is saved directly in our calendar so no one else can double-book it.'}
        </p>
      </form>
    </>
  )
}
