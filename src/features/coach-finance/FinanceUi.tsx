import { useFinanceCopy } from './copy'
import { useId, useState, type ReactNode } from 'react'
import type { TFunction } from 'i18next'
import FilterSelect from '../../shared/components/ui/FilterSelect'
import { financeError } from './errors'
import Button from '../../shared/components/ui/Button'
import { Skeleton } from '../../shared/components/feedback'
import { getUserErrorMessage } from '../../shared/api/user-error'
import { exactRial } from './format'
import { formatPrice } from '../../shared/utils/money'
import type { Amount, FinanceMeasures } from './types'
import { type MoneyKey } from './types'
import MetricHelp, { type MetricHelpState } from './MetricHelp'

export function Money({ value }: { value?: Amount }) {
  const { tr, language } = useFinanceCopy()
  if (value === undefined) return <>—</>
  let formatted: string
  try { formatted = formatPrice(exactRial(value), 'IRR', language) }
  catch { return <span>{tr('unavailableAmount')}</span> }
  const unitAt = formatted.lastIndexOf(' ')
  return <bdi className="cf-money"><span>{formatted.slice(0, unitAt)}</span> <small>{formatted.slice(unitAt + 1)}</small></bdi>
}
export function Panel({ title, children, action, className = '' }: { title: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return <section className={`cf-panel ${className}`}><div className="cf-panel-head"><h3>{title}</h3>{action}</div>{children}</section>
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
export function FinanceErrorText({ error, operation = 'load' }: { error: unknown; operation?: 'load' | 'write' }) {
  const { t } = useFinanceCopy()
  return <div className="flex min-w-0 items-start gap-3 rounded-xl border border-danger-border bg-surface p-3"><ErrorIcon/><ErrorDetails issue={describeFinanceError(error, t, operation)}/></div>
}
export function State({ loading, error, retry, empty, children }: { loading?: boolean; error?: unknown; retry?: () => unknown; empty?: boolean; children?: ReactNode }) {
  const { tr } = useFinanceCopy()
  if (error) {
    return <div className="cf-state" role="alert"><FinanceErrorText error={error}/>{retry && <Button variant="outline" size="sm" onClick={() => void retry()}>{tr('retry')}</Button>}</div>
  }
  if (loading) return <div className="cf-state" role="status" aria-label={tr('loading')}><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div>
  if (empty) return <p className="cf-state" role="status">{tr('empty')}</p>
  return <>{children}</>
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="cf-field"><span>{label}</span>{children}</label>
}
export function FinanceIcon({ name, size = 18 }: { name: 'plus' | 'filter' | 'wallet' | 'assignment' | 'receipt' | 'vigo' | 'details' | 'arrow' | 'reset' | 'chart' | 'void'; size?: number }) {
  const paths = {
    plus: <path d="M12 5v14M5 12h14"/>,
    filter: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--surface)"/><circle cx="15" cy="17" r="2" fill="var(--surface)"/></>,
    wallet: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-6 5h6"/></>,
    assignment: <><rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h3"/></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6m-6 4h6"/></>,
    vigo: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-14 5h4"/></>,
    details: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
    arrow: <path d="m9 6 6 6-6 6"/>,
    reset: <><path d="M3 10a9 9 0 1 1 2 7M3 4v6h6"/></>,
    chart: <><path d="M4 4v16h16M8 15l4-5 4 3 4-7"/></>,
    void: <><circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
export function Totals({ values }: { values: FinanceMeasures }) {
  const { tr, language } = useFinanceCopy()
  const [activeHelp, setActiveHelp] = useState<MetricHelpState>(null)
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const items = [
    {key:'totalReceivedAmount',icon:'wallet',tone:'received'},
    {key:'manualNetAmount',icon:'receipt',tone:'manual'},
    {key:'vigoRealAmount',icon:'vigo',tone:'vigo'},
    {key:'planAssignmentAmount',icon:'assignment',tone:'assignment'},
  ] as const
  const other: readonly MoneyKey[] = ['manualGrossAmount','manualReversedAmount','vigoTestAmount','vigoUnknownAmount','manualAccountingAmount']
  const number = new Intl.NumberFormat(language)
  const help = (key: keyof FinanceMeasures, label = tr(key)) => <MetricHelp metric={key} label={label} active={activeHelp} setActive={setActiveHelp}/>
  return <div className="cf-summary-body">
    <dl className="cf-metrics">{items.map(({key,icon,tone})=>{
      const label = tr(key==='planAssignmentAmount'?'assignmentSummary':key)
      return <div className={'cf-metric cf-metric-'+tone} key={key}>
        <dt><span className="cf-metric-icon"><FinanceIcon name={icon} size={15}/></span><span className="cf-metric-label">{label}</span>{help(key, label)}</dt>
        <dd className="cf-metric-value"><Money value={values[key]}/></dd>
      </div>
    })}</dl>
    <div className="cf-summary-details">
      <div className="cf-summary-more">
        <div className="cf-summary-count"><strong>{number.format(values.count)}</strong> {tr('count')}{help('count')}</div>
        <button type="button" className="cf-summary-toggle" aria-expanded={expanded} aria-controls={detailsId} onClick={()=>{setExpanded(!expanded);setActiveHelp(null)}}>{tr('otherTotals')}<FinanceIcon name="arrow" size={15}/></button>
      </div>
      <dl id={detailsId} className="cf-extra-metrics" hidden={!expanded}>
        {other.map(key=><div key={key}><dt>{tr(key)}{help(key)}</dt><dd><Money value={values[key]}/></dd></div>)}
        {(['planAssignmentCount','manualEntryCount'] as const).map(key=><div key={key}><dt>{tr(key)}{help(key)}</dt><dd>{number.format(values[key])}</dd></div>)}
      </dl>
    </div>
  </div>
}
export function FinanceFilter({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  const id = useId()
  return <div className="cf-field cf-filter-select">
    <label htmlFor={id} className="cf-label">{label}</label>
    <FilterSelect id={id} label={label} value={value} options={options} onChange={onChange} disabled={disabled} compact/>
  </div>
}
