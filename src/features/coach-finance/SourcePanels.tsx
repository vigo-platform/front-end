import { useCallback, useState, type ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import Pagination from '../../shared/pagination/Pagination'
import PaginatedContent from '../../shared/pagination/PaginatedContent'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import type { FinanceApi } from './service'
import { useFinanceRead } from './useFinanceRead'
import { athleteName } from './roster'
import { FinanceErrorGroup, FinanceFilter, Money, Panel, State, Totals, Trends } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { financeDate } from './format'
import { manualKeys, onlineKeys } from './types'
import type { Granularity, ManualFilters, ManualGroup, OnlineFilters, OnlineGroup, Page, Receipt, ReceiptStatus } from './types'

function PagedTable<T>({ load, revision, headers, render, section }: { section: string; load: (page: number, signal: AbortSignal) => Promise<Page<T>>; revision?: number; headers: string[]; render: (row: T) => ReactNode }) {
  const pager = usePaginatedQuery(load, { revision })
  return <><PaginatedContent page={pager.page} pendingPage={pager.pendingPage} hasData={!!pager.data}>
    <State section={section} loading={pager.loading && !pager.data} error={pager.error} retry={pager.retry} empty={pager.data?.items.length === 0}>
      {pager.data && <div className="cf-table-scroll"><table><thead><tr>{headers.map((header,i) => <th scope="col" key={i}>{header}</th>)}</tr></thead><tbody>{pager.data.items.map(render)}</tbody></table></div>}
    </State>
  </PaginatedContent><Pagination page={pager.page} totalPages={pager.totalPages} pendingPage={pager.pendingPage} range={pager.range} onPageChange={p => void pager.goTo(p)}/></>
}
function RosterName({ id, name, roster, selected }: { id: number; name?: string; roster: AthleteApi; selected: Athlete | null }) {
  const { tr } = useFinanceCopy()
  const resolvedName = name || (selected?.id === id ? athleteName(selected) : '')
  if (resolvedName) return <bdi>{resolvedName}</bdi>
  if (selected?.id === id) return <bdi>{tr('rosterId', { id })}</bdi>
  return <ResolveRosterName id={id} roster={roster}/>
}
function ResolveRosterName({ id, roster }: { id: number; roster: AthleteApi }) {
  const { tr } = useFinanceCopy()
  const load = useCallback((signal: AbortSignal) => roster.athlete(id,signal), [roster,id])
  const result = useFinanceRead(load)
  return <bdi>{result.data ? athleteName(result.data) || tr('rosterId',{id}) : tr('rosterId',{id})}</bdi>
}
export function ManualPanel({ api, roster, filters, granularity, selected, revision, onReverse }: { api: FinanceApi; roster: AthleteApi; filters: ManualFilters; granularity: Granularity; selected: Athlete | null; revision: number; onReverse: (receipt: Receipt) => void }) {
  const { tr, language } = useFinanceCopy()
  const [status,setStatus] = useState<ReceiptStatus | ''>('')
  const summaryLoad = useCallback((signal: AbortSignal) => api.manualSummary(filters,signal),[api,filters])
  const seriesLoad = useCallback((signal: AbortSignal) => api.manualSeries(filters,granularity,signal),[api,filters,granularity])
  const listLoad = useCallback((page: number, signal: AbortSignal) => api.manualList(filters,status || undefined,page,signal),[api,filters,status])
  const groupsLoad = useCallback((page: number, signal: AbortSignal) => api.manualGroups(filters,page,signal),[api,filters])
  const summary = useFinanceRead(summaryLoad,revision)
  const series = useFinanceRead(seriesLoad,revision)
  const name = (row: Receipt | ManualGroup) => <RosterName id={row.coachAthleteId} name={row.athleteName} roster={roster} selected={selected}/>
  return <FinanceErrorGroup source="manual"><div className="cf-source"><header><h2>{tr('manual')}</h2></header>
    <Panel title={tr('manual')}><State section="summary" {...summary}>{summary.data && <Totals values={summary.data} keys={manualKeys}/>}</State></Panel>
    <Panel title={tr('history')} action={<FinanceFilter label={tr('status')} value={status} onChange={value => setStatus(value as ReceiptStatus | '')} options={[{value:'',label:tr('allStatuses')},{value:'RECORDED',label:tr('RECORDED')},{value:'REVERSED',label:tr('REVERSED')}]}/>}>
      <p className="cf-muted">{tr('listFilterHint')}</p>
      <PagedTable section="history" load={listLoad} revision={revision} headers={['athlete','amount','method','paidAt','status','details'].map(trKey=>tr(trKey))} render={row => <tr key={row.id}><td>{name(row)}</td><td><Money value={row.amount}/></td><td>{tr(row.method)}</td><td>{financeDate(row.paidAt,language,true)}</td><td><span className={'cf-badge '+(row.status === 'REVERSED' ? 'cf-void' : 'cf-valid')}>{tr(row.status)}</span></td><td><details><summary>{tr('details')}</summary><p>{tr('id')}: {row.id}</p><p>{tr('createdAt')}: {financeDate(row.createdAt,language,true)}</p>{row.note && <p dir="auto">{row.note}</p>}{row.reversedAt && <p>{tr('voidedAt')}: {financeDate(row.reversedAt,language,true)}</p>}{row.reversalReason && <p dir="auto">{row.reversalReason}</p>}</details>{row.status === 'RECORDED' && <Button variant="danger" size="sm" onClick={()=>onReverse(row)}>{tr('reverse')}</Button>}</td></tr>}/>
    </Panel>
    <Panel title={tr('report')}><State section="report" {...series} empty={series.data?.buckets.length === 0}>{series.data && <Trends buckets={series.data.buckets} keys={manualKeys}/>}</State></Panel>
    <Panel title={tr('byAthlete')}><PagedTable section="byAthlete" load={groupsLoad} revision={revision} headers={['athlete',...manualKeys,'count'].map(k=>tr(k))} render={row=><tr key={row.coachAthleteId}><td>{name(row)}</td>{manualKeys.map(k=><td key={k}><Money value={row[k]}/></td>)}<td>{new Intl.NumberFormat(language).format(row.count)}</td></tr>}/></Panel>
  </div></FinanceErrorGroup>
}
export function OnlinePanel({ api, filters, granularity, selected }: { api: FinanceApi; filters: OnlineFilters; granularity: Granularity; selected: Athlete | null }) {
  const { tr, language } = useFinanceCopy()
  const summaryLoad = useCallback((signal: AbortSignal) => api.onlineSummary(filters,signal),[api,filters])
  const seriesLoad = useCallback((signal: AbortSignal) => api.onlineSeries(filters,granularity,signal),[api,filters,granularity])
  const listLoad = useCallback((page: number, signal: AbortSignal) => api.onlineList(filters,page,signal),[api,filters])
  const groupsLoad = useCallback((page: number, signal: AbortSignal) => api.onlineGroups(filters,page,signal),[api,filters])
  const summary = useFinanceRead(summaryLoad)
  const series = useFinanceRead(seriesLoad)
  const name = (row: OnlineGroup | { athleteId: number; athleteName?: string }) => <bdi>{row.athleteName || (selected?.userId === row.athleteId ? athleteName(selected) : '') || tr('athleteId',{id:row.athleteId})}</bdi>
  return <FinanceErrorGroup source="online"><div className="cf-source"><header><h2>{tr('online')}</h2></header>
    <Panel title={tr('online')}><State section="summary" {...summary}>{summary.data && <Totals values={summary.data} keys={onlineKeys}/>}</State></Panel>
    <Panel title={tr('history')}><PagedTable section="history" load={listLoad} headers={['athlete','plan','amount','settledAt','classification','activation'].map(k=>tr(k))} render={row=><tr key={row.orderId}><td>{name(row)}</td><td dir="auto">{row.plan?.title ?? '—'}</td><td><Money value={row.plan?.amount}/></td><td>{financeDate(row.settledAt,language,true)}</td><td><span className={'cf-badge '+(row.settlementKind === 'REAL' ? 'cf-valid' : row.settlementKind === 'TEST' ? 'cf-test' : '')}>{tr(row.settlementKind)}</span></td><td>{row.subscriptionActivationStatus ? tr(row.subscriptionActivationStatus) : '—'}</td></tr>}/></Panel>
    <Panel title={tr('report')}><State section="report" {...series} empty={series.data?.buckets.length === 0}>{series.data && <Trends buckets={series.data.buckets} keys={onlineKeys}/>}</State></Panel>
    <Panel title={tr('byAthlete')}><PagedTable section="byAthlete" load={groupsLoad} headers={['athlete',...onlineKeys,'count'].map(k=>tr(k))} render={row=><tr key={row.athleteId}><td>{name(row)}</td>{onlineKeys.map(k=><td key={k}><Money value={row[k]}/></td>)}<td>{new Intl.NumberFormat(language).format(row.count)}</td></tr>}/></Panel>
  </div></FinanceErrorGroup>
}
