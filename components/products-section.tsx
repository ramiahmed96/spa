'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { LaravelCategory, LaravelProduct } from '@/lib/laravel-api'
import { useCart } from './cart-provider'

export function ProductsSection({
  isArabic,
  products,
  categories,
}: {
  isArabic: boolean
  products: LaravelProduct[]
  categories: LaravelCategory[]
}) {
  const { addItem, currency, setCurrency, openCart, totalCount } = useCart()
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [justAddedId, setJustAddedId] = useState<number | null>(null)

  const activeCategories = useMemo(
    () => categories.filter((c) => Boolean(c.active)),
    [categories]
  )

  const filtered = useMemo(() => {
    if (selectedCategory === 'ALL') return products
    const chosen = activeCategories.find((c) => c.name === selectedCategory)
    return products.filter(
      (p) =>
        p.category === selectedCategory ||
        (chosen?.name_arabic && p.category_arabic === chosen.name_arabic)
    )
  }, [products, selectedCategory, activeCategories])

  if (!products.length) return null

  function handleAdd(product: LaravelProduct) {
    addItem(product, 1)
    setJustAddedId(product.id)
    setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr))
    }, 1400)
  }

  return (
    <section className="products-section section-wrap" id="products" aria-labelledby="products-title">
      <div className="section-label">
        <span>{isArabic ? 'منتجات العناية بالبشرة' : 'CLINICAL BOTANICAL SKINCARE'}</span>
        <span>{isArabic ? '03 / متجر السبا' : '03 / BOTANICAL SKINCARE'}</span>
      </div>

      <div className="section-heading">
        <div>
          <p className="eyebrow">{isArabic ? 'روتينكِ اليومي في المنزل' : 'TAKE THE GLOW HOME'}</p>
          <h2 id="products-title" className="editable-copy-heading">
            {isArabic ? (
              <>
                منتجات مختارة<br />
                <em>لبشرة متجددة.</em>
              </>
            ) : (
              <>
                Aesthetician-picked<br />
                <em>botanical skincare.</em>
              </>
            )}
          </h2>
        </div>

        <div className="products-toolbar">
          <div className="currency-toggle" role="group" aria-label={isArabic ? 'العملة' : 'Currency'}>
            <button type="button" className={currency === 'EGP' ? 'is-active' : ''} onClick={() => setCurrency('EGP')}>
              EGP
            </button>
            <button type="button" className={currency === 'USD' ? 'is-active' : ''} onClick={() => setCurrency('USD')}>
              USD
            </button>
          </div>
          <button type="button" className="button button-dark" onClick={openCart}>
            {isArabic ? `سلة التسوق (${totalCount})` : `View Bag (${totalCount})`}
          </button>
        </div>
      </div>

      <div className="products-filter-row" role="tablist" aria-label={isArabic ? 'تصنيف المنتجات' : 'Product categories'}>
        <button
          type="button"
          className={`products-filter-pill ${selectedCategory === 'ALL' ? 'is-active' : ''}`}
          onClick={() => setSelectedCategory('ALL')}
        >
          {isArabic ? 'الكل' : 'All Products'}
        </button>
        {activeCategories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`products-filter-pill ${selectedCategory === cat.name ? 'is-active' : ''}`}
            onClick={() => setSelectedCategory(cat.name)}
          >
            {isArabic ? cat.name_arabic || cat.name : cat.name}
          </button>
        ))}
      </div>

      <div className="products-grid">
        {filtered.map((product) => {
          const price = currency === 'USD' ? `$${product.price_usd}` : `${Number(product.price_egp).toLocaleString()} EGP`
          const title = isArabic && product.name_arabic ? product.name_arabic : product.name
          const desc =
            isArabic && product.short_description_arabic
              ? product.short_description_arabic
              : product.short_description || product.description
          const matchedCat = activeCategories.find((c) => c.name === product.category)
          const catLabel = isArabic
            ? matchedCat?.name_arabic || product.category_arabic || product.category
            : matchedCat?.name || product.category
          const isAdded = justAddedId === product.id

          return (
            <article className="product-card" key={product.id}>
              <Link href={`/products/${product.slug}${isArabic ? '?lang=ar' : ''}`} className="product-card-media">
                <img src={product.image || '/images/spa-facial.png'} alt={title} className="product-card-img" />
                <span className="product-card-cat">{catLabel}</span>
              </Link>
              <div className="product-card-body">
                <div className="product-card-meta">
                  <span>{product.size || '100 ml'}</span>
                  <strong>{price}</strong>
                </div>
                <h3>
                  <Link href={`/products/${product.slug}${isArabic ? '?lang=ar' : ''}`}>{title}</Link>
                </h3>
                <p>{desc}</p>
                <div className="product-card-actions">
                  <Link href={`/products/${product.slug}${isArabic ? '?lang=ar' : ''}`} className="product-details-link">
                    {isArabic ? 'التفاصيل' : 'Details'}
                  </Link>
                  <button
                    type="button"
                    className="button button-dark product-add-btn"
                    onClick={() => handleAdd(product)}
                    disabled={product.stock <= 0}
                  >
                    {product.stock <= 0
                      ? isArabic
                        ? 'نفذت الكمية'
                        : 'Out of stock'
                      : isAdded
                        ? isArabic
                          ? 'تمت الإضافة ✓'
                          : 'Added ✓'
                        : isArabic
                          ? 'أضيفي للسلة'
                          : 'Add to Bag'}
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
