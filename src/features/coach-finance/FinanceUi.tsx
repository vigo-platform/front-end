import { useFinanceCopy } from './copy'
import type { ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import { Skeleton } from '../../shared/components/feedback'
import { getUserErrorMessage } from '../../shared/api/user-error'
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
export function State({ loading, error, retry, empty, children }: { loading?: boolean; error?: unknown; retry?: () => unknown; empty?: boolean; children?: ReactNode }) {
  const { tr, t } = useFinanceCopy()
  if (error) return <div className="cf-state" role="alert"><p>{getUserErrorMessage(error, t, 'coachFinance.loadError')}</p>{retry && <Button variant="outline" size="sm" onClick={() => void retry()}>{tr('retry')}</Button>}</div>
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
