import { useTranslation } from 'react-i18next'
import { pageNumbers, type PageRange } from './paged-query'
import './pagination.css'

export interface PaginationProps {
  page: number
  totalPages: number
  range?: PageRange
  pendingPage?: number | null
  onPageChange: (page: number) => void
  pageHref?: (page: number) => string
  disabled?: boolean
  error?: string | null
  onRetry?: () => void
  className?: string
}

export default function Pagination({ page, totalPages, range, pendingPage = null, onPageChange, pageHref, disabled = false, error, onRetry, className = '' }: PaginationProps) {
  const { i18n } = useTranslation()
  const fa = i18n.language?.startsWith('fa') ?? true
  const tr = (f: string, e: string) => fa ? f : e
  const number = (n: number) => new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(n)
  const busy = pendingPage !== null
  if (totalPages <= 1 && !range && !error) return null
  const blocked = busy || disabled
  const request = (n: number) => { if (!blocked && n >= 0 && n < totalPages && n !== page) onPageChange(n) }
  const arrow = (next: boolean) => <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={(next !== fa) ? 'vigo-pagination-arrow-next' : undefined}><path d="m12 5-5 5 5 5"/></svg>
  return <nav className={`vigo-pagination ${className}`.trim()} aria-label={tr('صفحه‌بندی', 'Pagination')}>
    {(totalPages > 1 || range) && <div className="vigo-pagination-row">
      <div className="vigo-pagination-summary-group" aria-live="polite">
        {totalPages > 1 && <span className="vigo-pagination-summary">{tr('صفحه', 'Page')} <b key={page}>{number(page + 1)}</b><span>{tr('از', 'of')} {number(totalPages)}</span></span>}
        {range && <span className="vigo-pagination-range">{tr('نمایش', 'Showing')} <bdi dir="ltr">{number(range.from)}–{number(range.to)}</bdi> {tr('از', 'of')} <bdi>{number(range.total)}</bdi></span>}
      </div>
      {totalPages > 1 && pageHref ? <div className="vigo-pagination-controls" aria-busy={busy}>
        {page > 0 && <a className="vigo-page-button vigo-page-arrow" href={pageHref(page - 1)} aria-label={tr('صفحه قبل', 'Previous page')}>{arrow(false)}<span>{tr('قبلی', 'Previous')}</span></a>}
        <div className="vigo-pagination-window">{pageNumbers(page, totalPages).map(item => typeof item === 'string' ? <span key={item} className="vigo-page-gap" aria-hidden="true">…</span> : <a key={item} className="vigo-page-button vigo-page-number" aria-label={`${tr('صفحه', 'Page')} ${number(item + 1)}`} aria-current={page === item ? 'page' : undefined} data-near={Math.abs(item - page) <= 1 || undefined} href={pageHref(item)}>{number(item + 1)}</a>)}</div>
        {page + 1 < totalPages && <a className="vigo-page-button vigo-page-arrow" href={pageHref(page + 1)} aria-label={tr('صفحه بعد', 'Next page')}>{arrow(true)}<span>{tr('بعدی', 'Next')}</span></a>}
      </div> : totalPages > 1 && <div className="vigo-pagination-controls" aria-busy={busy}>
        <button type="button" className="vigo-page-button vigo-page-arrow" disabled={blocked || page <= 0} onClick={() => request(page - 1)} aria-label={tr('صفحه قبل', 'Previous page')}>{arrow(false)}<span>{tr('قبلی', 'Previous')}</span></button>
        <div className="vigo-pagination-window">
          {pageNumbers(page, totalPages).map(item => typeof item === 'string' ? <span key={item} className="vigo-page-gap" aria-hidden="true">…</span> : <button type="button" key={item} className="vigo-page-button vigo-page-number" aria-label={`${tr('صفحه', 'Page')} ${number(item + 1)}`} aria-current={page === item ? 'page' : undefined} disabled={blocked || item === page} data-pending={pendingPage === item || undefined} data-near={Math.abs(item - page) <= 1 || pendingPage === item || undefined} onClick={() => request(item)}><span>{number(item + 1)}</span></button>)}
        </div>
        <button type="button" className="vigo-page-button vigo-page-arrow" disabled={blocked || page + 1 >= totalPages} onClick={() => request(page + 1)} aria-label={tr('صفحه بعد', 'Next page')}><span>{tr('بعدی', 'Next')}</span>{arrow(true)}</button>
      </div>}
    </div>}
    {error && <div className="vigo-pagination-status vigo-pagination-error" role="alert"><span>{error}</span>{onRetry && <button type="button" onClick={onRetry}>{tr('تلاش دوباره', 'Try again')}</button>}</div>}
  </nav>
}
