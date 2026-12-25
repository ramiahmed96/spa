import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DEFAULT_PRODUCTS } from '@/lib/default-products'
import { laravelApi } from '@/lib/laravel-api'
import { ProductDetailActions } from '@/components/product-detail-actions'
import { RelatedProducts } from '@/components/related-products'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ lang?: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const sp = await searchParams
  const isArabic = sp.lang === 'ar'
  const remoteProduct = await laravelApi.getProduct(slug)
  const product = remoteProduct ?? DEFAULT_PRODUCTS.find((p) => p.slug === slug || String(p.id) === slug) ?? null
  if (!product) {
    return { title: 'Product Not Found | Renee Niuvell Spa' }
  }

  const name = isArabic && product.name_arabic ? product.name_arabic : product.name
  const title = product.meta_title?.trim() || `${name} | Renee Niuvell Spa`
  const description =
    product.meta_description?.trim() ||
    (isArabic && product.short_description_arabic ? product.short_description_arabic : product.short_description) ||
    product.description.slice(0, 160)
  const keywords = (product.meta_keywords || `${product.name}, ${product.category}, Renee Niuvell Spa, botanical skincare`)
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)

  return {
    title,
    description,
    keywords,
    openGraph: {
      title,
      description,
      type: 'website',
      images: product.image ? [{ url: product.image, alt: name }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: product.image ? [product.image] : undefined,
    },
  }
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ lang?: string }>
}) {
  const { slug } = await params
  const sp = await searchParams
  const isArabic = sp.lang === 'ar'

  const remoteProduct = await laravelApi.getProduct(slug)
  const product = remoteProduct ?? DEFAULT_PRODUCTS.find((p) => p.slug === slug || String(p.id) === slug) ?? null
  if (!product) {
    notFound()
  }

  const allProducts = (await laravelApi.getProducts()) ?? DEFAULT_PRODUCTS
  const otherProducts = allProducts.filter((p) => p.slug !== product.slug && p.id !== product.id && Boolean(p.active))
  for (let i = otherProducts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[otherProducts[i], otherProducts[j]] = [otherProducts[j], otherProducts[i]]
  }
  const randomProducts = otherProducts.slice(0, 3)

  const title = isArabic && product.name_arabic ? product.name_arabic : product.name
  const category = isArabic && product.category_arabic ? product.category_arabic : product.category
  const description = isArabic && product.description_arabic ? product.description_arabic : product.description

  return (
    <main className="product-detail-page" lang={isArabic ? 'ar' : 'en'} dir={isArabic ? 'rtl' : 'ltr'}>
      <header className="site-header">
        <Link className="brand" href={isArabic ? '/?lang=ar' : '/'}>
          <span className="brand-mark">R</span>
          <span>
            RENEE NIUVELL SPA<small>SPA · CAIRO · PHILADELPHIA</small>
          </span>
        </Link>
        <div className="header-actions">
          <Link className="language-switch" href={isArabic ? `/products/${product.slug}` : `/products/${product.slug}?lang=ar`}>
            {isArabic ? 'English' : 'العربية'}
          </Link>
          <Link className="button button-dark" href={isArabic ? '/?lang=ar#products' : '/#products'}>
            {isArabic ? 'العودة للمتجر' : '← Back to Shop'}
          </Link>
        </div>
      </header>

      <section className="product-detail-wrap section-wrap">
        <div className="product-detail-media">
          <img src={product.image || '/images/spa-facial.png'} alt={title} className="product-detail-img" />
        </div>

        <div className="product-detail-info">
          <p className="eyebrow">
            {category} {product.size ? `· ${product.size}` : ''}
          </p>
          <h1>{title}</h1>
          <p className="product-detail-desc">{description}</p>

          <ProductDetailActions product={product} isArabic={isArabic} />

          <div className="product-detail-specs">
            {product.ingredients && (
              <div className="product-spec-box">
                <h3>{isArabic ? 'المكونات الأساسية' : 'Key Botanical Ingredients'}</h3>
                <p>{product.ingredients}</p>
              </div>
            )}
            {product.how_to_use && (
              <div className="product-spec-box">
                <h3>{isArabic ? 'طريقة الاستخدام' : 'How to Use'}</h3>
                <p>{product.how_to_use}</p>
              </div>
            )}
            <div className="product-spec-box">
              <h3>{isArabic ? 'التوفر والتوصيل' : 'Availability'}</h3>
              <p>
                {product.stock > 0
                  ? isArabic
                    ? `متوفر في المخزون (${product.stock} قطعة) · توصيل في القاهرة وفيلادلفيا`
                    : `In stock (${product.stock} available) · Local delivery in Cairo & Philadelphia`
                  : isArabic
                    ? 'نفذت الكمية مؤقتاً'
                    : 'Currently out of stock'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <RelatedProducts products={randomProducts} isArabic={isArabic} />
    </main>
  )
}
