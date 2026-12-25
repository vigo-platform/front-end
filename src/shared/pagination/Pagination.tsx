import { isPersianLanguage } from '../utils/language'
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
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const number = (n: number) => new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US').format(n)
  const busy = pendingPage !== null
  if (totalPages <= 1 && !range && !error) return null
  const blocked = busy || disabled
  const request = (n: number) => { if (!blocked && n >= 0 && n < totalPages && n !== page) onPageChange(n) }
  const arrow = (next: boolean) => <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={(next !== fa) ? 'vigo-pagination-arrow-next' : undefined}><path d="m12 5-5 5 5 5"/></svg>
  return <nav className={`vigo-pagination ${className}`.trim()} aria-label={t('sharedUi.pagination.label')}>
    {(totalPages > 1 || range) && <div className="vigo-pagination-row">
      <div className="vigo-pagination-summary-group" aria-live="polite">
        {totalPages > 1 && <span className="vigo-pagination-summary">{t('sharedUi.pagination.page')} <b key={page}>{number(page + 1)}</b><span>{t('sharedUi.pagination.of')} {number(totalPages)}</span></span>}
        {range && <span className="vigo-pagination-range">{t('sharedUi.pagination.showing')} <bdi dir="ltr">{number(range.from)}–{number(range.to)}</bdi> {t('sharedUi.pagination.of')} <bdi>{number(range.total)}</bdi></span>}
      </div>
      {totalPages > 1 && pageHref ? <div className="vigo-pagination-controls" aria-busy={busy}>
        {page > 0 && <a className="vigo-page-button vigo-page-arrow" href={pageHref(page - 1)} aria-label={t('sharedUi.pagination.previousPage')}>{arrow(false)}<span>{t('sharedUi.pagination.previous')}</span></a>}
        <div className="vigo-pagination-window">{pageNumbers(page, totalPages).map(item => typeof item === 'string' ? <span key={item} className="vigo-page-gap" aria-hidden="true">…</span> : <a key={item} className="vigo-page-button vigo-page-number" aria-label={`${t('sharedUi.pagination.page')} ${number(item + 1)}`} aria-current={page === item ? 'page' : undefined} data-near={Math.abs(item - page) <= 1 || undefined} href={pageHref(item)}>{number(item + 1)}</a>)}</div>
        {page + 1 < totalPages && <a className="vigo-page-button vigo-page-arrow" href={pageHref(page + 1)} aria-label={t('sharedUi.pagination.nextPage')}>{arrow(true)}<span>{t('sharedUi.pagination.next')}</span></a>}
      </div> : totalPages > 1 && <div className="vigo-pagination-controls" aria-busy={busy}>
        <button type="button" className="vigo-page-button vigo-page-arrow" disabled={blocked || page <= 0} onClick={() => request(page - 1)} aria-label={t('sharedUi.pagination.previousPage')}>{arrow(false)}<span>{t('sharedUi.pagination.previous')}</span></button>
        <div className="vigo-pagination-window">
          {pageNumbers(page, totalPages).map(item => typeof item === 'string' ? <span key={item} className="vigo-page-gap" aria-hidden="true">…</span> : <button type="button" key={item} className="vigo-page-button vigo-page-number" aria-label={`${t('sharedUi.pagination.page')} ${number(item + 1)}`} aria-current={page === item ? 'page' : undefined} disabled={blocked || item === page} data-pending={pendingPage === item || undefined} data-near={Math.abs(item - page) <= 1 || pendingPage === item || undefined} onClick={() => request(item)}><span>{number(item + 1)}</span></button>)}
        </div>
        <button type="button" className="vigo-page-button vigo-page-arrow" disabled={blocked || page + 1 >= totalPages} onClick={() => request(page + 1)} aria-label={t('sharedUi.pagination.nextPage')}><span>{t('sharedUi.pagination.next')}</span>{arrow(true)}</button>
      </div>}
    </div>}
    {error && <div className="vigo-pagination-status vigo-pagination-error" role="alert"><span>{error}</span>{onRetry && <button type="button" onClick={onRetry}>{t('sharedUi.pagination.retry')}</button>}</div>}
  </nav>
}
