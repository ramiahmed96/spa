import { asc, eq, gte, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { blockedSlots, bookingRequests, branches, settings } from '@/lib/schema'
import { formatSlotLabel, generateTimeSlots, getBranchScheduleFromRow } from '@/lib/availability'
import { addBlockedSlot, deleteBlockedSlot, isAdmin, updateAvailabilitySchedule } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

const weekdays = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
]

export default async function AdminAvailabilityPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const branchRows = db.select().from(branches).orderBy(asc(branches.sortOrder), asc(branches.id)).all()
  const slotMinutes = Number(db.select().from(settings).where(eq(settings.key, 'avail_slot_minutes')).get()?.value ?? '60')
  const todayStr = new Date().toISOString().slice(0, 10)
  const blocked = db.select().from(blockedSlots).where(gte(blockedSlots.date, todayStr)).orderBy(asc(blockedSlots.date), asc(blockedSlots.timeSlot)).all()
  const upcomingBooked = db
    .select()
    .from(bookingRequests)
    .where(ne(bookingRequests.status, 'closed'))
    .orderBy(asc(bookingRequests.requestedDate), asc(bookingRequests.requestedTime))
    .all()
    .filter((b) => b.requestedDate >= todayStr && b.requestedTime)
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const timeOptions = generateTimeSlots('08:00', '22:00', 30)

  return (
    <AdminShell
      active="availability"
      eyebrow="CALENDAR & FREE HOURS"
      title="Calendar & Availability"
      subtitle="Set the days and hours you are free for each branch, block specific dates or times, and see booked slots."
      newBookingsCount={newCount}
    >
      {params.saved === 'schedule' && (
        <p className="price-saved-message admin-banner" role="status">Weekly availability hours saved. Your booking calendar is updated.</p>
      )}
      {params.saved === 'blocked' && (
        <p className="price-saved-message admin-banner" role="status">Blocked dates &amp; time slots updated.</p>
      )}

      <section className="admin-panel admin-panel-wide">
        <div className="panel-title">
          <div><p className="eyebrow">WEEKLY SCHEDULE</p><h2>When are you free?</h2></div>
          <span className="status-pill">LIVE CALENDAR</span>
        </div>
        <p>Choose your open days, opening/closing hours, and appointment slot length for every branch.</p>
        <form action={updateAvailabilitySchedule} className="admin-form">
          <div className="branch-grid">
            {branchRows.map((branch) => {
              const schedule = getBranchScheduleFromRow(branch, slotMinutes)
              return (
                <div className="crud-card" key={branch.id}>
                  <h3>{branch.name}</h3>
                  <div className="weekday-checks">
                    {weekdays.map((day) => (
                      <label key={`${branch.id}-${day.value}`} className="weekday-check">
                        <input type="checkbox" name={`days_${branch.id}`} value={day.value} defaultChecked={schedule.days.includes(day.value)} />
                        <span>{day.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="admin-inline-fields">
                    <label>From
                      <input type="time" name={`start_${branch.id}`} defaultValue={schedule.start} required />
                    </label>
                    <label>To
                      <input type="time" name={`end_${branch.id}`} defaultValue={schedule.end} required />
                    </label>
                  </div>
                </div>
              )
            })}
          </div>

          <label style={{ maxWidth: 260 }}>Slot duration
            <select name="slotMinutes" defaultValue={String(slotMinutes)}>
              <option value="30">Every 30 minutes</option>
              <option value="45">Every 45 minutes</option>
              <option value="60">Every 60 minutes (1 hour)</option>
              <option value="90">Every 90 minutes</option>
            </select>
          </label>
          <div>
            <button className="button button-dark" type="submit">Save weekly schedule <span aria-hidden="true">→</span></button>
          </div>
        </form>
      </section>

      <div className="admin-grid">
        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">TIME OFF &amp; BLOCKS</p><h2>Block a date or time</h2></div>
            <span className="count-pill">{blocked.length} blocked</span>
          </div>
          <p>Block an entire day off or a specific hour so nobody can book that time.</p>
          <form action={addBlockedSlot} className="admin-form">
            <div className="admin-inline-fields">
              <label>Branch
                <select name="location" required defaultValue={branchRows[0]?.name ?? ''}>
                  {branchRows.map((b) => (
                    <option key={b.id} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label>Date
                <input type="date" name="date" min={todayStr} defaultValue={todayStr} required />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>Time slot (optional — leave empty for full day)
                <select name="timeSlot" defaultValue="">
                  <option value="">Entire day (closed all day)</option>
                  {timeOptions.map((t) => (
                    <option key={t.time} value={t.time}>{t.label} ({t.time})</option>
                  ))}
                </select>
              </label>
              <label>Reason (optional)
                <input name="reason" maxLength={120} placeholder="e.g. Holiday, personal time" />
              </label>
            </div>
            <button className="button button-dark" type="submit">Block date / time</button>
          </form>

          {blocked.length > 0 && (
            <ul className="booking-list" style={{ marginTop: 20 }}>
              {blocked.map((item) => (
                <li key={item.id}>
                  <div className="booking-guest">
                    <strong>{item.date}</strong>
                    <span>{item.timeSlot ? formatSlotLabel(item.timeSlot) : 'Full day blocked'}</span>
                  </div>
                  <div className="booking-details">
                    <span>{item.location}</span>
                    {item.reason && <span className="booking-created">{item.reason}</span>}
                  </div>
                  <form action={deleteBlockedSlot}>
                    <input type="hidden" name="id" value={item.id} />
                    <button className="button button-small button-outline" type="submit">Unblock</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel">
          <div className="panel-title">
            <div><p className="eyebrow">RESERVED TIMES</p><h2>Upcoming booked slots</h2></div>
            <span className="count-pill">{upcomingBooked.length} booked</span>
          </div>
          <p>These date &amp; time slots are currently reserved by guests and automatically marked as &ldquo;Booked&rdquo; on your website calendar.</p>
          {upcomingBooked.length ? (
            <ul className="booking-list">
              {upcomingBooked.map((b) => (
                <li key={b.id}>
                  <div className="booking-guest">
                    <strong>{b.requestedDate} · {formatSlotLabel(b.requestedTime)}</strong>
                    <span>{b.location}</span>
                  </div>
                  <div className="booking-details">
                    <span><strong>{b.name}</strong> — {b.service}</span>
                    <span className="booking-created">{b.phone}</span>
                  </div>
                  <span className="status-pill">{b.status.toUpperCase()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="booking-empty">No upcoming time-slot bookings yet.</p>
          )}
        </section>
      </div>
    </AdminShell>
  )
}
