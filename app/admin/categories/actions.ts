'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getLaravelApiBase } from '@/lib/laravel-api'
import { isAdmin } from '../actions'

async function callLaravelAdmin(path: string, method: 'POST' | 'PUT' | 'DELETE', body?: Record<string, unknown>) {
  const token = process.env.LARAVEL_API_TOKEN || ''
  const res = await fetch(`${getLaravelApiBase()}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(6000),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `HTTP ${res.status}`
    return { ok: false as const, error: msg }
  }
  return { ok: true as const, data }
}

function refreshCategoryRoutes() {
  revalidatePath('/admin/categories')
  revalidatePath('/admin/products')
  revalidatePath('/')
}

export async function addCategoryAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')

  const payload = {
    name: String(formData.get('name') || '').trim(),
    name_arabic: String(formData.get('name_arabic') || '').trim(),
    sort_order: Number(formData.get('sort_order') || 0),
    active: true,
  }

  const res = await callLaravelAdmin('/categories', 'POST', payload)
  refreshCategoryRoutes()
  if (!res.ok) {
    redirect(`/admin/categories?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/categories?saved=added')
}

export async function updateCategoryAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/categories?error=Invalid+category+ID')

  const payload = {
    name: String(formData.get('name') || '').trim(),
    name_arabic: String(formData.get('name_arabic') || '').trim(),
    sort_order: Number(formData.get('sort_order') || 0),
  }

  const res = await callLaravelAdmin(`/categories/${id}`, 'PUT', payload)
  refreshCategoryRoutes()
  if (!res.ok) {
    redirect(`/admin/categories?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/categories?saved=updated')
}

export async function toggleCategoryStatusAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  const nextActive = formData.get('active') === 'true'
  if (!id) redirect('/admin/categories?error=Invalid+category+ID')

  const res = await callLaravelAdmin(`/categories/${id}`, 'PUT', { active: nextActive })
  refreshCategoryRoutes()
  if (!res.ok) {
    redirect(`/admin/categories?error=${encodeURIComponent(res.error)}`)
  }
  redirect(`/admin/categories?saved=${nextActive ? 'activated' : 'stopped'}`)
}

export async function deleteCategoryAction(formData: FormData) {
  if (!(await isAdmin())) redirect('/admin')
  const id = Number(formData.get('id'))
  if (!id) redirect('/admin/categories?error=Invalid+category+ID')

  const res = await callLaravelAdmin(`/categories/${id}`, 'DELETE')
  refreshCategoryRoutes()
  if (!res.ok) {
    redirect(`/admin/categories?error=${encodeURIComponent(res.error)}`)
  }
  redirect('/admin/categories?saved=deleted')
}
