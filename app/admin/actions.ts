'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { adminNotifications, adminUsers, blockedIps, blockedSlots, bookingRequests, branches, clients, contactProfiles, galleryImages, loginAttempts, menuPrices, offers, services, settings, supportTickets, ticketMessages, visitorLogs } from '@/lib/schema'
import { siteCopyFields, siteImageSlots } from '@/lib/site-copy'

const cookieName = 'aestheticali_session'
const maxImageBytes = 15 * 1024 * 1024
const extMimeMap: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
  ico: 'image/x-icon',
}

const secret = () => {
  const value = process.env.SESSION_SECRET
  if (!value || value.length < 32) throw new Error('SESSION_SECRET must be set to at least 32 characters.')
  return new TextEncoder().encode(value)
}

async function readUploadedImage(file: FormDataEntryValue | null): Promise<{ dataUrl?: string; error?: boolean }> {
  if (!(file instanceof File) || file.size === 0) {
    if (file && typeof file !== 'string') return { error: true }
    return {}
  }
  if (file.size > maxImageBytes) {
    return { error: true }
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const mimeType = file.type.startsWith('image/') ? file.type : extMimeMap[ext]
  if (!mimeType) {
    return { error: true }
  }
  const base64 = Buffer.from(await file.arrayBuffer()).toString('base64')
  return { dataUrl: `data:${mimeType};base64,${base64}` }
}

function revalidateAll() {
  revalidatePath('/')
  revalidatePath('/account')
  revalidatePath('/admin')
  revalidatePath('/admin/bookings')
  revalidatePath('/admin/availability')
  revalidatePath('/admin/visitors')
  revalidatePath('/admin/tickets')
  revalidatePath('/admin/clients')
  revalidatePath('/admin/notifications')
  revalidatePath('/admin/services')
  revalidatePath('/admin/media')
  revalidatePath('/admin/content')
  revalidatePath('/admin/locations')
}

function safeReturnTo(formData: FormData, fallback: string) {
  const raw = formData.get('returnTo')
  if (typeof raw === 'string' && raw.startsWith('/admin') && !raw.startsWith('//')) {
    return raw
  }
  return fallback
}

export async function isAdmin() {
  try {
    const token = (await cookies()).get(cookieName)?.value
    if (!token) return false
    const { payload } = await jwtVerify(token, secret())
    return payload.role === 'owner' && typeof payload.sub === 'string'
  } catch {
    return false
  }
}

export async function login(formData: FormData) {
  const parsed = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(128) }).safeParse({
    email: formData.get('email'), password: formData.get('password'),
  })
  if (!parsed.success) redirect('/admin?error=invalid')
  const email = parsed.data.email.toLowerCase()
  const now = Math.floor(Date.now() / 1000)
  const attempt = db.select().from(loginAttempts).where(eq(loginAttempts.email, email)).get()
  if (attempt && now - attempt.windowStartedAt < 900 && attempt.failures >= 5) redirect('/admin?error=invalid')
  const user = db.select().from(adminUsers).where(eq(adminUsers.email, email)).get()
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    const inWindow = attempt && now - attempt.windowStartedAt < 900
    const failures = inWindow ? attempt.failures + 1 : 1
    const windowStartedAt = inWindow ? attempt.windowStartedAt : now
    db.insert(loginAttempts).values({ email, failures, windowStartedAt }).onConflictDoUpdate({ target: loginAttempts.email, set: { failures, windowStartedAt } }).run()
    redirect('/admin?error=invalid')
  }
  db.delete(loginAttempts).where(eq(loginAttempts.email, email)).run()
  const token = await new SignJWT({ role: 'owner' }).setProtectedHeader({ alg: 'HS256' }).setSubject(String(user.id)).setIssuedAt().setExpirationTime('8h').sign(secret())
  ;(await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 8 * 60 * 60 })
  redirect('/admin')
}

export async function logout() {
  ;(await cookies()).delete(cookieName)
  redirect('/admin')
}

