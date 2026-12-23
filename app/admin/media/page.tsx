import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, galleryImages, settings } from '@/lib/schema'
import { siteImageSlots } from '@/lib/site-copy'
import { addGalleryImage, deleteGalleryImage, isAdmin, updateGalleryImage, updateSiteImage } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

export default async function AdminMediaPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const galleryRows = db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder)).all()
  const settingRows = db.select().from(settings).all()
  const values = Object.fromEntries(settingRows.map((row) => [row.key, row.value]))
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="media"
      eyebrow="VISUAL IDENTITY"
      title="Photos & Gallery"
      subtitle="Upload any image format (JPG, PNG, WebP, GIF, AVIF, SVG, HEIC · max 15 MB) for your homepage and gallery."
      newBookingsCount={newCount}
    >
      {params.saved === 'images' && <p className="price-saved-message admin-banner" role="status">Site image updated on the live website.</p>}
      {params.saved === 'gallery' && <p className="price-saved-message admin-banner" role="status">Gallery updated on the live website.</p>}
      {params.error === 'image' && <p className="form-error admin-banner" role="alert">Please choose a valid image file under 15 MB.</p>}

      <section className="admin-panel admin-panel-wide" id="site-images">
        <div className="panel-title">
          <div><p className="eyebrow">MAIN HOMEPAGE SLOTS</p><h2>Website photos</h2></div>
          <span className="count-pill">{siteImageSlots.length} main photos</span>
        </div>
        <p>Change any main photo on the homepage — hero, greenhouse, video poster, Instagram studio, Philadelphia, or Cairo.</p>
        <div className="site-images-grid">
          {siteImageSlots.map((slot) => {
            const currentSrc = values[slot.key] || slot.fallback
            const isCustom = Boolean(values[slot.key])
            return (
              <div className="site-image-card" key={slot.key}>
                <img src={currentSrc} alt={slot.label} />
                <div className="site-image-meta">
                  <strong>{slot.label}</strong>
                  <span>{slot.description}</span>
                </div>
                <form action={updateSiteImage} className="admin-form site-image-form">
                  <input type="hidden" name="key" value={slot.key} />
                  <label>Upload new photo
                    <input name="image" type="file" accept="image/*" required />
                  </label>
                  <button className="button button-small button-dark" type="submit">Replace photo</button>
                </form>
                {isCustom && (
                  <form action={updateSiteImage} className="inline-reset-form">
                    <input type="hidden" name="key" value={slot.key} />
                    <input type="hidden" name="reset" value="1" />
                    <button className="button button-small button-outline" type="submit">Reset to default</button>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="admin-panel gallery-management" id="gallery-panel">
        <div className="panel-title">
          <div><p className="eyebrow">A GLIMPSE INSIDE</p><h2>Gallery photos</h2></div>
          <span className="count-pill">{galleryRows.length} photos</span>
        </div>
        <p>Update, add, or remove spa gallery photos. Images are saved directly in SQLite.</p>
        <div className="gallery-admin-list">
          {galleryRows.map((photo) => (
            <div className="gallery-admin-item" key={photo.id}>
              <form action={updateGalleryImage} className="gallery-admin-row">
                <img src={photo.image} alt={photo.alt} />
                <div className="gallery-admin-fields">
                  <input type="hidden" name="id" value={photo.id} />
                  <label>Photo title<input name="title" defaultValue={photo.title} required maxLength={80} /></label>
                  <label>Image description (alt text for SEO)<input name="alt" defaultValue={photo.alt} required maxLength={240} /></label>
                  <label>Replace photo (any image · max 15 MB)<input name="image" type="file" accept="image/*" /></label>
                  <div className="gallery-admin-actions">
                    <button className="button button-small button-dark" type="submit">Save photo</button>
                  </div>
                </div>
              </form>
              <form action={deleteGalleryImage} className="inline-delete-form">
                <input type="hidden" name="id" value={photo.id} />
                <button className="button button-small button-outline" type="submit">Remove photo</button>
              </form>
            </div>
          ))}
        </div>
        <details className="add-profile">
          <summary>+ Add a gallery photo</summary>
          <form action={addGalleryImage} className="admin-form profile-form">
            <label>Photo title<input name="title" required maxLength={80} /></label>
            <label>Image description (alt text for SEO)<input name="alt" required maxLength={240} /></label>
            <label>Photo file (any image · max 15 MB)<input name="image" type="file" accept="image/*" required /></label>
            <button className="button button-dark" type="submit">Add to gallery</button>
          </form>
        </details>
      </section>
    </AdminShell>
  )
}
