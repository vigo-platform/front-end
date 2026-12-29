import { useFinanceCopy } from './copy'
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import { Skeleton } from '../../shared/components/feedback'
import { getUserErrorMessage } from '../../shared/api/user-error'
import { financeError } from './errors'
import { exactRial, formatToman, chartPercent, financeDate } from './format'
import type { Amount, Bucket, ManualMeasures, OnlineMeasures } from './types'

import { type MoneyKey } from './types'
export function Money({ value }: { value?: Amount }) {
  const { tr, language } = useFinanceCopy()
  if (value === undefined) return <>—</>
  let formatted: string
  try { formatted = formatToman(value, language) }
  catch { return <span>{tr('unavailableAmount')}</span> }
  return <bdi>{formatted} {tr('toman')}</bdi>
}
export function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="cf-panel"><div className="cf-panel-head"><h3>{title}</h3>{action}</div>{children}</section>
}
export function FinanceErrorText({ error, operation = 'load' }: { error: unknown; operation?: 'load' | 'write' }) {
  const { tr, t } = useFinanceCopy()
  const issue = financeError(error, operation)
  const message = issue.key === 'coachFinance.invalidResponse' || issue.key === 'coachFinance.conflict'
    ? t(issue.key) : getUserErrorMessage(error, t, operation === 'write' ? 'coachFinance.actionError' : 'coachFinance.loadError')
  return <div className="cf-error-detail"><p>{message}</p><small className="break-all">
    {issue.status != null && <>{tr('httpStatus')}: <bdi>{issue.status}</bdi> · </>}
    {tr('errorCode')}: <bdi>{issue.code}</bdi>
  </small></div>
}
type FinanceLoadIssue = { error: unknown; section?: string; retry?: () => unknown }
type FinanceErrorContextValue = { report: (id: string, issue: FinanceLoadIssue | null) => void }
const FinanceErrorContext = createContext<FinanceErrorContextValue | null>(null)

export function FinanceErrorGroup({ children, source, expected = 4 }: { children: ReactNode; source: string; expected?: number }) {
  const { tr } = useFinanceCopy()
  const [issues, setIssues] = useState<Record<string, FinanceLoadIssue>>({})
  const report = useCallback((id: string, issue: FinanceLoadIssue | null) => {
    setIssues(current => {
      if (!issue && !(id in current)) return current
      if (issue && current[id]?.error === issue.error && current[id]?.section === issue.section) return current
      const next = { ...current }
      if (issue) next[id] = issue
      else delete next[id]
      return next
    })
  }, [])
  const entries = Object.entries(issues)
  const context = useMemo(() => ({ report }), [report])
  return <FinanceErrorContext.Provider value={context}>
    {entries.length > 0 && <div className="cf-state cf-error-group" role="alert">
      <h3>{tr(source)}</h3>
      <ul className="cf-error-list">{entries.map(([id, issue]) => <li key={id}>{issue.section && <strong>{tr(issue.section)}</strong>}<FinanceErrorText error={issue.error}/></li>)}</ul>
      <Button variant="outline" size="sm" onClick={() => entries.forEach(([,issue]) => void issue.retry?.())}>{tr('retry')}</Button>
    </div>}
    <div hidden={entries.length >= expected}>{children}</div>
  </FinanceErrorContext.Provider>
}