export async function activateProfile(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  const current = db.select().from(contactProfiles).where(eq(contactProfiles.id, id)).get()
  if (!current) return
  db.update(contactProfiles).set({ isActive: !current.isActive }).where(eq(contactProfiles.id, id)).run()
  revalidateAll()
  redirect('/admin/locations?saved=location#locations-panel')
}

export async function updateSettings(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const updates = siteCopyFields.map((field) => {
    const rawValue = formData.get(field.key)
    if (typeof rawValue !== 'string') return null
    const value = rawValue.trim()
    if ((!field.optional && !value) || value.length > 1200 || (field.key === 'hero_title' && value.length < 4)) return null
    return { key: field.key, value }
  })
  if (updates.some((update) => update === null)) return
  for (const update of updates) {
    if (!update) continue
    db.insert(settings).values({ key: update.key, value: update.value }).onConflictDoUpdate({ target: settings.key, set: { value: update.value } }).run()
  }
  revalidateAll()
  redirect(safeReturnTo(formData, '/admin/content?saved=copy'))
}

export async function updateSiteImage(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const key = String(formData.get('key') ?? '')
  const slot = siteImageSlots.find((item) => item.key === key)
  if (!slot) return

  if (formData.get('reset') === '1') {
    db.delete(settings).where(eq(settings.key, slot.key)).run()
    revalidateAll()
    redirect('/admin/media?saved=images#site-images')
  }

  const { dataUrl, error } = await readUploadedImage(formData.get('image'))
  if (error || !dataUrl) redirect('/admin/media?error=image#site-images')

  db.insert(settings).values({ key: slot.key, value: dataUrl }).onConflictDoUpdate({ target: settings.key, set: { value: dataUrl } }).run()
  revalidateAll()
  redirect('/admin/media?saved=images#site-images')
}

export async function addContactProfile(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    label: z.string().trim().min(2).max(40),
    phone: z.string().trim().min(5).max(30),
    whatsapp: z.string().trim().max(30).optional(),
    email: z.string().email().max(254),
    address: z.string().trim().min(5).max(250),
    noticeText: z.string().trim().max(200),
  }).safeParse({
    label: formData.get('label'),
    phone: formData.get('phone'),
    whatsapp: formData.get('whatsapp') || undefined,
    email: formData.get('email'),
    address: formData.get('address'),
    noticeText: formData.get('noticeText'),
  })
  if (!parsed.success) return
  db.insert(contactProfiles).values({ ...parsed.data, isActive: false }).run()
  revalidateAll()
  redirect('/admin/locations?saved=location#locations-panel')
}

export async function updateContactProfile(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    label: z.string().trim().min(2).max(40),
    phone: z.string().trim().min(5).max(30),
    whatsapp: z.string().trim().max(30).optional(),
    email: z.string().email().max(254),
    address: z.string().trim().min(5).max(250),
    noticeText: z.string().trim().max(200),
  }).safeParse({
    id: formData.get('id'),
    label: formData.get('label'),
    phone: formData.get('phone'),
    whatsapp: formData.get('whatsapp') || undefined,
    email: formData.get('email'),
    address: formData.get('address'),
    noticeText: formData.get('noticeText'),
  })
  if (!parsed.success) return
  const { id, ...data } = parsed.data
  db.update(contactProfiles).set(data).where(eq(contactProfiles.id, id)).run()
  revalidateAll()
  redirect('/admin/locations?saved=location#locations-panel')
}

export async function addService(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().min(5).max(240),
    buttonLabel: z.string().trim().min(2).max(40),
    href: z.string().trim().min(1).max(500),
  }).safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    buttonLabel: formData.get('buttonLabel'),
    href: formData.get('href'),
  })
  if (!parsed.success) return
  const maxOrder = db.select({ sortOrder: services.sortOrder }).from(services).all().reduce((max, service) => Math.max(max, service.sortOrder), -1)
  db.insert(services).values({ ...parsed.data, sortOrder: maxOrder + 1, active: true }).run()
  revalidateAll()
  redirect('/admin/services?saved=services#services-panel')
}

