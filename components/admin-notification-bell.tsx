'use client'

import { useEffect, useState } from 'react'

type LatestNotif = {
  id: number
  type: string
  title: string
  message: string
  href: string
} | null

export function AdminNotificationBell({ initialUnread }: { initialUnread: number }) {
  const [unreadCount, setUnreadCount] = useState(initialUnread)
  const [toast, setToast] = useState<LatestNotif>(null)

  useEffect(() => {
    setUnreadCount(initialUnread)
  }, [initialUnread])

  useEffect(() => {
    let lastSeenId: number | null = null
    const poll = async () => {
      try {
        const res = await fetch('/api/admin/notifications', { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { unreadCount: number; latest: LatestNotif }
        setUnreadCount(data.unreadCount)
        if (data.latest) {
          if (lastSeenId !== null && data.latest.id > lastSeenId) {
            setToast(data.latest)
          }
          lastSeenId = data.latest.id
        }
      } catch {
        // ignore network hiccups
      }
    }
    poll()
    const timer = setInterval(poll, 15000)
    return () => clearInterval(timer)
  }, [])

  return (
    <>
      <a href="/admin/notifications" className={`admin-notif-pill ${unreadCount > 0 ? 'admin-notif-pill-unread' : ''}`}>
        <span aria-hidden="true">🔔</span>
        <span>{unreadCount > 0 ? `${unreadCount} New` : 'Alerts'}</span>
      </a>
      {toast && (
        <div className="admin-live-toast" role="status">
          <div>
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
          </div>
          <div className="admin-live-toast-actions">
            <a href={toast.href} className="button button-small button-dark">Open</a>
            <button type="button" className="button button-small button-outline" onClick={() => setToast(null)}>Dismiss</button>
          </div>
        </div>
      )}
    </>
  )
}
