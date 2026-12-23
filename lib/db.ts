import bcrypt from 'bcryptjs'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { accessSync, constants, mkdirSync } from 'node:fs'
import path from 'node:path'
import * as schema from './schema'

function resolveDbPath() {
  if (process.env.VERCEL === '1') {
    return '/tmp/aestheticali-app.db'
  }
  const dataDir = path.join(process.cwd(), 'data')
  try {
    mkdirSync(dataDir, { recursive: true })
    accessSync(dataDir, constants.W_OK)
    return path.join(dataDir, 'app.db')
  } catch {
    return '/tmp/aestheticali-app.db'
  }
}

const sqlite = new Database(resolveDbPath())
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })

export function migrate() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS contact_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, phone TEXT NOT NULL,
      whatsapp TEXT, email TEXT NOT NULL, address TEXT NOT NULL, notice_text TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL,
      image TEXT, button_label TEXT NOT NULL, href TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL,
      badge TEXT, href TEXT, sort_order INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS gallery_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, alt TEXT NOT NULL,
      image TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS booking_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL,
      phone TEXT NOT NULL, service TEXT NOT NULL, location TEXT NOT NULL DEFAULT 'Philadelphia, USA', requested_date TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES admin_users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS login_attempts (
      email TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, window_started_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS menu_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_key TEXT NOT NULL CHECK (group_key IN ('massage', 'waxing')),
      name TEXT NOT NULL,
      name_arabic TEXT NOT NULL,
      duration TEXT,
      duration_arabic TEXT,
      price INTEGER NOT NULL CHECK (price >= 0 AND price <= 1000000),
      price_usd INTEGER NOT NULL DEFAULT 0 CHECK (price_usd >= 0 AND price_usd <= 100000),
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS blocked_slots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location TEXT NOT NULL,
      date TEXT NOT NULL,
      time_slot TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS visitor_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL DEFAULT 'unknown',
      path TEXT NOT NULL DEFAULT '/',
      lang TEXT NOT NULL DEFAULT 'en',
      country TEXT NOT NULL DEFAULT 'Unknown',
      city TEXT NOT NULL DEFAULT '',
      referrer TEXT NOT NULL DEFAULT 'Direct',
      device TEXT NOT NULL DEFAULT 'Desktop',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      city_arabic TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL,
      region_arabic TEXT NOT NULL DEFAULT '',
      country_label TEXT NOT NULL DEFAULT '',
      country_label_arabic TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '/images/cairo-location.png',
      is_open INTEGER NOT NULL DEFAULT 1,
      closed_note TEXT NOT NULL DEFAULT 'Temporarily closed — please book with another branch or check back soon.',
      avail_days TEXT NOT NULL DEFAULT '0,1,2,3,4,5,6',
      avail_start TEXT NOT NULL DEFAULT '10:00',
      avail_end TEXT NOT NULL DEFAULT '18:00',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS client_login_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      email TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS blocked_ips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ip_address TEXT NOT NULL UNIQUE,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Booking Issue',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      sender_role TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      href TEXT NOT NULL DEFAULT '/admin',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `)
  const bookingColumns = sqlite.pragma('table_info(booking_requests)') as { name: string }[]
  if (!bookingColumns.some((column) => column.name === 'location')) {
    sqlite.exec("ALTER TABLE booking_requests ADD COLUMN location TEXT NOT NULL DEFAULT 'Philadelphia, USA'")
  }
  if (!bookingColumns.some((column) => column.name === 'requested_time')) {
    sqlite.exec("ALTER TABLE booking_requests ADD COLUMN requested_time TEXT NOT NULL DEFAULT ''")
  }
  if (!bookingColumns.some((column) => column.name === 'client_id')) {
    sqlite.exec('ALTER TABLE booking_requests ADD COLUMN client_id INTEGER')
  }
  const priceColumns = sqlite.pragma('table_info(menu_prices)') as { name: string }[]
  if (!priceColumns.some((column) => column.name === 'price_usd')) {
    sqlite.exec('ALTER TABLE menu_prices ADD COLUMN price_usd INTEGER NOT NULL DEFAULT 0')
    sqlite.exec('UPDATE menu_prices SET price_usd = MAX(10, ROUND(price / 20.0)) WHERE price_usd = 0')
  }
  const visitorColumns = sqlite.pragma('table_info(visitor_logs)') as { name: string }[]
  if (!visitorColumns.some((column) => column.name === 'ip_address')) {
    sqlite.exec("ALTER TABLE visitor_logs ADD COLUMN ip_address TEXT NOT NULL DEFAULT 'unknown'")
  }
  const insertSetting = sqlite.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  const defaults: Record<string, string> = {
    site_name: 'Renee Niuvell Spa',
    gift_url: 'https://aestheticali.glossgenius.com/gift-cards', hero_title: 'Pamper & Indulge Yourself Here',
    hero_kicker: 'Hey, Besties', announcement: 'A little more you-time looks good on you.',
  }
  for (const [key, value] of Object.entries(defaults)) insertSetting.run(key, value)

  const profileCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM contact_profiles').get() as { count: number }).count
  if (!profileCount) {
    sqlite.prepare(`INSERT INTO contact_profiles (label, phone, email, address, notice_text, is_active)
      VALUES (?, ?, ?, ?, ?, 1)`).run('USA', '215.526.1800', 'Aestheticalillc@gmail.com', '4647 Stenton Ave, Philadelphia, PA', 'Please give 48hr turn around')
  }
  const hasEgyptProfile = sqlite.prepare("SELECT id FROM contact_profiles WHERE lower(label) LIKE '%egypt%' OR lower(address) LIKE '%cairo%'").get()
  if (!hasEgyptProfile) {
    sqlite.prepare(`INSERT INTO contact_profiles (label, phone, whatsapp, email, address, notice_text, is_active)
      VALUES (?, ?, ?, ?, ?, ?, 1)`).run('Egypt', '+20 104 145 0849', '+20 104 145 0849', 'Aestheticalillc@gmail.com', 'Cairo, Egypt · By appointment', 'Please give 48hr turn around')
  }
  const serviceCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM services').get() as { count: number }).count
  if (!serviceCount) {
    const insert = sqlite.prepare('INSERT INTO services (title, description, button_label, href, sort_order) VALUES (?, ?, ?, ?, ?)')
    insert.run('Henna Art', 'Intricate, hand-drawn adornment for your moments worth celebrating.', 'Explore henna', 'https://hayaatidesigns.com/', 0)
    insert.run('Rejuvenate', 'Make space to restore, renew, and feel like yourself again.', 'Book your visit', 'https://aestheticali.glossgenius.com/', 1)
  }
  const galleryCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM gallery_images').get() as { count: number }).count
  if (!galleryCount) {
    const insert = sqlite.prepare('INSERT INTO gallery_images (title, alt, image, sort_order) VALUES (?, ?, ?, ?)')
    insert.run('A slower kind of care', 'A therapist giving a relaxing shoulder massage in a sunlit spa room', '/images/spa-massage.png', 0)
    insert.run('A moment to restore', 'A licensed esthetician providing a gentle facial treatment', '/images/spa-facial.png', 1)
    insert.run('Your room to exhale', 'A peaceful spa treatment room with soft daylight and fresh towels', '/images/spa-room.png', 2)
  }
  const offerCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM offers').get() as { count: number }).count
  if (!offerCount) {
    const insert = sqlite.prepare('INSERT INTO offers (title, description, badge, href, sort_order) VALUES (?, ?, ?, ?, ?)')
    insert.run('Skin Care', 'Subscribe, give a gift, or purchase skin care.', 'Call to place order', null, 0)
    insert.run('Subscription', 'A little ritual, delivered regularly.', 'Coming soon', null, 1)
    insert.run('Gift Cards', 'Give someone you love a moment to exhale.', null, 'https://aestheticali.glossgenius.com/gift-cards', 2)
  }
  const priceCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM menu_prices').get() as { count: number }).count
  if (!priceCount) {
    const insert = sqlite.prepare(`INSERT INTO menu_prices (group_key, name, name_arabic, duration, duration_arabic, price, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
    const prices = [
      ['massage', 'Full Body', 'مساج الجسم بالكامل', '60 min', '٦٠ دقيقة', 1200, 0],
      ['massage', 'Back', 'مساج الظهر', '30 min', '٣٠ دقيقة', 700, 1],
      ['massage', 'Headache Relief', 'تخفيف الصداع', '30 min', '٣٠ دقيقة', 650, 2],
      ['massage', 'Pain Relief', 'تخفيف الألم', '60 min', '٦٠ دقيقة', 1500, 3],
      ['massage', 'Reflexology', 'ريفلكسولوجي', '30 min', '٣٠ دقيقة', 650, 4],
      ['waxing', 'Full Leg', 'الساق بالكامل', null, null, 600, 0],
      ['waxing', 'Half Leg', 'نصف الساق', null, null, 350, 1],
      ['waxing', 'Arms', 'الذراعان', null, null, 400, 2],
      ['waxing', 'Underarms', 'الإبطان', null, null, 200, 3],
      ['waxing', 'Mustache', 'الشارب', null, null, 100, 4],
      ['waxing', 'Back', 'الظهر', null, null, 400, 5],
      ['waxing', 'Signature Silky Smooth', 'سيغنتشر سيلكي سموز', null, null, 1000, 6],
    ] as const
    for (const price of prices) insert.run(...price)
  }

  const branchCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM branches').get() as { count: number }).count
  if (!branchCount) {
    const getSetting = (key: string, fallback: string) =>
      (sqlite.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined)?.value ?? fallback
    const insertBranch = sqlite.prepare(`INSERT INTO branches (
      slug, name, city, city_arabic, region, region_arabic, country_label, country_label_arabic,
      address, phone, image, is_open, closed_note, avail_days, avail_start, avail_end, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)

    insertBranch.run(
      'usa',
      'Philadelphia, USA',
      'Philadelphia',
      'فيلادلفيا',
      'Pennsylvania · United States',
      'بنسلفانيا · الولايات المتحدة',
      'UNITED STATES',
      'الولايات المتحدة',
      '4647 Stenton Ave, Philadelphia, PA',
      '215.526.1800',
      getSetting('philadelphia_image', '/images/philadelphia-location.png'),
      getSetting('branch_usa_open', 'true') !== 'false' ? 1 : 0,
      getSetting('branch_usa_closed_note', 'Temporarily closed — please book with our Cairo branch or check back soon.'),
      getSetting('avail_usa_days', '1,2,3,4,5,6'),
      getSetting('avail_usa_start', '10:00'),
      getSetting('avail_usa_end', '18:00'),
      0
    )
    insertBranch.run(
      'egypt',
      'Cairo, Egypt',
      'Cairo',
      'القاهرة',
      'Egypt',
      'مصر',
      'EGYPT',
      'مصر',
      'Cairo, Egypt · By appointment',
      '+20 104 145 0849',
      getSetting('cairo_image', '/images/cairo-location.png'),
      getSetting('branch_egypt_open', 'true') !== 'false' ? 1 : 0,
      getSetting('branch_egypt_closed_note', 'Temporarily closed — please book with our Philadelphia branch or check back soon.'),
      getSetting('avail_egypt_days', '0,1,2,3,4,6'),
      getSetting('avail_egypt_start', '10:00'),
      getSetting('avail_egypt_end', '20:00'),
      1
    )
  }

  const adminCount = (sqlite.prepare('SELECT COUNT(*) AS count FROM admin_users').get() as { count: number }).count
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const envPass = process.env.ADMIN_PASSWORD
  if (!adminCount && envEmail && envPass && envPass.length >= 12) {
    const hash = bcrypt.hashSync(envPass, 10)
    sqlite.prepare('INSERT OR IGNORE INTO admin_users (email, password_hash) VALUES (?, ?)').run(envEmail, hash)
  }
}

migrate()
