export function paginateSlice<T>(items: T[], pageRaw: string | undefined, perPage: number) {
  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage))
  const parsed = Number(pageRaw || '1')
  const page = Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, totalPages) : 1
  const start = (page - 1) * perPage
  const paged = items.slice(start, start + perPage)
  return { paged, page, totalPages, totalItems, start }
}

export function AdminPagination({
  page,
  totalPages,
  totalItems,
  perPage,
  basePath,
  query = {},
}: {
  page: number
  totalPages: number
  totalItems: number
  perPage: number
  basePath: string
  query?: Record<string, string | undefined>
}) {
  if (totalPages <= 1) return null

  const buildHref = (targetPage: number) => {
    const sp = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) {
      if (v) sp.set(k, v)
    }
    sp.set('page', String(targetPage))
    return `${basePath}?${sp.toString()}`
  }

  const startItem = (page - 1) * perPage + 1
  const endItem = Math.min(page * perPage, totalItems)
  const windowStart = Math.max(1, page - 2)
  const windowEnd = Math.min(totalPages, page + 2)
  const pageNumbers: number[] = []
  for (let p = windowStart; p <= windowEnd; p++) {
    pageNumbers.push(p)
  }

  return (
    <nav className="admin-pagination" aria-label="Pagination" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
        Showing {startItem}–{endItem} of {totalItems} · Page {page} of {totalPages}
      </span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {page > 1 && (
          <a href={buildHref(page - 1)} className="button button-small button-outline">
            ← Previous
          </a>
        )}
        {pageNumbers.map((p) => (
          <a
            key={p}
            href={buildHref(p)}
            className={`button button-small ${p === page ? 'button-dark' : 'button-outline'}`}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </a>
        ))}
        {page < totalPages && (
          <a href={buildHref(page + 1)} className="button button-small button-outline">
            Next →
          </a>
        )}
      </div>
    </nav>
  )
}
