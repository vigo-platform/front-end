import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import type { ProgramCatalogPage } from '../types/program.types'

/** Catalogue-driven picker: searches the backend catalogue instead of any hardcoded front-end list. */
export default function CatalogPicker<T extends { id: number }>({ fa, label, title, load, onSelect, placeholder }: {
  fa: boolean
  label: string
  title: (item: T) => string
  load: (q: string, page: number) => Promise<ProgramCatalogPage<T>>
  onSelect: (item: T) => void
  placeholder?: string
}) {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<ProgramCatalogPage<T> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function search(nextPage: number, term = q) {
    setLoading(true); setError('')
    try {
      const result = await load(term, nextPage)
      setPage(nextPage); setData(result)
    } catch (e) {
      setError(getUserErrorMessage(e, t, 'errors.programUnavailable'))
    } finally {
      setLoading(false)
    }
  }

  return <div className="space-y-2 rounded-2xl border border-border-default bg-surface-subtle p-3">
    <p className="text-[11px] font-bold text-fg-secondary">{label}</p>
    <form className="flex gap-2" onSubmit={event => { event.preventDefault(); void search(0) }}>
      <input value={q} onChange={event => setQ(event.target.value)} placeholder={placeholder} maxLength={120}
        className="min-h-10 min-w-0 flex-1 rounded-xl border border-border-default bg-surface px-3 text-sm text-fg" />
      <button type="submit" disabled={loading} className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg hover:bg-surface-muted disabled:opacity-60">
        {loading ? '…' : fa ? 'جستجو' : 'Search'}
      </button>
    </form>
    {error && <p role="alert" className="text-xs text-danger-fg">{error}</p>}
    {data && <ul className="max-h-56 space-y-1 overflow-y-auto">
      {data.content.length === 0 && <li className="text-xs text-fg-muted">{fa ? 'موردی در کاتالوگ پیدا نشد.' : 'No catalogue items found.'}</li>}
      {data.content.map(item => <li key={item.id}>
        <button type="button" onClick={() => onSelect(item)} className="w-full rounded-lg px-2 py-1.5 text-start text-xs text-fg hover:bg-surface-muted">
          <b>{title(item)}</b><span className="ms-2 text-fg-muted">#{item.id}</span>
        </button>
      </li>)}
      {page + 1 < data.totalPages && <li>
        <button type="button" disabled={loading} onClick={() => void search(page + 1)} className="w-full rounded-lg px-2 py-1.5 text-xs font-bold text-brand hover:underline">
          {fa ? 'نمایش موارد بیشتر' : 'Show more'}
        </button>
      </li>}
    </ul>}
  </div>
}
