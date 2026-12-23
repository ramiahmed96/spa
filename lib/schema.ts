import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

export const contactProfiles = sqliteTable('contact_profiles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  label: text('label').notNull(),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp'),
  email: text('email').notNull(),
  address: text('address').notNull(),
  noticeText: text('notice_text').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
})

export const services = sqliteTable('services', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  image: text('image'),
  buttonLabel: text('button_label').notNull(),
  href: text('href').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
})

export const offers = sqliteTable('offers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  badge: text('badge'),
  href: text('href'),
  sortOrder: integer('sort_order').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
})

export const galleryImages = sqliteTable('gallery_images', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  alt: text('alt').notNull(),
  image: text('image').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const bookingRequests = sqliteTable('booking_requests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  service: text('service').notNull(),
  location: text('location').notNull().default('Philadelphia, USA'),
  requestedDate: text('requested_date').notNull(),
  requestedTime: text('requested_time').notNull().default(''),
  message: text('message').notNull().default(''),
  clientId: integer('client_id'),
  status: text('status').notNull().default('new'),
  createdAt: text('created_at').notNull(),
})

export const adminUsers = sqliteTable('admin_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
})

export const loginAttempts = sqliteTable('login_attempts', {
  email: text('email').primaryKey(),
  failures: integer('failures').notNull().default(0),
  windowStartedAt: integer('window_started_at').notNull(),
})

export const menuPrices = sqliteTable('menu_prices', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  groupKey: text('group_key').notNull(),
  name: text('name').notNull(),
  nameArabic: text('name_arabic').notNull(),
  duration: text('duration'),
  durationArabic: text('duration_arabic'),
  price: integer('price').notNull(),
  priceUsd: integer('price_usd').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const blockedSlots = sqliteTable('blocked_slots', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  location: text('location').notNull(),
  date: text('date').notNull(),
  timeSlot: text('time_slot').notNull().default(''),
  reason: text('reason').notNull().default(''),
})

export const visitorLogs = sqliteTable('visitor_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ipAddress: text('ip_address').notNull().default('unknown'),
  path: text('path').notNull().default('/'),
  lang: text('lang').notNull().default('en'),
  country: text('country').notNull().default('Unknown'),
  city: text('city').notNull().default(''),
  referrer: text('referrer').notNull().default('Direct'),
  device: text('device').notNull().default('Desktop'),
  createdAt: text('created_at').notNull(),
})

export const branches = sqliteTable('branches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  cityArabic: text('city_arabic').notNull().default(''),
  region: text('region').notNull(),
  regionArabic: text('region_arabic').notNull().default(''),
  countryLabel: text('country_label').notNull().default(''),
  countryLabelArabic: text('country_label_arabic').notNull().default(''),
  address: text('address').notNull(),
  phone: text('phone').notNull().default(''),
  image: text('image').notNull().default('/images/cairo-location.png'),
  isOpen: integer('is_open', { mode: 'boolean' }).notNull().default(true),
  closedNote: text('closed_note').notNull().default('Temporarily closed — please book with another branch or check back soon.'),
  availDays: text('avail_days').notNull().default('0,1,2,3,4,5,6'),
  availStart: text('avail_start').notNull().default('10:00'),
  availEnd: text('avail_end').notNull().default('18:00'),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const clients = sqliteTable('clients', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  phone: text('phone').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull(),
})

export const clientLoginLogs = sqliteTable('client_login_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientId: integer('client_id'),
  email: text('email').notNull(),
  ipAddress: text('ip_address').notNull(),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull(),
})

export const blockedIps = sqliteTable('blocked_ips', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ipAddress: text('ip_address').notNull().unique(),
  reason: text('reason').notNull().default(''),
  createdAt: text('created_at').notNull(),
})

export const supportTickets = sqliteTable('support_tickets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  clientId: integer('client_id').notNull(),
  subject: text('subject').notNull(),
  category: text('category').notNull().default('Booking Issue'),
  status: text('status').notNull().default('open'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
})

export const ticketMessages = sqliteTable('ticket_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ticketId: integer('ticket_id').notNull(),
  senderRole: text('sender_role').notNull(),
  senderName: text('sender_name').notNull(),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
})

export const adminNotifications = sqliteTable('admin_notifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  href: text('href').notNull().default('/admin'),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
})