export async function updateService(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().min(5).max(240),
    buttonLabel: z.string().trim().min(2).max(40),
    href: z.string().trim().min(1).max(500),
  }).safeParse({
    id: formData.get('id'),
    title: formData.get('title'),
    description: formData.get('description'),
    buttonLabel: formData.get('buttonLabel'),
    href: formData.get('href'),
  })
  if (!parsed.success) return
  const { id, ...data } = parsed.data
  db.update(services).set(data).where(eq(services.id, id)).run()
  revalidateAll()
  redirect('/admin/services?saved=services#services-panel')
}

export async function toggleService(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const active = formData.get('active') === 'true'
  if (!Number.isInteger(id) || id < 1) return
  db.update(services).set({ active }).where(eq(services.id, id)).run()
  revalidateAll()
}

export async function deleteService(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(services).where(eq(services.id, id)).run()
  revalidateAll()
  redirect('/admin/services?saved=services#services-panel')
}

export async function addOffer(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().min(5).max(240),
    badge: z.string().trim().max(40).optional(),
    href: z.string().trim().max(500).optional(),
  }).safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    badge: formData.get('badge') || undefined,
    href: formData.get('href') || undefined,
  })
  if (!parsed.success) return
  const maxOrder = db.select({ sortOrder: offers.sortOrder }).from(offers).all().reduce((max, offer) => Math.max(max, offer.sortOrder), -1)
  db.insert(offers).values({ ...parsed.data, sortOrder: maxOrder + 1, active: true }).run()
  revalidateAll()
  redirect('/admin/services?saved=offers#offers-panel')
}

export async function updateOffer(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().min(5).max(240),
    badge: z.string().trim().max(40).optional(),
    href: z.string().trim().max(500).optional(),
  }).safeParse({
    id: formData.get('id'),
    title: formData.get('title'),
    description: formData.get('description'),
    badge: formData.get('badge') || undefined,
    href: formData.get('href') || undefined,
  })
  if (!parsed.success) return
  const { id, ...data } = parsed.data
  db.update(offers).set({
    title: data.title,
    description: data.description,
    badge: data.badge ?? null,
    href: data.href ?? null,
  }).where(eq(offers.id, id)).run()
  revalidateAll()
  redirect('/admin/services?saved=offers#offers-panel')
}

export async function toggleOffer(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const active = formData.get('active') === 'true'
  if (!Number.isInteger(id) || id < 1) return
  db.update(offers).set({ active }).where(eq(offers.id, id)).run()
  revalidateAll()
}

export async function deleteOffer(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(offers).where(eq(offers.id, id)).run()
  revalidateAll()
  redirect('/admin/services?saved=offers#offers-panel')
}

export async function addGalleryImage(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    title: z.string().trim().min(2).max(80),
    alt: z.string().trim().min(5).max(240),
  }).safeParse({ title: formData.get('title'), alt: formData.get('alt') })
  if (!parsed.success) return
  const { dataUrl, error } = await readUploadedImage(formData.get('image'))
  if (error || !dataUrl) redirect('/admin/media?error=image#gallery-panel')
  const maxOrder = db.select({ sortOrder: galleryImages.sortOrder }).from(galleryImages).all().reduce((max, photo) => Math.max(max, photo.sortOrder), -1)
  db.insert(galleryImages).values({ ...parsed.data, image: dataUrl, sortOrder: maxOrder + 1 }).run()
  revalidateAll()
  redirect('/admin/media?saved=gallery#gallery-panel')
}

export async function updateGalleryImage(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  const parsed = z.object({
    title: z.string().trim().min(2).max(80),
    alt: z.string().trim().min(5).max(240),
  }).safeParse({ title: formData.get('title'), alt: formData.get('alt') })
  if (!parsed.success) return

  const { dataUrl, error } = await readUploadedImage(formData.get('image'))
  if (error) redirect('/admin/media?error=image#gallery-panel')

  db.update(galleryImages).set({ ...parsed.data, ...(dataUrl ? { image: dataUrl } : {}) }).where(eq(galleryImages.id, id)).run()
  revalidateAll()
  redirect('/admin/media?saved=gallery#gallery-panel')
}

export async function deleteGalleryImage(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(galleryImages).where(eq(galleryImages.id, id)).run()
  revalidateAll()
  redirect('/admin/media?saved=gallery#gallery-panel')
}

