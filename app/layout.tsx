import { Analytics } from '@vercel/analytics/next'
import { Cormorant_Garamond, Noto_Sans_Arabic } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import { db } from '@/lib/db'
import { settings } from '@/lib/schema'
import { laravelApi } from '@/lib/laravel-api'
import { CartProvider } from '@/components/cart-provider'
import './globals.css'

const cormorant = Cormorant_Garamond({ subsets: ['latin'], variable: '--font-cormorant', weight: ['400', '500', '600'], style: ['normal', 'italic'], display: 'swap' })
const dmSans = Noto_Sans_Arabic({ subsets: ['arabic', 'latin'], variable: '--font-dm-sans', weight: ['400', '500', '600', '700'], display: 'swap' })

export const metadata: Metadata = {
  title: 'Renee Niuvell Spa | Cairo & Philadelphia',
  description: 'Find your feel-good at Renee Niuvell Spa in Cairo, Egypt or Philadelphia, USA. Explore treatments and request your appointment directly on our website.',
  openGraph: { title: 'Renee Niuvell Spa | Cairo & Philadelphia', description: 'Spa treatments, rejuvenation, waxing, massage, and henna in Cairo and Philadelphia. Request your visit directly on our website.', type: 'website' },
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
}

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#153d2b', width: 'device-width', initialScale: 1, userScalable: true }

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  let localMap: Record<string, string> = {}
  try {
    localMap = Object.fromEntries(db.select().from(settings).all().map((r) => [r.key, r.value]))
  } catch {
    localMap = {}
  }
  const remoteSite = await laravelApi.getFrontSite().catch(() => null)
  const merged = { ...localMap, ...(remoteSite?.settings ?? {}) }
  const shopConfig = {
    taxEnabled: merged.tax_enabled === 'true',
    taxRate: Math.max(0, Number(merged.tax_rate || 0)) || 0,
    shippingEgp: Math.max(0, Math.round(Number(merged.shipping_egp || 0))) || 0,
    shippingUsd: Math.max(0, Math.round(Number(merged.shipping_usd || 0))) || 0,
  }

  return (
    <html lang="en" className="bg-background" data-scroll-behavior="smooth">
      <body className={`${cormorant.variable} ${dmSans.variable} antialiased`}>
        <CartProvider shopConfig={shopConfig}>{children}</CartProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
