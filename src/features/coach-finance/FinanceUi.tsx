import { useFinanceCopy } from './copy'
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import FilterSelect from '../../shared/components/ui/FilterSelect'
import type { TFunction } from 'i18next'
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
function describeFinanceError(error: unknown, t: TFunction, operation: 'load' | 'write' = 'load') {
  const issue = financeError(error, operation)
  const message = issue.key === 'coachFinance.invalidResponse' || issue.key === 'coachFinance.conflict'
    ? t(issue.key) : getUserErrorMessage(error, t, operation === 'write' ? 'coachFinance.actionError' : 'coachFinance.loadError')
  return { ...issue, message }
}
type DisplayIssue = ReturnType<typeof describeFinanceError>
function ErrorIcon() {
  return <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-surface text-danger-fg">
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/></svg>
  </span>
}
function ErrorDetails({ issue, sections = [] }: { issue: DisplayIssue; sections?: string[] }) {
  const { tr } = useFinanceCopy()
  return <div className="grid min-w-0 flex-1 gap-2.5">
    <p className="break-words text-sm font-bold leading-relaxed text-fg">{issue.message}</p>
    {!!sections.length && <ul aria-label={tr('affectedSections')} className="m-0 flex list-none flex-wrap gap-1.5 p-0">{sections.map(section => <li key={section} className="rounded-lg border border-border-default bg-surface-subtle px-2.5 py-1 text-xs font-medium text-fg-secondary">{tr(section)}</li>)}</ul>}
    <div className="flex flex-wrap gap-1.5 text-xs leading-relaxed text-fg-secondary">
      {issue.status != null && <span className="rounded-md bg-surface-muted px-2 py-1">{tr('httpStatus')}: <bdi className="font-semibold">{issue.status}</bdi></span>}
      <span className="min-w-0 break-all rounded-md bg-surface-muted px-2 py-1">{tr('errorCode')}: <bdi className="font-semibold">{issue.code}</bdi></span>
    </div>
  </div>
}
function RetryButton({ retry }: { retry: () => unknown }) {
  const { tr } = useFinanceCopy()
  return <Button variant="outline" type="button" className="shrink-0 self-start" onClick={() => void retry()}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/></svg>{tr('retry')}
  </Button>
}
export function FinanceErrorText({ error, operation = 'load' }: { error: unknown; operation?: 'load' | 'write' }) {
  const { t } = useFinanceCopy()
  return <div className="flex min-w-0 items-start gap-3 rounded-xl border border-danger-border bg-surface p-3"><ErrorIcon/><ErrorDetails issue={describeFinanceError(error, t, operation)}/></div>
}
type FinanceLoadIssue = { error: unknown; section?: string; retry?: () => unknown }
type FinanceErrorContextValue = { report: (id: string, issue: FinanceLoadIssue | null) => void }
const FinanceErrorContext = createContext<FinanceErrorContextValue | null>(null)

export function FinanceErrorGroup({ children, source, expected = 4 }: { children: ReactNode; source: string; expected?: number }) {
  const { tr, t } = useFinanceCopy()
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
  // The four source reads complete independently. Group the same visible
  // error without hiding which sections failed or losing any retry callback.
  const order = ['summary', 'history', 'report', 'byAthlete']
  const entries = Object.entries(issues).sort(([, a], [, b]) => order.indexOf(a.section ?? '') - order.indexOf(b.section ?? ''))
  const groups = new Map<string, { issue: DisplayIssue; sections: string[] }>()
  for (const [, entry] of entries) {
    const issue = describeFinanceError(entry.error, t)
    const key = JSON.stringify([issue.message, issue.status, issue.code])
    const group = groups.get(key) ?? { issue, sections: [] }
    if (entry.section && !group.sections.includes(entry.section)) group.sections.push(entry.section)
    groups.set(key, group)
  }
  const context = useMemo(() => ({ report }), [report])
  return <FinanceErrorContext.Provider value={context}>
    <div className="cf-source">
      <header><h2>{tr(source)}</h2></header>
      {entries.length > 0 && <div role="alert" className="rounded-2xl border border-danger-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-[1_1_260px] gap-3">
            <ErrorIcon/>
            <div className="grid min-w-0 flex-1 gap-4">
              {[...groups.entries()].map(([key, group]) => <ErrorDetails key={key} issue={group.issue} sections={group.sections}/>)}
            </div>
          </div>
          <RetryButton retry={() => entries.forEach(([, issue]) => void issue.retry?.())}/>
        </div>
      </div>}
      <div className="cf-source" hidden={entries.length >= expected}>{children}</div>
    </div>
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
    if (group) return <p className="cf-muted">{tr('unavailable')}</p>
    return <div className="flex flex-wrap items-start gap-3" role="alert"><div className="min-w-0 flex-[1_1_260px]"><FinanceErrorText error={error}/></div>{retry && <RetryButton retry={retry}/>}</div>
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
  const id = useId()
  return <div className="cf-field cf-filter-select">
    <label htmlFor={id} className="cf-label">{label}</label>
    <FilterSelect id={id} label={label} value={value} options={options} onChange={onChange} disabled={disabled}/>
  </div>
}