export async function addMenuPrice(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    groupKey: z.enum(['massage', 'waxing']),
    name: z.string().trim().min(2).max(100),
    nameArabic: z.string().trim().min(2).max(100),
    duration: z.string().trim().max(40).optional(),
    durationArabic: z.string().trim().max(40).optional(),
    price: z.coerce.number().int().min(0).max(1_000_000),
    priceUsd: z.coerce.number().int().min(0).max(100_000),
  }).safeParse({
    groupKey: formData.get('groupKey'),
    name: formData.get('name'),
    nameArabic: formData.get('nameArabic') || formData.get('name'),
    duration: formData.get('duration') || undefined,
    durationArabic: formData.get('durationArabic') || undefined,
    price: formData.get('price'),
    priceUsd: formData.get('priceUsd'),
  })
  if (!parsed.success) return
  const maxOrder = db.select({ sortOrder: menuPrices.sortOrder }).from(menuPrices).all().reduce((max, item) => Math.max(max, item.sortOrder), -1)
  db.insert(menuPrices).values({
    groupKey: parsed.data.groupKey,
    name: parsed.data.name,
    nameArabic: parsed.data.nameArabic,
    duration: parsed.data.duration ?? null,
    durationArabic: parsed.data.durationArabic ?? null,
    price: parsed.data.price,
    priceUsd: parsed.data.priceUsd,
    sortOrder: maxOrder + 1,
  }).run()
  revalidateAll()
  redirect('/admin/services?priceSaved=1#price-management')
}

export async function updateMenuPrice(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    name: z.string().trim().min(2).max(100),
    nameArabic: z.string().trim().min(2).max(100),
    duration: z.string().trim().max(40).optional(),
    durationArabic: z.string().trim().max(40).optional(),
    price: z.coerce.number().int().min(0).max(1_000_000),
    priceUsd: z.coerce.number().int().min(0).max(100_000),
  }).safeParse({
    id: formData.get('id'),
    name: formData.get('name'),
    nameArabic: formData.get('nameArabic'),
    duration: formData.get('duration') || undefined,
    durationArabic: formData.get('durationArabic') || undefined,
    price: formData.get('price'),
    priceUsd: formData.get('priceUsd'),
  })
  if (!parsed.success) return
  const result = db.update(menuPrices).set({
    name: parsed.data.name,
    nameArabic: parsed.data.nameArabic,
    duration: parsed.data.duration ?? null,
    durationArabic: parsed.data.durationArabic ?? null,
    price: parsed.data.price,
    priceUsd: parsed.data.priceUsd,
  }).where(eq(menuPrices.id, parsed.data.id)).run()
  if (!result.changes) return
  revalidateAll()
  redirect('/admin/services?priceSaved=1#price-management')
}

export async function updateExchangeRate(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const rate = Number(formData.get('egpPerUsd'))
  if (!Number.isFinite(rate) || rate < 1 || rate > 500) return
  db.insert(settings).values({ key: 'egp_per_usd', value: String(Math.round(rate * 100) / 100) }).onConflictDoUpdate({ target: settings.key, set: { value: String(Math.round(rate * 100) / 100) } }).run()
  revalidateAll()
  redirect('/admin/services?priceSaved=1#price-management')
}

export async function deleteMenuPrice(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(menuPrices).where(eq(menuPrices.id, id)).run()
  revalidateAll()
  redirect('/admin/services?priceSaved=1#price-management')
}

export async function updateBookingStatus(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const status = formData.get('status')
  if (!Number.isInteger(id) || id < 1 || !['new', 'contacted', 'confirmed', 'closed'].includes(String(status))) return
  db.update(bookingRequests).set({ status: String(status) }).where(eq(bookingRequests.id, id)).run()
  revalidateAll()
  redirect(safeReturnTo(formData, '/admin/bookings'))
}

export async function deleteBookingRequest(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(bookingRequests).where(eq(bookingRequests.id, id)).run()
  revalidateAll()
  redirect(safeReturnTo(formData, '/admin/bookings?saved=deleted'))
}

