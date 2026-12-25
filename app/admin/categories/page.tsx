import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests } from '@/lib/schema'
import { laravelApi, type LaravelCategory } from '@/lib/laravel-api'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'
import { isAdmin } from '../actions'
import {
  addCategoryAction,
  deleteCategoryAction,
  toggleCategoryStatusAction,
  updateCategoryAction,
} from './actions'

export const dynamic = 'force-dynamic'

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>
}) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const dashboard = await laravelApi.getAdminDashboard()
  const categories = (Array.isArray(dashboard?.categories) ? dashboard.categories : []) as LaravelCategory[]
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  const savedLabels: Record<string, string> = {
    added: 'Category added.',
    updated: 'Category updated.',
    activated: 'Category is now ACTIVE on the live shop.',
    stopped: 'Category is now STOPPED and hidden from the filter bar.',
    deleted: 'Category deleted.',
  }

  return (
    <AdminShell
      active="categories"
      eyebrow="SHOP ORGANIZATION"
      title="Product Categories"
      subtitle="Add, edit, stop/activate, or delete English & Arabic product categories stored in Laravel."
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
          Could not load categories from Laravel API. Make sure Laravel is running and LARAVEL_API_TOKEN matches SPA_ADMIN_TOKEN.
        </p>
      )}

      <section className="admin-panel" id="categories-panel">
        <div className="panel-title">
          <div>
            <p className="eyebrow">ENGLISH &amp; ARABIC FILTERS</p>
            <h2>Categories</h2>
          </div>
          <span className="count-pill">{categories.length} categories</span>
        </div>
        <p>
          These categories appear in the Products filter bar on the home page in English and Arabic. Use <strong>Stop</strong> to hide a category without deleting it.
        </p>

        <details className="add-profile" style={{ marginBottom: 20 }}>
          <summary>+ Add a new category</summary>
          <form action={addCategoryAction} className="admin-form profile-form">
            <div className="admin-inline-fields">
              <label>
                Category name (English)
                <input name="name" required maxLength={80} placeholder="Body Care" />
              </label>
              <label>
                Category name (Arabic)
                <input name="name_arabic" required maxLength={80} placeholder="العناية بالجسم" />
              </label>
              <label>
                Sort order
                <input name="sort_order" type="number" defaultValue={categories.length + 1} />
              </label>
            </div>
            <button className="button button-dark" type="submit">
              Add category
            </button>
          </form>
        </details>

        <div className="crud-list">
          {categories.map((cat) => {
            const isActive = Boolean(cat.active)
            return (
              <div className="crud-card" key={cat.id}>
                <div className="crud-card-head">
                  <div>
                    <strong>{cat.name}</strong>
                    <div style={{ fontSize: 12, opacity: 0.78 }}>
                      {cat.name_arabic || '—'} · Order: {cat.sort_order ?? 0}
                    </div>
                  </div>
                  <div className="crud-card-badges">
                    <span className="status-pill">{isActive ? 'ACTIVE' : 'STOPPED'}</span>
                    <form action={toggleCategoryStatusAction}>
                      <input type="hidden" name="id" value={cat.id} />
                      <input type="hidden" name="active" value={String(!isActive)} />
                      <button className="button button-small button-outline" type="submit">
                        {isActive ? 'Stop' : 'Activate'}
                      </button>
                    </form>
                    <form action={deleteCategoryAction}>
                      <input type="hidden" name="id" value={cat.id} />
                      <button className="button button-small button-outline" type="submit">
                        Delete
                      </button>
                    </form>
                  </div>
                </div>

                <form action={updateCategoryAction} className="admin-form">
                  <input type="hidden" name="id" value={cat.id} />
                  <div className="admin-inline-fields">
                    <label>
                      English name
                      <input name="name" defaultValue={cat.name} required maxLength={80} />
                    </label>
                    <label>
                      Arabic name
                      <input name="name_arabic" defaultValue={cat.name_arabic || ''} required maxLength={80} />
                    </label>
                    <label>
                      Sort order
                      <input name="sort_order" type="number" defaultValue={cat.sort_order ?? 0} />
                    </label>
                  </div>
                  <button className="button button-small button-dark" type="submit">
                    Save category
                  </button>
                </form>
              </div>
            )
          })}
        </div>
      </section>
    </AdminShell>
  )
}
