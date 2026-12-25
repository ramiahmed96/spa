'use client'

import { useState } from 'react'
import type { LaravelProduct } from '@/lib/laravel-api'
import { useCart } from './cart-provider'

export function ProductDetailActions({ product, isArabic }: { product: LaravelProduct; isArabic: boolean }) {
  const { addItem, currency, setCurrency, openCart } = useCart()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)

  const price = currency === 'USD' ? `$${product.price_usd}` : `${Number(product.price_egp).toLocaleString()} EGP`

  function handleAdd() {
    addItem(product, qty)
    setAdded(true)
    setTimeout(() => setAdded(false), 1600)
  }

  return (
    <div className="product-detail-actions">
      <div className="product-detail-price-row">
        <strong className="product-detail-price">{price}</strong>
        <div className="currency-toggle" role="group" aria-label="Currency">
          <button type="button" className={currency === 'EGP' ? 'is-active' : ''} onClick={() => setCurrency('EGP')}>
            EGP
          </button>
          <button type="button" className={currency === 'USD' ? 'is-active' : ''} onClick={() => setCurrency('USD')}>
            USD
          </button>
        </div>
      </div>

      <div className="product-detail-controls">
        <div className="product-qty-picker" aria-label={isArabic ? 'الكمية' : 'Quantity'}>
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
            −
          </button>
          <span>{qty}</span>
          <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Increase quantity">
            +
          </button>
        </div>

        <button type="button" className="button button-dark" onClick={handleAdd} disabled={product.stock <= 0}>
          {product.stock <= 0
            ? isArabic
              ? 'غير متوفر'
              : 'Out of stock'
            : added
              ? isArabic
                ? 'تمت الإضافة ✓'
                : 'Added to Bag ✓'
              : isArabic
                ? 'أضيفي إلى السلة'
                : 'Add to Bag'}
        </button>

        <button type="button" className="button button-hero-ghost" onClick={openCart}>
          {isArabic ? 'إتمام الطلب' : 'Open Bag & Order'}
        </button>
      </div>
    </div>
  )
}