export async function toggleBranch(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const open = formData.get('open') === 'true'
  if (!Number.isInteger(id) || id < 1) return
  db.update(branches).set({ isOpen: open }).where(eq(branches.id, id)).run()
  revalidateAll()
  redirect(safeReturnTo(formData, '/admin/locations?saved=branch#branches-panel'))
}

export async function addBranch(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    cityArabic: z.string().trim().max(80),
    region: z.string().trim().min(2).max(120),
    regionArabic: z.string().trim().max(120),
    countryLabel: z.string().trim().max(60),
    countryLabelArabic: z.string().trim().max(60),
    address: z.string().trim().min(2).max(240),
    phone: z.string().trim().max(40),
  }).safeParse({
    name: formData.get('name'),
    city: formData.get('city'),
    cityArabic: formData.get('cityArabic') || formData.get('city'),
    region: formData.get('region'),
    regionArabic: formData.get('regionArabic') || formData.get('region'),
    countryLabel: formData.get('countryLabel') || formData.get('region'),
    countryLabelArabic: formData.get('countryLabelArabic') || formData.get('regionArabic') || formData.get('region'),
    address: formData.get('address'),
    phone: formData.get('phone') ?? '',
  })
  if (!parsed.success) return

  const { dataUrl, error } = await readUploadedImage(formData.get('image'))
  if (error) redirect('/admin/locations?error=image#branches-panel')

  const baseSlug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'branch'
  const slug = `${baseSlug}-${Date.now().toString(36)}`
  const maxOrder = db.select({ sortOrder: branches.sortOrder }).from(branches).all().reduce((max, b) => Math.max(max, b.sortOrder), -1)

  db.insert(branches).values({
    slug,
    name: parsed.data.name,
    city: parsed.data.city,
    cityArabic: parsed.data.cityArabic,
    region: parsed.data.region,
    regionArabic: parsed.data.regionArabic,
    countryLabel: parsed.data.countryLabel.toUpperCase(),
    countryLabelArabic: parsed.data.countryLabelArabic,
    address: parsed.data.address,
    phone: parsed.data.phone,
    image: dataUrl ?? '/images/cairo-location.png',
    isOpen: true,
    sortOrder: maxOrder + 1,
  }).run()
  revalidateAll()
  redirect('/admin/locations?saved=branch#branches-panel')
}

export async function updateBranch(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    id: z.coerce.number().int().positive(),
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    cityArabic: z.string().trim().max(80),
    region: z.string().trim().min(2).max(120),
    regionArabic: z.string().trim().max(120),
    address: z.string().trim().min(2).max(240),
    phone: z.string().trim().max(40),
    closedNote: z.string().trim().max(240),
  }).safeParse({
    id: formData.get('id'),
    name: formData.get('name'),
    city: formData.get('city'),
    cityArabic: formData.get('cityArabic') || formData.get('city'),
    region: formData.get('region'),
    regionArabic: formData.get('regionArabic') || formData.get('region'),
    address: formData.get('address'),
    phone: formData.get('phone') ?? '',
    closedNote: formData.get('closedNote') ?? '',
  })
  if (!parsed.success) return

  const { dataUrl, error } = await readUploadedImage(formData.get('image'))
  if (error) redirect('/admin/locations?error=image#branches-panel')

  const { id, ...data } = parsed.data
  db.update(branches).set({
    ...data,
    ...(dataUrl ? { image: dataUrl } : {}),
  }).where(eq(branches.id, id)).run()
  revalidateAll()
  redirect('/admin/locations?saved=branch#branches-panel')
}

export async function deleteBranch(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(branches).where(eq(branches.id, id)).run()
  revalidateAll()
  redirect('/admin/locations?saved=branch#branches-panel')
}

