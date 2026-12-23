import type { menuPrices } from '@/lib/schema'
import { addMenuPrice, deleteMenuPrice, updateExchangeRate, updateMenuPrice } from '@/app/admin/actions'

type MenuPrice = typeof menuPrices.$inferSelect

const groups = [
  { key: 'massage', label: 'Massage' },
  { key: 'waxing', label: 'Waxing' },
] as const

export function PriceEditor({ prices, saved, egpPerUsd }: { prices: MenuPrice[]; saved: boolean; egpPerUsd: number }) {
  return (
    <section className="admin-panel price-management-panel" id="price-management" aria-labelledby="price-management-title">
      <div className="panel-title">
        <div>
          <p className="eyebrow">LIVE MENU · CAIRO &amp; USA</p>
          <h2 id="price-management-title">Branch prices (EGP &amp; USD)</h2>
        </div>
        <span className="status-pill">EGP ↔ USD</span>
      </div>
      <p>Set separate prices for <strong>Cairo (EGP)</strong> and <strong>Philadelphia, USA (USD)</strong>. Visitors can also switch between Pound (EGP) and Dollar (USD) using the exchange rate below.</p>
      {saved && <p className="price-saved-message" role="status">Menu &amp; currency settings updated on the live site.</p>}

      <form action={updateExchangeRate} className="exchange-rate-bar">
        <label>
          <span>Pound ↔ Dollar conversion rate (1 USD = ? EGP)</span>
          <input name="egpPerUsd" type="number" min="1" max="500" step="0.5" defaultValue={egpPerUsd} required />
        </label>
        <button className="button button-small button-dark" type="submit">Save rate</button>
      </form>

      <div className="price-editor-groups">
        {groups.map((group) => (
          <section className="price-editor-group" key={group.key} aria-labelledby={`price-group-${group.key}`}>
            <h3 id={`price-group-${group.key}`}>{group.label}</h3>
            <div className="price-editor-list">
              {prices.filter((price) => price.groupKey === group.key).map((price) => (
                <div className="price-editor-card" key={price.id}>
                  <form action={updateMenuPrice} className="price-editor-full-form">
                    <input type="hidden" name="id" value={price.id} />
                    <label>Name (EN)
                      <input name="name" defaultValue={price.name} required maxLength={100} />
                    </label>
                    <label>Name (AR)
                      <input name="nameArabic" dir="rtl" defaultValue={price.nameArabic} required maxLength={100} />
                    </label>
                    <label>Duration (EN)
                      <input name="duration" defaultValue={price.duration ?? ''} maxLength={40} placeholder="e.g. 60 min" />
                    </label>
                    <label>Duration (AR)
                      <input name="durationArabic" dir="rtl" defaultValue={price.durationArabic ?? ''} maxLength={40} placeholder="٦٠ دقيقة" />
                    </label>
                    <label>Cairo Price (EGP · £)
                      <input name="price" type="number" min="0" max="1000000" step="1" inputMode="numeric" defaultValue={price.price} required />
                    </label>
                    <label>USA Price (USD · $)
                      <input name="priceUsd" type="number" min="0" max="100000" step="1" inputMode="numeric" defaultValue={price.priceUsd} required />
                    </label>
                    <div className="price-editor-actions">
                      <button className="button button-small button-dark" type="submit">Save</button>
                    </div>
                  </form>
                  <form action={deleteMenuPrice} className="inline-delete-form">
                    <input type="hidden" name="id" value={price.id} />
                    <button className="button button-small button-outline" type="submit">Delete</button>
                  </form>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      <details className="add-profile">
        <summary>+ Add a menu item</summary>
        <form action={addMenuPrice} className="admin-form profile-form">
          <label>Category
            <select name="groupKey" required defaultValue="massage">
              <option value="massage">Massage</option>
              <option value="waxing">Waxing</option>
            </select>
          </label>
          <label>Item name (English)<input name="name" required maxLength={100} placeholder="e.g. Hot Stone Massage" /></label>
          <label>Item name (Arabic)<input name="nameArabic" dir="rtl" required maxLength={100} placeholder="مساج الأحجار الساخنة" /></label>
          <label>Duration (English, optional)<input name="duration" maxLength={40} placeholder="e.g. 60 min" /></label>
          <label>Duration (Arabic, optional)<input name="durationArabic" dir="rtl" maxLength={40} placeholder="٦٠ دقيقة" /></label>
          <div className="admin-inline-fields">
            <label>Cairo Price (EGP)<input name="price" type="number" min="0" max="1000000" step="1" required /></label>
            <label>USA Price (USD)<input name="priceUsd" type="number" min="0" max="100000" step="1" required /></label>
          </div>
          <button className="button button-dark" type="submit">Add menu item</button>
        </form>
      </details>
    </section>
  )
}
