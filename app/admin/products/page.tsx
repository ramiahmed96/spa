import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi, type LaravelCategory, type LaravelProduct } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { AdminPagination, paginateSlice } from '@/components/admin-pagination'
import { isAdmin } from '../actions'
import {
  addProductAction,
  deleteProductAction,
  saveShopTaxShippingAction,
  toggleProductStatusAction,
  updateProductAction,
} from './actions'

export const dynamic = 'force-dynamic'

const IMAGE_CHOICES = [
  '/images/products/green-tea-citrus-cleanser.jpg',
  '/images/products/cucumber-hydration-toner.jpg',
  '/images/products/vitamin-c-green-tea-serum.jpg',
  '/images/products/ageless-skin-hydrating-serum.jpg',
  '/images/products/cacteen-balancing-moisturizer.jpg',
  '/images/products/light-aloe-moisturizer.jpg',
  '/images/spa-facial.png',
  '/images/aestheticali-greenhouse.jpg',
  '/images/spa-room.png',
]

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; page?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const dashboard = await laravelApi.getAdminDashboard()
  const products = (Array.isArray(dashboard?.products) ? dashboard.products : []) as LaravelProduct[]
  const { paged: pagedProducts, page, totalPages, totalItems } = paginateSlice(products, params.page, 8)
  const categories = (Array.isArray(dashboard?.categories) ? dashboard.categories : []) as LaravelCategory[]
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const savedLabels: Record<string, string> = {
    added: 'Product added to the shop.',
    updated: 'All product fields saved.',
    activated: 'Product is now ACTIVE on the live shop.',
    stopped: 'Product is now STOPPED and hidden from customers.',
    deleted: 'Product deleted.',
    'tax-shipping': 'Tax & shipping settings saved.',
  }

  const remoteSettings = (dashboard?.settings && typeof dashboard.settings === 'object'
    ? dashboard.settings
    : {}) as Record<string, string>
  const taxEnabled = remoteSettings.tax_enabled === 'true'
  const taxRate = remoteSettings.tax_rate ?? '14'
  const shippingEgp = remoteSettings.shipping_egp ?? '0'
  const shippingUsd = remoteSettings.shipping_usd ?? '0'

  return (
    <AdminShell
      active="products"
      eyebrow="SPA APOTHECARY"
      title="Products"
      subtitle="Add, edit all English & Arabic fields, upload photos, stop/activate, or delete skincare products."
      newBookingsCount={newCount}
    >
      {params.saved && savedLabels[params.saved] && (
        <p className="price-saved-message admin-banner" role="status">
          {savedLabels[params.saved]}
        </p>
      )}
      {params.error && (
        <p className="form-error admin-banner" role="alert">
          {params.error}
        </p>
      )}
      {!dashboard && (
        <p className="form-error admin-banner" role="alert">
          Could not load products from Laravel API. Make sure Laravel is running and LARAVEL_API_TOKEN matches SPA_ADMIN_TOKEN.
        </p>
      )}

      <datalist id="spa-product-images">
        {IMAGE_CHOICES.map((img) => (
          <option key={img} value={img} />
        ))}
      </datalist>
      <datalist id="spa-product-categories">
        {categories.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>
      <datalist id="spa-product-categories-ar">
        {categories.map((c) => (
          <option key={`ar-${c.id}`} value={c.name_arabic || c.name} />
        ))}
      </datalist>

      <section className="admin-panel" id="tax-shipping-panel" style={{ marginBottom: 22 }}>
        <div className="panel-title">
          <div>
            <p className="eyebrow">CHECKOUT FEES</p>
            <h2>Tax &amp; Shipping</h2>
          </div>
          <span className="status-pill">{taxEnabled ? `TAX ${taxRate}% ON` : 'NO TAX'}</span>
        </div>
        <p>Choose whether product orders include tax, and set flat shipping fees in EGP and USD (enter 0 for free shipping).</p>
        <form action={saveShopTaxShippingAction} className="admin-form">
          <div className="admin-inline-fields">
            <label>
              Apply Tax?
              <select name="tax_enabled" defaultValue={taxEnabled ? 'true' : 'false'}>
                <option value="false">No Tax (0%)</option>
                <option value="true">Yes — Apply Tax</option>
              </select>
            </label>
            <label>
              Tax Rate (%)
              <input name="tax_rate" type="number" step="0.5" min={0} max={100} defaultValue={taxRate} />
            </label>
            <label>
              Shipping Fee (EGP)
              <input name="shipping_egp" type="number" min={0} defaultValue={shippingEgp} />
            </label>
            <label>
              Shipping Fee (USD)
              <input name="shipping_usd" type="number" min={0} defaultValue={shippingUsd} />
            </label>
          </div>
          <button className="button button-small button-dark" type="submit">
            Save Tax &amp; Shipping
          </button>
        </form>
      </section>

      <section className="admin-panel" id="products-panel">
        <div className="panel-title">
          <div>
            <p className="eyebrow">SHOP CATALOG</p>
            <h2>All Products</h2>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="count-pill">{products.length} products</span>
            <a className="button button-small button-outline" href="/admin/orders">
              View Orders →
            </a>
          </div>
        </div>
        <p>
          Edit any English or Arabic product details, pricing, stock, photo, or click <strong>Stop</strong> to pause a product without deleting it.
        </p>

        <details className="add-profile" style={{ marginBottom: 20 }}>
          <summary>+ Add a new product</summary>
          <form action={addProductAction} className="admin-form profile-form">
            <div className="admin-inline-fields">
              <label>
                Product name (EN)
                <input name="name" required maxLength={140} placeholder="Green Tea Citrus Cleanser" />
              </label>
              <label>
                Product name (AR)
                <input name="name_arabic" maxLength={140} placeholder="غسول الشاي الأخضر" />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Category (EN)
                <input name="category" list="spa-product-categories" defaultValue={categories[0]?.name || 'Skincare'} maxLength={80} />
              </label>
              <label>
                Category (AR)
                <input name="category_arabic" list="spa-product-categories-ar" defaultValue={categories[0]?.name_arabic || 'العناية بالبشرة'} maxLength={80} />
              </label>
              <label>
                Size
                <input name="size" defaultValue="100 ml / 3.3 oz" maxLength={60} />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Price (EGP)
                <input name="price_egp" type="number" min={0} required defaultValue={1200} />
              </label>
              <label>
                Price (USD)
                <input name="price_usd" type="number" min={0} required defaultValue={35} />
              </label>
              <label>
                Stock
                <input name="stock" type="number" min={0} required defaultValue={25} />
              </label>
              <label>
                Sort order
                <input name="sort_order" type="number" defaultValue={products.length + 1} />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Image path / URL
                <input name="image" list="spa-product-images" defaultValue="/images/spa-facial.png" />
              </label>
              <label>
                Or upload photo (max 2 MB)
                <input name="image_file" type="file" accept="image/*" />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Short description (EN)
                <input name="short_description" maxLength={280} placeholder="Short summary shown on product card" />
              </label>
              <label>
                Short description (AR)
                <input name="short_description_arabic" maxLength={280} placeholder="وصف مختصر يظهر على البطاقة" />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Full description (EN)
                <textarea name="description" required rows={3} maxLength={4000} />
              </label>
              <label>
                Full description (AR)
                <textarea name="description_arabic" rows={3} maxLength={4000} />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                Key ingredients
                <input name="ingredients" maxLength={2000} placeholder="Green Tea, Hyaluronic Acid, Vitamin E" />
              </label>
              <label>
                How to use
                <input name="how_to_use" maxLength={2000} placeholder="Apply morning and evening..." />
              </label>
            </div>
            <div className="admin-inline-fields">
              <label>
                SEO Meta Title
                <input name="meta_title" maxLength={180} placeholder="Product Name | Renee Niuvell Spa" />
              </label>
              <label>
                SEO Meta Keywords (comma-separated)
                <input name="meta_keywords" maxLength={500} placeholder="green tea cleanser, botanical skincare, Cairo spa" />
              </label>
            </div>
            <label>
              SEO Meta Description
              <input name="meta_description" maxLength={320} placeholder="Short search engine snippet for Google..." />
            </label>
            <button className="button button-dark" type="submit">
              Add product
            </button>
          </form>
        </details>

        <div className="crud-list">
          {pagedProducts.map((product) => {
            const isActive = Boolean(product.active)
            return (
              <div className="crud-card" key={product.id}>
                <div className="crud-card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <img
                      src={product.image || '/images/spa-facial.png'}
                      alt={product.name}
                      style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div>
                      <strong>{product.name}</strong>
                      <div style={{ fontSize: 12, opacity: 0.75 }}>
                        {product.category} · {product.size} · {product.price_egp} EGP / ${product.price_usd} · Stock: {product.stock}
                      </div>
                    </div>
                  </div>
                  <div className="crud-card-badges">
                    <span className="status-pill">{isActive ? 'ACTIVE' : 'STOPPED'}</span>
                    <form action={toggleProductStatusAction}>
                      <input type="hidden" name="id" value={product.id} />
                      <input type="hidden" name="active" value={String(!isActive)} />
                      <button className="button button-small button-outline" type="submit">
                        {isActive ? 'Stop' : 'Activate'}
                      </button>
                    </form>
                    <form action={deleteProductAction}>
                      <input type="hidden" name="id" value={product.id} />
                      <button className="button button-small button-outline" type="submit">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>

                <form action={updateProductAction} className="admin-form">
                  <input type="hidden" name="id" value={product.id} />
                  <div className="admin-inline-fields">
                    <label>
                      Name (EN)
                      <input name="name" defaultValue={product.name} required maxLength={140} />
                    </label>
                    <label>
                      Name (AR)
                      <input name="name_arabic" defaultValue={product.name_arabic || ''} maxLength={140} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Category (EN)
                      <input name="category" list="spa-product-categories" defaultValue={product.category} maxLength={80} />
                    </label>
                    <label>
                      Category (AR)
                      <input name="category_arabic" list="spa-product-categories-ar" defaultValue={product.category_arabic || ''} maxLength={80} />
                    </label>
                    <label>
                      Size
                      <input name="size" defaultValue={product.size || ''} maxLength={60} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Price (EGP)
                      <input name="price_egp" type="number" min={0} defaultValue={product.price_egp} required />
                    </label>
                    <label>
                      Price (USD)
                      <input name="price_usd" type="number" min={0} defaultValue={product.price_usd} required />
                    </label>
                    <label>
                      Stock
                      <input name="stock" type="number" min={0} defaultValue={product.stock} required />
                    </label>
                    <label>
                      Sort order
                      <input name="sort_order" type="number" defaultValue={product.sort_order ?? 0} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Image path / URL
                      <input name="image" list="spa-product-images" defaultValue={product.image} />
                    </label>
                    <label>
                      Replace with uploaded photo (max 2 MB)
                      <input name="image_file" type="file" accept="image/*" />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Short description (EN)
                      <input name="short_description" defaultValue={product.short_description || ''} maxLength={280} />
                    </label>
                    <label>
                      Short description (AR)
                      <input name="short_description_arabic" defaultValue={product.short_description_arabic || ''} maxLength={280} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Full description (EN)
                      <textarea name="description" defaultValue={product.description} rows={2} required maxLength={4000} />
                    </label>
                    <label>
                      Full description (AR)
                      <textarea name="description_arabic" defaultValue={product.description_arabic || ''} rows={2} maxLength={4000} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      Ingredients
                      <input name="ingredients" defaultValue={product.ingredients || ''} maxLength={2000} />
                    </label>
                    <label>
                      How to use
                      <input name="how_to_use" defaultValue={product.how_to_use || ''} maxLength={2000} />
                    </label>
                  </div>
                  <div className="admin-inline-fields">
                    <label>
                      SEO Meta Title
                      <input name="meta_title" defaultValue={product.meta_title || ''} maxLength={180} placeholder={`${product.name} | Renee Niuvell Spa`} />
                    </label>
                    <label>
                      SEO Meta Keywords
                      <input name="meta_keywords" defaultValue={product.meta_keywords || ''} maxLength={500} placeholder="skincare, botanical, spa" />
                    </label>
                  </div>
                  <label>
                    SEO Meta Description
                    <input name="meta_description" defaultValue={product.meta_description || ''} maxLength={320} placeholder="Search engine description..." />
                  </label>
                  <button className="button button-small button-dark" type="submit">
                    Save product
                  </button>
                </form>
              </div>
            )
          })}
        </div>
        <AdminPagination
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          perPage={8}
          basePath="/admin/products"
        />
      </section>
    </AdminShell>
  )
}
