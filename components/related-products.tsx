'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { LaravelProduct } from '@/lib/laravel-api'
import { useCart } from './cart-provider'

export function RelatedProducts({
  products,
  isArabic,
}: {
  products: LaravelProduct[]
  isArabic: boolean
}) {
  const { addItem, currency } = useCart()
  const [justAddedId, setJustAddedId] = useState<number | null>(null)

  if (!products.length) return null

  function handleAdd(product: LaravelProduct) {
    addItem(product, 1)
    setJustAddedId(product.id)
    setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr))
    }, 1400)
  }

  return (
    <section className="section-wrap" style={{ paddingTop: 24, paddingBottom: 88 }} aria-labelledby="related-products-title">
      <div className="section-label">
        <span>{isArabic ? 'اكتشفي المزيد' : 'EXPLORE MORE'}</span>
        <span>{isArabic ? 'منتجات مقترحة' : 'YOU MAY ALSO LIKE'}</span>
      </div>
      <h2
        id="related-products-title"
        style={{
          fontFamily: 'var(--font-cormorant), Georgia, serif',
          fontSize: 'clamp(32px, 3.6vw, 44px)',
          fontWeight: 500,
          margin: '20px 0 24px',
          color: 'var(--plum)',
        }}
      >
        {isArabic ? 'منتجات أخرى قد تعجبكِ' : 'More from our botanical collection'}
      </h2>

      <div className="products-grid">
        {products.map((product) => {
          const price =
            currency === 'USD'
              ? `$${product.price_usd}`
              : `${Number(product.price_egp).toLocaleString()} EGP`
          const title = isArabic && product.name_arabic ? product.name_arabic : product.name
          const desc =
            isArabic && product.short_description_arabic
              ? product.short_description_arabic
              : product.short_description || product.description
          const catLabel = isArabic && product.category_arabic ? product.category_arabic : product.category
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
