import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, menuPrices, settings } from '@/lib/schema'
import { PriceEditor } from '@/components/admin-price-editor'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { isAdmin } from '../actions'

export const dynamic = 'force-dynamic'

export default async function AdminPricingPage({
  searchParams,
}: {
  searchParams: Promise<{ priceSaved?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const priceRows = db.select().from(menuPrices).orderBy(asc(menuPrices.groupKey), asc(menuPrices.sortOrder)).all()
  const egpPerUsdRaw = Number(db.select().from(settings).where(eq(settings.key, 'egp_per_usd')).get()?.value ?? '50')
  const egpPerUsd = Number.isFinite(egpPerUsdRaw) && egpPerUsdRaw > 0 ? egpPerUsdRaw : 50
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="pricing"
      eyebrow="MENU & CURRENCY"
      title="Pricing"
      subtitle="Manage your Massage & Waxing price list in EGP & USD and configure the EGP-to-USD exchange rate."
      newBookingsCount={newCount}
    >
      <PriceEditor prices={priceRows} saved={params.priceSaved === '1'} egpPerUsd={egpPerUsd} />
    </AdminShell>
  )
}
