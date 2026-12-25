export type BranchSchedule = {
  days: number[]
  start: string
  end: string
  slotMinutes: number
}

export type BookedSlot = {
  location: string
  requestedDate: string
  requestedTime: string
}

export type BlockedSlot = {
  id: number
  location: string
  date: string
  timeSlot: string
  reason: string
}

export type TimeSlotStatus = {
  time: string
  label: string
  status: 'free' | 'booked' | 'blocked'
}

export function getBranchTimezone(location: string): string {
  if (/philadelphia|usa|united states|america|pa\b|أمريكا|فيلادلفيا/i.test(location)) {
    return 'America/New_York'
  }
  return 'Africa/Cairo'
}

export function getTodayInTimezone(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function getCurrentMinutesInTimezone(timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date())
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
    return hour * 60 + minute
  } catch {
    return 0
  }
}

export function getBranchScheduleFromRow(
  branch: { availDays: string; availStart: string; availEnd: string },
  slotMinutesRaw: number
): BranchSchedule {
  const days = branch.availDays
    .split(',')
    .map((d) => Number(d.trim()))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  const slotMinutes = [30, 45, 60, 90].includes(slotMinutesRaw) ? slotMinutesRaw : 60
  return { days, start: branch.availStart || '10:00', end: branch.availEnd || '18:00', slotMinutes }
}

export function getBranchSchedule(values: Record<string, string>, location: string): BranchSchedule {
  const isUsa = location === 'Philadelphia, USA'
  const daysRaw = values[isUsa ? 'avail_usa_days' : 'avail_egypt_days'] ?? (isUsa ? '1,2,3,4,5,6' : '0,1,2,3,4,6')
  const days = daysRaw
    .split(',')
    .map((d) => Number(d.trim()))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  const start = values[isUsa ? 'avail_usa_start' : 'avail_egypt_start'] ?? '10:00'
  const end = values[isUsa ? 'avail_usa_end' : 'avail_egypt_end'] ?? (isUsa ? '18:00' : '20:00')
  const slotMinutesRaw = Number(values.avail_slot_minutes ?? '60')
  const slotMinutes = [30, 45, 60, 90].includes(slotMinutesRaw) ? slotMinutesRaw : 60
  return { days, start, end, slotMinutes }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  if (!Number.isInteger(h) || !Number.isInteger(m)) return 10 * 60
  return h * 60 + m
}

export function formatSlotLabel(hhmm: string, isArabic = false): string {
  const [h, m] = hhmm.split(':').map(Number)
  if (!Number.isInteger(h) || !Number.isInteger(m)) return hhmm
  const period = h >= 12 ? (isArabic ? 'م' : 'PM') : (isArabic ? 'ص' : 'AM')
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`
}

export function generateTimeSlots(start: string, end: string, slotMinutes: number, isArabic = false): { time: string; label: string }[] {
  const startMin = toMinutes(start)
  const endMin = toMinutes(end)
  const slots: { time: string; label: string }[] = []
  if (endMin <= startMin || slotMinutes < 15) return slots
  for (let current = startMin; current + slotMinutes <= endMin; current += slotMinutes) {
    const h = Math.floor(current / 60)
    const m = current % 60
    const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    slots.push({ time, label: formatSlotLabel(time, isArabic) })
  }
  return slots
}

export function isDateOpenForBranch(
  dateStr: string,
  location: string,
  schedule: BranchSchedule,
  blocked: BlockedSlot[],
  todayStr: string
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  if (dateStr < todayStr) return false
  const dateObj = new Date(`${dateStr}T12:00:00Z`)
  if (Number.isNaN(dateObj.getTime())) return false
  const dow = dateObj.getUTCDay()
  if (!schedule.days.includes(dow)) return false
  const dayBlocked = blocked.some((b) => b.location === location && b.date === dateStr && b.timeSlot === '')
  return !dayBlocked
}

export function getSlotsForDate(
  dateStr: string,
  location: string,
  schedule: BranchSchedule,
  booked: BookedSlot[],
  blocked: BlockedSlot[],
  todayStr: string,
  isArabic = false,
  currentMinutesInBranch?: number
): TimeSlotStatus[] {
  if (!isDateOpenForBranch(dateStr, location, schedule, blocked, todayStr)) return []
  const baseSlots = generateTimeSlots(schedule.start, schedule.end, schedule.slotMinutes, isArabic)
  return baseSlots.map(({ time, label }) => {
    const isPastToday =
      dateStr === todayStr &&
      typeof currentMinutesInBranch === 'number' &&
      toMinutes(time) <= currentMinutesInBranch
    const isBooked = booked.some((b) => b.location === location && b.requestedDate === dateStr && b.requestedTime === time)
    const isBlocked =
      isPastToday ||
      blocked.some((b) => b.location === location && b.date === dateStr && b.timeSlot === time)
    return {
      time,
      label,
      status: isBooked ? 'booked' : isBlocked ? 'blocked' : 'free',
    }
  })
}
