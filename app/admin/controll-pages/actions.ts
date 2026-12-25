'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { settings } from '@/lib/schema'
import { syncTableToLaravel } from '@/lib/laravel-sync'
import { PAGE_SECTION_TOGGLES } from '@/lib/page-sections'
import { isAdmin } from '../actions'

export async function savePageVisibilityAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')

  const updates = PAGE_SECTION_TOGGLES.map((item) => ({
    key: item.key,
    value: formData.get(item.key) === 'false' ? 'false' : 'true',
  }))

  for (const row of updates) {
    db.insert(settings)
      .values(row)
      .onConflictDoUpdate({ target: settings.key, set: { value: row.value } })
      .run()
  }

  await syncTableToLaravel('settings', 'upsert_many', {
    items: Object.fromEntries(updates.map((u) => [u.key, u.value])),
  })
  revalidatePath('/')
  revalidatePath('/admin/controll-pages')
  redirect('/admin/controll-pages?saved=1')
}