export function State({ loading, error, retry, empty, section, children }: { loading?: boolean; error?: unknown; retry?: () => unknown; empty?: boolean; section?: string; children?: ReactNode }) {
  const { tr } = useFinanceCopy()
  const group = useContext(FinanceErrorContext)
  const id = useId()
  const retryRef = useRef(retry)
  useEffect(() => {
    retryRef.current = retry
  }, [retry])
  const report = group?.report
  useEffect(() => {
    report?.(id, error ? { error, section, retry: () => retryRef.current?.() } : null)
    return () => report?.(id, null)
  }, [report, id, error, section])
  if (error) {
    if (group) return null
    return <div className="cf-state" role="alert"><FinanceErrorText error={error}/>{retry && <Button variant="outline" size="sm" onClick={() => void retry()}>{tr('retry')}</Button>}</div>
  }
  if (loading) return <div className="cf-state" role="status" aria-label={tr('loading')}><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div>
  if (empty) return <p className="cf-state" role="status">{tr('empty')}</p>
  return <>{children}</>
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="cf-field"><span>{label}</span>{children}</label>
}
export function Totals({ values, keys }: { values: ManualMeasures | OnlineMeasures; keys: readonly MoneyKey[] }) {
  const { tr, language } = useFinanceCopy()
  return <div className="cf-metrics">{keys.map(key => <div className="cf-metric" key={key}><span>{tr(key)}</span><strong><Money value={(values as unknown as Record<string, Amount>)[key]}/></strong></div>)}{values.count !== undefined && <div className="cf-metric"><span>{tr('count')}</span><strong>{new Intl.NumberFormat(language).format(values.count)}</strong></div>}</div>
}
export function Trends({ buckets, keys }: { buckets: Bucket<ManualMeasures | OnlineMeasures>[]; keys: readonly MoneyKey[] }) {
  const { tr, language } = useFinanceCopy()
  const value = (bucket: Bucket<ManualMeasures | OnlineMeasures>, key: MoneyKey): Amount => (bucket as unknown as Record<MoneyKey, Amount>)[key]
  let max = 0n
  try { for (const bucket of buckets) for (const key of keys) { const n = exactRial(value(bucket,key)); if (n > max) max = n } }
  catch { return <p role="alert">{tr('unavailableAmount')}</p> }
  return <><div className="cf-legend">{keys.map((key,i) => <span key={key}><i className={'cf-series-' + i}/>{tr(key)}</span>)}</div>
    <div className="cf-chart-scroll" role="img" aria-label={tr('chart')}><div className="cf-chart" style={{ minWidth: Math.max(280, buckets.length * 38) }} aria-hidden="true">
      {buckets.map(bucket => <div className="cf-chart-group" key={bucket.start}><div className="cf-bars">{keys.map((key,i) => <div key={key} className={'cf-bar cf-series-' + i} title={tr(key)+': '+formatToman(value(bucket,key),language)} style={{ height: chartPercent(value(bucket,key),max)+'%' }}/>)}</div><small>{financeDate(bucket.start,language)}</small></div>)}
    </div></div>
    <details className="cf-exact"><summary>{tr('showData')}</summary><div className="cf-table-scroll"><table><thead><tr><th>{tr('bucket')}</th>{keys.map(key => <th key={key}>{tr(key)}</th>)}<th>{tr('count')}</th></tr></thead><tbody>{buckets.map(bucket => <tr key={bucket.start}><td>{financeDate(bucket.start,language)}</td>{keys.map(key => <td key={key}><Money value={value(bucket,key)}/></td>)}<td>{new Intl.NumberFormat(language).format(bucket.count)}</td></tr>)}</tbody></table></div></details>
  </>
}

export function FinanceFilter({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const closeOutside = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => { document.removeEventListener('mousedown', closeOutside); document.removeEventListener('keydown', closeEscape) }
  }, [open])
  const selected = options.find(option => option.value === value)?.label ?? options[0]?.label ?? label
  return <div className="cf-filter-select" ref={root}>
    <span className="cf-label">{label}</span>
    <div className="cf-filter-control">
      <button type="button" className="cf-filter-trigger" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(current => !current)}>
        <span>{selected}</span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7 5 5 5-5"/></svg>
      </button>
      {open && !disabled && <div className="cf-filter-menu" role="listbox" aria-label={label}>
        {options.map(option => <button type="button" role="option" aria-selected={option.value === value} key={option.value} onClick={() => { onChange(option.value); setOpen(false) }}>
          <span>{option.label}</span>{option.value === value && <span className="cf-filter-check" aria-hidden="true">✓</span>}
        </button>)}
      </div>}
    </div>
  </div>
}
