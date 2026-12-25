'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { LaravelProduct } from '@/lib/laravel-api'
import { placeProductOrderAction } from '@/app/shop-actions'

export type CartItem = {
  productId: number
  slug: string
  name: string
  nameArabic?: string
  size?: string
  image: string
  priceEgp: number
  priceUsd: number
  quantity: number
}

type CartContextValue = {
  items: CartItem[]
  currency: 'EGP' | 'USD'
  setCurrency: (c: 'EGP' | 'USD') => void
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addItem: (product: LaravelProduct, quantity?: number) => void
  updateQty: (productId: number, quantity: number) => void
  removeItem: (productId: number) => void
  clearCart: () => void
  totalCount: number
  totalAmount: number
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = 'renee_spa_cart_v1'

export type ShopConfig = {
  taxEnabled: boolean
  taxRate: number
  shippingEgp: number
  shippingUsd: number
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}

export function CartProvider({
  children,
  shopConfig = { taxEnabled: false, taxRate: 0, shippingEgp: 0, shippingUsd: 0 },
}: {
  children: React.ReactNode
  shopConfig?: ShopConfig
}) {
  const [items, setItems] = useState<CartItem[]>([])
  const [currency, setCurrency] = useState<'EGP' | 'USD'>('EGP')
  const [isOpen, setIsOpen] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  // Checkout form state
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [city, setCity] = useState('Cairo')
  const [shippingAddress, setShippingAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [orderSuccess, setOrderSuccess] = useState<{ orderNumber: string; total: number; currency: string } | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed.items)) setItems(parsed.items)
        if (parsed.currency === 'USD' || parsed.currency === 'EGP') setCurrency(parsed.currency)
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, currency }))
    } catch {
      // ignore storage errors
    }
  }, [items, currency, hydrated])

  const addItem = (product: LaravelProduct, quantity = 1) => {
    setOrderSuccess(null)
    setOrderError(null)
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id)
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: Math.min(50, i.quantity + quantity) } : i
        )
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          nameArabic: product.name_arabic,
          size: product.size,
          image: product.image || '/images/spa-facial.png',
          priceEgp: Number(product.price_egp) || 0,
          priceUsd: Number(product.price_usd) || 0,
          quantity: Math.max(1, quantity),
        },
      ]
    })
  }

  const updateQty = (productId: number, quantity: number) => {
    if (quantity <= 0) {
      setItems((prev) => prev.filter((i) => i.productId !== productId))
      return
    }
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(50, quantity) } : i))
    )
  }

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId))
  }

  const clearCart = () => setItems([])

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items])
  const subtotalAmount = useMemo(
    () => items.reduce((sum, i) => sum + (currency === 'USD' ? i.priceUsd : i.priceEgp) * i.quantity, 0),
    [items, currency]
  )
  const taxAmount = useMemo(
    () => (shopConfig.taxEnabled && shopConfig.taxRate > 0 ? Math.round(subtotalAmount * (shopConfig.taxRate / 100)) : 0),
    [subtotalAmount, shopConfig.taxEnabled, shopConfig.taxRate]
  )
  const shippingAmount = useMemo(
    () => (subtotalAmount > 0 ? (currency === 'USD' ? shopConfig.shippingUsd : shopConfig.shippingEgp) : 0),
    [subtotalAmount, currency, shopConfig.shippingEgp, shopConfig.shippingUsd]
  )
  const totalAmount = subtotalAmount + taxAmount + shippingAmount

  const formatMoney = (amount: number) => (currency === 'USD' ? `$${amount}` : `${amount.toLocaleString()} EGP`)

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault()
    if (!items.length) return
    setSubmitting(true)
    setOrderError(null)
    setOrderSuccess(null)

    const result = await placeProductOrderAction({
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      city,
      shipping_address: shippingAddress,
      currency,
      notes,
      items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    })

    setSubmitting(false)
    if (!result.ok) {
      setOrderError(result.error || 'Unable to place order.')
      return
    }

    setOrderSuccess({
      orderNumber: result.orderNumber || 'CONFIRMED',
      total: result.totalAmount ?? totalAmount,
      currency: result.currency || currency,
    })
    setItems([])
    setNotes('')
  }

  return (
    <CartContext.Provider
      value={{
        items,
        currency,
        setCurrency,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQty,
        removeItem,
        clearCart,
        totalCount,
        totalAmount,
      }}
    >
      {children}

      {/* Floating Cart Button */}
      <button
        type="button"
        className="floating-cart-btn"
        onClick={() => setIsOpen(true)}
        aria-label={`Open shopping cart (${totalCount} items)`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
        <span>Bag</span>
        {totalCount > 0 && <span className="floating-cart-badge">{totalCount}</span>}
      </button>

      {/* Slide-over Cart & Checkout Drawer */}
      {isOpen && (
        <div className="cart-backdrop" role="dialog" aria-modal="true" aria-label="Shopping bag and checkout">
          <div className="cart-drawer">
            <div className="cart-drawer-header">
              <div>
                <p className="eyebrow" style={{ marginBottom: 4 }}>Renee Niuvell Apothecary</p>
                <h3>Your Bag ({totalCount})</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="currency-toggle" role="group" aria-label="Currency">
                  <button
                    type="button"
                    className={currency === 'EGP' ? 'is-active' : ''}
                    onClick={() => setCurrency('EGP')}
                  >
                    EGP
                  </button>
                  <button
                    type="button"
                    className={currency === 'USD' ? 'is-active' : ''}
                    onClick={() => setCurrency('USD')}
                  >
                    USD
                  </button>
                </div>
                <button type="button" className="cart-close-btn" onClick={() => setIsOpen(false)} aria-label="Close bag">
                  ✕
                </button>
              </div>
            </div>

            <div className="cart-drawer-body">
              {orderSuccess && (
                <div className="cart-alert cart-alert-success">
                  <strong>Order Confirmed · {orderSuccess.orderNumber}</strong>
                  <p>
                    Thank you! Your order ({orderSuccess.currency === 'USD' ? `$${orderSuccess.total}` : `${orderSuccess.total.toLocaleString()} EGP`}) has been received and saved.
                  </p>
                  <div style={{ marginTop: 10, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <a
                      href={`/track-order?order=${encodeURIComponent(orderSuccess.orderNumber)}`}
                      className="button button-small button-dark"
                      onClick={() => setIsOpen(false)}
                    >
                      Track Order →
                    </a>
                    <a href="/account" className="button button-small button-outline" onClick={() => setIsOpen(false)}>
                      My Orders
                    </a>
                  </div>
                </div>
              )}

              {orderError && (
                <div className="cart-alert cart-alert-error">
                  <strong>Order not placed</strong>
                  <p>{orderError}</p>
                </div>
              )}

              {items.length === 0 ? (
                <div className="cart-empty">
                  <p>Your spa bag is currently empty.</p>
                  <a href="#products" className="button button-dark" onClick={() => setIsOpen(false)}>
                    Explore Skincare →
                  </a>
                </div>
              ) : (
                <>
                  <ul className="cart-items-list">
                    {items.map((item) => {
                      const unit = currency === 'USD' ? item.priceUsd : item.priceEgp
                      return (
                        <li key={item.productId} className="cart-item">
                          <img src={item.image} alt={item.name} className="cart-item-img" />
                          <div className="cart-item-info">
                            <div className="cart-item-title">{item.name}</div>
                            {item.size && <div className="cart-item-meta">{item.size}</div>}
                            <div className="cart-item-price">{formatMoney(unit * item.quantity)}</div>
                            <div className="cart-item-controls">
                              <button type="button" onClick={() => updateQty(item.productId, item.quantity - 1)} aria-label="Decrease quantity">
                                −
                              </button>
                              <span>{item.quantity}</span>
                              <button type="button" onClick={() => updateQty(item.productId, item.quantity + 1)} aria-label="Increase quantity">
                                +
                              </button>
                              <button type="button" className="cart-item-remove" onClick={() => removeItem(item.productId)}>
                                Remove
                              </button>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>

                  <div className="cart-total-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--muted)' }}>
                      <span>Subtotal</span>
                      <span>{formatMoney(subtotalAmount)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--muted)' }}>
                      <span>Shipping</span>
                      <span>{shippingAmount > 0 ? formatMoney(shippingAmount) : 'Free'}</span>
                    </div>
                    {shopConfig.taxEnabled && shopConfig.taxRate > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: 'var(--muted)' }}>
                        <span>Tax ({shopConfig.taxRate}%)</span>
                        <span>{formatMoney(taxAmount)}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                      <span>Order Total</span>
                      <strong>{formatMoney(totalAmount)}</strong>
                    </div>
                  </div>

                  <form onSubmit={handleCheckout} className="cart-checkout-form">
                    <h4>Delivery Details</h4>
                    <label>
                      <span>Full Name *</span>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </label>
                    <div className="cart-form-row">
                      <label>
                        <span>Phone / WhatsApp *</span>
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+20 10... or +1 ..."
                        />
                      </label>
                      <label>
                        <span>City</span>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Cairo / Philadelphia"
                        />
                      </label>
                    </div>
                    <label>
                      <span>Email (optional)</span>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </label>
                    <label>
                      <span>Shipping Address *</span>
                      <input
                        type="text"
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="Street, building, apartment"
                      />
                    </label>
                    <label>
                      <span>Order Notes (optional)</span>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Preferred delivery window or gift note"
                      />
                    </label>
                    <button type="submit" className="button button-dark cart-submit-btn" disabled={submitting}>
                      {submitting ? 'Placing order…' : `Place Order · ${formatMoney(totalAmount)}`}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </CartContext.Provider>
  )
}
