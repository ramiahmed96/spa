import { db } from './db'
import { adminNotifications } from './schema'

export function notifyAdmin({
  type,
  title,
  message,
  href,
}: {
  type: 'booking' | 'ticket' | 'client' | 'order'
  title: string
  message: string
  href: string
}) {
  try {
    db.insert(adminNotifications).values({
      type,
      title,
      message,
      href,
      isRead: false,
      createdAt: new Date().toISOString(),
    }).run()
  } catch {
    // Never interrupt user actions if notification write fails
  }
}
