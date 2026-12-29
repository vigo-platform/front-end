import { useCallback, useState, type ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import Pagination from '../../shared/pagination/Pagination'
import { pageRange } from '../../shared/pagination/paged-query'
import type { Athlete } from '../athlete-management/api'
import type { FinanceApi } from './service'
import { useFinanceRead } from './useFinanceRead'
import { athleteName } from './roster'
import { Money, Panel, State, Totals, Trends } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { financeDate } from './format'
import { summaryKeys, trendKeys } from './types'
import type { AthleteGroup, FinanceFilters, Page, Payment, Receipt } from './types'

function ReportTable<T>({ page, headers, render, disabled, pendingPage, onPageChange }: { page: Page<T>; headers: string[]; render: (row: T) => ReactNode; disabled: boolean; pendingPage: number | null; onPageChange: (page: number) => void }) {
  const { tr } = useFinanceCopy()
  return <>
    {!page.items.length ? <p className="cf-state" role="status">{tr('empty')}</p> : <div className="cf-table-scroll"><table><thead><tr>{headers.map((header,i)=><th scope="col" key={i}>{header}</th>)}</tr></thead><tbody>{page.items.map(render)}</tbody></table></div>}
    <Pagination page={page.page} totalPages={page.totalPages} pendingPage={pendingPage} disabled={disabled} range={pageRange(page)} onPageChange={onPageChange}/>
  </>
}
function identityKey(row: Payment | AthleteGroup) {
  return row.coachAthleteId===null ? `account:${row.athleteId}` : `roster:${row.coachAthleteId}`
}
function PersonName({ row, selected }: { row: Payment | AthleteGroup; selected: Athlete | null }) {
  const { tr } = useFinanceCopy()
  const fallback = row.coachAthleteId!==null ? tr('rosterId',{id:row.coachAthleteId}) : tr('athleteId',{id:row.athleteId})
  const selectedName = selected && (row.coachAthleteId===selected.id || (row.coachAthleteId===null && row.athleteId!==null && row.athleteId===selected.userId)) ? athleteName(selected) : ''
  return <bdi>{row.athleteName || selectedName || fallback}</bdi>
}
function PaymentRow({ row, selected, disabled, onReverse }: { row: Payment; selected: Athlete | null; disabled: boolean; onReverse: (receipt: Receipt) => void }) {
  const { tr, language } = useFinanceCopy()
  return <tr>
    <td><PersonName row={row} selected={selected}/>{row.source==='VIGO'&&<small className="cf-row-plan" dir="auto">{row.plan.title}</small>}</td>
    <td><span className="cf-badge">{tr(row.source)}</span></td>
    <td><Money value={row.amount}/></td>
    <td>{tr(row.method)}</td>
    <td>{financeDate(row.paidAt,language,true)}</td>
    <td><span className={'cf-badge '+(row.status==='REVERSED'?'cf-void':'cf-valid')}>{tr(row.status)}</span>
      {row.source==='VIGO'&&<div className="cf-classification"><span className={'cf-badge '+(row.settlementKind==='TEST'?'cf-test':row.settlementKind==='REAL'?'cf-valid':'')}>{tr(row.settlementKind)}</span></div>}</td>
    <td><details><summary>{tr('details')}</summary><p>{tr('id')}: <bdi>{row.id}</bdi></p>
      {row.source==='MANUAL' ? <>
        <p>{tr('createdAt')}: {financeDate(row.createdAt,language,true)}</p>
        {row.note&&<p dir="auto">{row.note}</p>}
        {row.reversedAt&&<p>{tr('voidedAt')}: {financeDate(row.reversedAt,language,true)}</p>}
        {row.reversalReason&&<p dir="auto">{row.reversalReason}</p>}
      </> : <><p>{tr('plan')}: <bdi>{row.plan.title}</bdi></p><p>{tr('activation')}: {row.subscriptionActivationStatus?tr(row.subscriptionActivationStatus):'—'}</p></>}
    </details>
      {row.source==='MANUAL'&&row.status==='RECORDED'&&<Button variant="danger" size="sm" disabled={disabled} onClick={()=>onReverse(row)}>{tr('reverse')}</Button>}
    </td>
  </tr>
}
/** Mounted per effective filter/revision; pagination alone may retain the prior snapshot while loading. */
export function FinanceReportPanel({ api, filters, selected, onReverse }: { api: FinanceApi; filters: FinanceFilters; selected: Athlete | null; onReverse: (receipt: Receipt) => void }) {
  const { tr, language } = useFinanceCopy()
  const [pages,setPages] = useState({page:0,athletePage:0})
  const load = useCallback((signal:AbortSignal)=>api.report({...filters,...pages,size:20,athleteSize:20},signal),[api,filters,pages])
  const result = useFinanceRead(load)
  const report = result.data ?? (result.loading ? result.previousData : undefined)
  const keys = summaryKeys(filters.source)
  const trends = trendKeys(filters.source)
  return <div className="cf-source" aria-busy={result.loading}>
    {!report ? <State loading={result.loading} error={result.error} retry={result.retry}/> : <>
      {result.loading&&<p className="cf-muted" role="status">{tr('loading')}</p>}
      <Panel title={tr('summary')}><Totals values={report.summary} keys={keys}/><p className="cf-muted">{tr('totalsHint')}</p></Panel>
      <Panel title={tr('history')}>
        <ReportTable page={report.payments} disabled={result.loading} pendingPage={result.loading&&pages.page!==report.payments.page?pages.page:null}
          onPageChange={page=>setPages({page,athletePage:report.byAthlete.page})}
          headers={['athlete','source','amount','method','paidAt','status','details'].map(trKey=>tr(trKey))}
          render={row=><PaymentRow key={`${row.source}:${row.id}`} row={row} selected={selected} disabled={result.loading} onReverse={onReverse}/>}/>
      </Panel>
      <Panel title={tr('report')}><State empty={!report.series.buckets.length}><Trends buckets={report.series.buckets} keys={trends}/></State></Panel>
      <Panel title={tr('byAthlete')}>
        <ReportTable page={report.byAthlete} disabled={result.loading} pendingPage={result.loading&&pages.athletePage!==report.byAthlete.page?pages.athletePage:null}
          onPageChange={athletePage=>setPages({page:report.payments.page,athletePage})}
          headers={['athlete',...keys,'count'].map(key=>tr(key))}
          render={row=><tr key={identityKey(row)}><td><PersonName row={row} selected={selected}/></td>{keys.map(key=><td key={key}><Money value={row[key]}/></td>)}<td>{new Intl.NumberFormat(language).format(row.count)}</td></tr>}/>
      </Panel>
    </>}
  </div>
}
