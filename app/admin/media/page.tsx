import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { bookingRequests, galleryImages, settings } from '@/lib/schema'
import { siteImageSlots } from '@/lib/site-copy'
import { laravelApi } from '@/lib/laravel-api'
import { addGalleryImage, deleteGalleryImage, isAdmin, updateGalleryImage, updateSiteImage, updateSiteVideo } from '../actions'
import { AdminLoginScreen, AdminShell } from '@/components/admin-shell'

export const dynamic = 'force-dynamic'

const VIDEO_SLOTS = [
  { key: 'hero_video', label: 'Hero Background Video', fallback: '/videos/spa-video-1.mp4', description: 'Full-bleed looping video in the top hero banner' },
  { key: 'setting_video', label: 'Sanctuary Section Video', fallback: '/videos/spa-video-2.mp4', description: 'Looping conservatory video in the "Leave the world outside" section' },
  { key: 'studio_video', label: 'Studio Feature Video', fallback: '/aestheticali-spa-moments.mp4', description: 'Video shown in the Studio & Social dark green feature card' },
  { key: 'closing_video', label: 'Closing CTA Background Video', fallback: '/videos/spa-video-2.mp4', description: 'Subtle background video behind the closing banner' },
] as const

export default async function AdminMediaPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const params = await searchParams
  if (!(await isAdmin())) return <AdminLoginScreen />

  const dashboard = await laravelApi.getAdminDashboard()
  const remoteGallery = Array.isArray(dashboard?.gallery)
    ? (dashboard.gallery as Array<{ id: number; title: string; alt: string; image: string }>)
    : null
  const galleryRows = remoteGallery?.length
    ? remoteGallery
    : db.select().from(galleryImages).orderBy(asc(galleryImages.sortOrder)).all()

  const settingRows = db.select().from(settings).all()
  const remoteSettings = (dashboard?.settings && typeof dashboard.settings === 'object' ? dashboard.settings : {}) as Record<string, string>
  const values = { ...Object.fromEntries(settingRows.map((row) => [row.key, row.value])), ...remoteSettings }
  const newCount = db.select().from(bookingRequests).where(eq(bookingRequests.status, 'new')).all().length

  return (
    <AdminShell
      active="media"
      eyebrow="VISUAL IDENTITY"
      title="Photos, Videos & Gallery"
      subtitle="Edit, replace, or delete any homepage photo, video URL, or spa gallery image (synced to Laravel)."
      newBookingsCount={newCount}
    >
      {params.saved === 'images' && <p className="price-saved-message admin-banner" role="status">Site image updated on the live website.</p>}
      {params.saved === 'videos' && <p className="price-saved-message admin-banner" role="status">Site video updated on the live website.</p>}
      {params.saved === 'gallery' && <p className="price-saved-message admin-banner" role="status">Gallery updated on the live website.</p>}
      {params.error === 'image' && <p className="form-error admin-banner" role="alert">Please choose a valid image file under 15 MB or enter an image URL.</p>}
      {params.error === 'video' && <p className="form-error admin-banner" role="alert">Please enter a valid video path or URL.</p>}

      <section className="admin-panel admin-panel-wide" id="site-images">
        <div className="panel-title">
          <div><p className="eyebrow">MAIN HOMEPAGE SLOTS</p><h2>Website photos</h2></div>
          <span className="count-pill">{siteImageSlots.length} main photos</span>
        </div>
        <p>Upload a new photo or paste an image URL/path for any main homepage slot, or reset to default.</p>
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
                    <input name="image" type="file" accept="image/*" />
                  </label>
                  <label>Or image path / URL
                    <input name="image_url" type="text" defaultValue={values[slot.key] || ''} placeholder={slot.fallback} />
                  </label>
                  <button className="button button-small button-dark" type="submit">Save photo</button>
                </form>
                {isCustom && (
                  <form action={updateSiteImage} className="inline-reset-form">
                    <input type="hidden" name="key" value={slot.key} />
                    <input type="hidden" name="reset" value="1" />
                    <button className="button button-small button-outline" type="submit">Delete custom / Reset</button>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="admin-panel admin-panel-wide" id="site-videos">
        <div className="panel-title">
          <div><p className="eyebrow">MOTION &amp; AMBIENCE</p><h2>Website videos</h2></div>
          <span className="count-pill">{VIDEO_SLOTS.length} videos</span>
        </div>
        <p>Change any background or studio video URL/path, or reset to the default spa video.</p>
        <div className="site-images-grid">
          {VIDEO_SLOTS.map((slot) => {
            const currentSrc = values[slot.key] || slot.fallback
            const isCustom = Boolean(values[slot.key])
            return (
              <div className="site-image-card" key={slot.key}>
                <video src={currentSrc} muted loop playsInline controls style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 12, background: '#111' }} />
                <div className="site-image-meta">
                  <strong>{slot.label}</strong>
                  <span>{slot.description}</span>
                </div>
                <form action={updateSiteVideo} className="admin-form site-image-form">
                  <input type="hidden" name="key" value={slot.key} />
                  <label>Video path / URL
                    <input name="video_url" type="text" defaultValue={currentSrc} required />
                  </label>
                  <button className="button button-small button-dark" type="submit">Save video</button>
                </form>
                {isCustom && (
                  <form action={updateSiteVideo} className="inline-reset-form">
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
        <p>Add, edit, or delete spa gallery photos. Changes sync to both SQLite and Laravel.</p>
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
                <button className="button button-small button-outline" type="submit">Delete photo</button>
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