export async function updateAvailabilitySchedule(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const slotMinutes = String(formData.get('slotMinutes') ?? '60')
  if (!['30', '45', '60', '90'].includes(slotMinutes)) return
  const hhmm = /^\d{2}:\d{2}$/

  const allBranches = db.select().from(branches).all()
  for (const branch of allBranches) {
    const days = formData.getAll(`days_${branch.id}`).map(String).filter((d) => /^[0-6]$/.test(d)).join(',')
    const start = String(formData.get(`start_${branch.id}`) ?? branch.availStart)
    const end = String(formData.get(`end_${branch.id}`) ?? branch.availEnd)
    if (!hhmm.test(start) || !hhmm.test(end)) continue
    db.update(branches).set({ availDays: days, availStart: start, availEnd: end }).where(eq(branches.id, branch.id)).run()
  }

  db.insert(settings).values({ key: 'avail_slot_minutes', value: slotMinutes }).onConflictDoUpdate({ target: settings.key, set: { value: slotMinutes } }).run()
  revalidateAll()
  redirect('/admin/availability?saved=schedule')
}

export async function addBlockedSlot(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const parsed = z.object({
    location: z.string().trim().min(2).max(120),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    timeSlot: z.string().regex(/^(\d{2}:\d{2})?$/),
    reason: z.string().trim().max(120),
  }).safeParse({
    location: formData.get('location'),
    date: formData.get('date'),
    timeSlot: formData.get('timeSlot') ?? '',
    reason: formData.get('reason') ?? '',
  })
  if (!parsed.success) return
  db.insert(blockedSlots).values(parsed.data).run()
  revalidateAll()
  redirect('/admin/availability?saved=blocked')
}

export async function deleteBlockedSlot(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(blockedSlots).where(eq(blockedSlots.id, id)).run()
  revalidateAll()
  redirect('/admin/availability?saved=blocked')
}

export async function clearVisitorLogs() {
  if (!(await isAdmin())) redirect('/admin')
  db.delete(visitorLogs).run()
  revalidateAll()
  redirect('/admin/visitors?saved=cleared')
}

export async function replyTicketAdmin(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const ticketId = Number(formData.get('ticketId'))
  const body = String(formData.get('body') ?? '').trim()
  if (!Number.isInteger(ticketId) || ticketId < 1 || !body || body.length > 2000) return
  const now = new Date().toISOString()
  db.insert(ticketMessages).values({
    ticketId,
    senderRole: 'owner',
    senderName: 'Owner',
    body,
    createdAt: now,
  }).run()
  db.update(supportTickets).set({ status: 'answered', updatedAt: now }).where(eq(supportTickets.id, ticketId)).run()
  revalidateAll()
  redirect('/admin/tickets?saved=reply')
}

export async function updateTicketStatusAdmin(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const ticketId = Number(formData.get('ticketId'))
  const status = String(formData.get('status') ?? '')
  if (!Number.isInteger(ticketId) || ticketId < 1 || !['open', 'answered', 'closed'].includes(status)) return
  db.update(supportTickets).set({ status, updatedAt: new Date().toISOString() }).where(eq(supportTickets.id, ticketId)).run()
  revalidateAll()
  redirect('/admin/tickets?saved=status')
}

export async function blockIpAddress(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const ipAddress = String(formData.get('ipAddress') ?? '').trim().slice(0, 64)
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 140)
  if (!ipAddress) return
  db.insert(blockedIps).values({
    ipAddress,
    reason,
    createdAt: new Date().toISOString(),
  }).onConflictDoUpdate({
    target: blockedIps.ipAddress,
    set: { reason },
  }).run()
  revalidateAll()
  redirect('/admin/tickets?saved=blocked#ip-security')
}

export async function unblockIpAddress(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(blockedIps).where(eq(blockedIps.id, id)).run()
  revalidateAll()
  redirect('/admin/tickets?saved=unblocked#ip-security')
}

export async function markNotificationRead(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.update(adminNotifications).set({ isRead: true }).where(eq(adminNotifications.id, id)).run()
  revalidateAll()
  redirect('/admin/notifications')
}

export async function markAllNotificationsRead() {
  if (!(await isAdmin())) redirect('/admin')
  db.update(adminNotifications).set({ isRead: true }).run()
  revalidateAll()
  redirect('/admin/notifications?saved=read')
}

export async function deleteClientAccount(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id < 1) return
  db.delete(clients).where(eq(clients.id, id)).run()
  revalidateAll()
  redirect('/admin/clients?saved=deleted')
}
