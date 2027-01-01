import { useCallback, useState, type ReactNode } from 'react'
import Button from '../../shared/components/ui/Button'
import Pagination from '../../shared/pagination/Pagination'
import { pageRange } from '../../shared/pagination/paged-query'
import type { Athlete } from '../athlete-management/api'
import { Modal } from '../athlete-management/ui'
import type { FinanceApi } from './service'
import { useFinanceRead } from './useFinanceRead'
import { athleteName } from './roster'
import { FinanceFilter, FinanceIcon, Money, Panel, State, Totals } from './FinanceUi'
import { FinanceChartPanel } from './FinanceChartPanel'
import { useFinanceCopy } from './copy'
import { financeDate } from './format'
import { athleteSorts, defaultChartSettings, isReceipt, paymentSorts } from './types'
import type { AthleteGroup, AthleteSort, ChartSettings, FinanceFilters, Page, Payment, PaymentSort, Receipt } from './types'

function ReportTable<T>({ page, headers, render, disabled, pendingPage, onPageChange, history=false }: { page: Page<T>; headers: string[]; render: (row: T) => ReactNode; disabled: boolean; pendingPage: number | null; onPageChange: (page: number) => void; history?:boolean }) {
  const { tr } = useFinanceCopy()
  return <>
    {!page.items.length ? <div className="cf-empty"><FinanceIcon name="receipt" size={27}/><p role="status">{tr('empty')}</p></div> : <div className={'cf-table-scroll'+(history?' cf-history-scroll':'')}><table className={history?'cf-history-table':'cf-athlete-table'}><thead><tr>{headers.map((header,i)=><th scope="col" key={i}>{header}</th>)}</tr></thead><tbody>{page.items.map(render)}</tbody></table></div>}
    <Pagination page={page.page} totalPages={page.totalPages} pendingPage={pendingPage} disabled={disabled} range={pageRange(page)} onPageChange={onPageChange}/>
  </>
}
function personName(row:Payment|AthleteGroup,selected:Athlete|null,tr:ReturnType<typeof useFinanceCopy>['tr']) {
  const fallback = row.coachAthleteId!==null ? tr('rosterId',{id:row.coachAthleteId}) : row.athleteId!==null ? tr('athleteId',{id:row.athleteId}) : tr('unknownAthlete')
  const selectedName = selected && (row.coachAthleteId===selected.id || (row.coachAthleteId===null && row.athleteId!==null && row.athleteId===selected.userId)) ? athleteName(selected) : ''
  return row.athleteName || selectedName || fallback
}
function PersonName({ row, selected }: { row: Payment | AthleteGroup; selected: Athlete | null }) {
  const { tr } = useFinanceCopy()
  return <bdi>{personName(row,selected,tr)}</bdi>
}
function Status({row}:{row:Payment}) {
  const {tr}=useFinanceCopy()
  const tone = row.status==='REVERSED'?'void':row.status==='ASSIGNED'?'assignment':row.source==='VIGO'&&row.settlementKind==='TEST'?'test':row.source==='VIGO'&&row.settlementKind==='UNKNOWN'?'neutral':'valid'
  return <div className="cf-status"><span className={'cf-badge cf-'+tone}><i/>{tr(row.status)}</span>{row.source==='VIGO'&&<small>{tr(row.settlementKind)}</small>}</div>
}
function PaymentRow({ row, selected, disabled, onDetails }: { row: Payment; selected: Athlete | null; disabled: boolean; onDetails: (row:Payment)=>void }) {
  const { tr, language } = useFinanceCopy()
  const assignment=row.manualType==='PLAN_ASSIGNMENT'
  const icon = row.source==='VIGO'?'vigo':assignment?'assignment':'receipt'
  return <tr>
    <td className="cf-history-person"><div className="cf-person-cell"><span className={'cf-record-icon cf-record-'+icon}><FinanceIcon name={icon} size={19}/></span><div><strong><PersonName row={row} selected={selected}/></strong>{!isReceipt(row)&&<small dir="auto">{row.plan.title}</small>}</div></div></td>
    <td className="cf-history-type" data-label={tr('source')}><span className="cf-type-label">{tr(row.source)}</span>{row.manualType&&<small>{tr(row.manualType)}</small>}</td>
    <td className="cf-history-amount" data-label={tr('amount')}><strong><Money value={row.amount}/></strong>{assignment&&<small>{tr('assignmentValue')}</small>}</td>
    <td className="cf-history-date" data-label={tr('occurredAt')}><span>{financeDate(row.occurredAt,language)}</span><small>{tr(row.method)}</small></td>
    <td className="cf-history-status" data-label={tr('status')}><Status row={row}/></td>
    <td className="cf-history-action"><button type="button" className="cf-icon-button" title={tr('details')} aria-label={tr('details')+' — '+personName(row,selected,tr)} disabled={disabled} onClick={()=>onDetails(row)}><FinanceIcon name="details" size={19}/></button></td>
  </tr>
}
function PaymentDetails({row,selected,close,onReverse,onOpenSubscription}:{row:Payment;selected:Athlete|null;close:()=>void;onReverse:(row:Receipt)=>void;onOpenSubscription?:(id:number)=>void}) {
  const {tr,language}=useFinanceCopy()
  const date=(v:string)=>financeDate(v,language,true)
  const fields: [string,ReactNode][] = [[tr('id'),<bdi>{row.recordKey}</bdi>],[tr('source'),tr(row.source)+(row.manualType?' · '+tr(row.manualType):'')],[tr('occurredAt'),date(row.occurredAt)],[tr('method'),tr(row.method)]]
  if(isReceipt(row)){
    fields.push([tr('createdAt'),date(row.createdAt)])
    if(row.note)fields.push([tr('note'),row.note])
    if(row.reversedAt)fields.push([tr('voidedAt'),date(row.reversedAt)])
    if(row.reversalReason)fields.push([tr('reason'),row.reversalReason])
  }else if(row.manualType==='PLAN_ASSIGNMENT'){
    fields.push([tr('plan'),row.plan.title],[tr('assignedAt'),date(row.assignedAt)])
    if(row.note)fields.push([tr('note'),row.note])
  }else{
    fields.push([tr('plan'),row.plan.title],[tr('classification'),tr(row.settlementKind)],[tr('activation'),tr(row.subscriptionActivationStatus)])
  }
  return <Modal title={tr('details')} close={close}><div className="cf-payment-detail"><div className="cf-detail-top"><div><strong><PersonName row={row} selected={selected}/></strong><p><Money value={row.amount}/></p></div><Status row={row}/></div>
    {row.manualType==='PLAN_ASSIGNMENT'&&<p className="cf-muted">{tr('assignmentValue')}</p>}
    <dl>{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>)}</dl>
    <div className="cf-actions">
      {isReceipt(row)&&row.status==='RECORDED'&&<Button variant="danger" onClick={()=>{close();onReverse(row)}}><FinanceIcon name="void" size={16}/>{tr('reverse')}</Button>}
      {row.manualType==='PLAN_ASSIGNMENT'&&onOpenSubscription&&<Button variant="outline" onClick={()=>{close();onOpenSubscription(row.subscriptionId)}}>{tr('openSubscription')}</Button>}
      <Button variant="ghost" onClick={close}>{tr('cancel')}</Button>
    </div>
  </div></Modal>
}
export function FinanceReportPanel({ api, filters, selected, onReverse, chartSettings, onChartSettings, onOpenSubscription }: { api: FinanceApi; filters: FinanceFilters; selected: Athlete | null; onReverse: (receipt: Receipt) => void; chartSettings:ChartSettings; onChartSettings:(settings:ChartSettings)=>void; onOpenSubscription?:(id:number)=>void }) {
  const { tr, language } = useFinanceCopy()
  const [pages,setPages] = useState({page:0,athletePage:0})
  const [paymentSort,setPaymentSort]=useState<PaymentSort>('NEWEST')
  const [athleteSort,setAthleteSort]=useState<AthleteSort>('RECEIVED_DESC')
  const [detailKey,setDetailKey]=useState<string>()
  const load = useCallback((signal:AbortSignal)=>api.report({...filters,...defaultChartSettings,...pages,paymentSort,athleteSort,size:20,athleteSize:20},signal),[api,filters,pages,paymentSort,athleteSort])
  const result = useFinanceRead(load)
  const report = result.data ?? (result.loading ? result.previousData : undefined)
  const detail = report?.payments.items.find(row=>row.recordKey===detailKey)
  const number=new Intl.NumberFormat(language)
  return <div className="cf-source" aria-busy={result.loading}>
    {!report ? <State loading={result.loading} error={result.error} retry={result.retry}/> : <>
      <section className="cf-summary"><div className="cf-panel-head"><h3>{tr('summary')}</h3>{result.loading&&<span className="cf-muted" role="status">{tr('loading')}</span>}</div><Totals values={report.summary}/></section>
      <FinanceChartPanel api={api} filters={filters} series={report.series} settings={chartSettings} onSettings={onChartSettings}/>
      <Panel title={tr('history')} action={<FinanceFilter label={tr('sort')} value={paymentSort} options={paymentSorts.map(value=>({value,label:tr(value)}))} onChange={v=>{setPaymentSort(v as PaymentSort);setPages({page:0,athletePage:report.byAthlete.page})}}/>}>
        <ReportTable page={report.payments} history disabled={result.loading} pendingPage={result.loading&&pages.page!==report.payments.page?pages.page:null}
          onPageChange={page=>{setDetailKey(undefined);setPages({page,athletePage:report.byAthlete.page})}}
          headers={['athlete','source','amount','occurredAt','status','details'].map(trKey=>tr(trKey))}
          render={row=><PaymentRow key={row.recordKey} row={row} selected={selected} disabled={result.loading} onDetails={row=>setDetailKey(row.recordKey)}/>}/>
      </Panel>
      <Panel title={tr('byAthlete')} action={<FinanceFilter label={tr('sort')} value={athleteSort} options={athleteSorts.map(value=>({value,label:tr(value)}))} onChange={v=>{setAthleteSort(v as AthleteSort);setPages({page:report.payments.page,athletePage:0})}}/>}>
        <ReportTable page={report.byAthlete} disabled={result.loading} pendingPage={result.loading&&pages.athletePage!==report.byAthlete.page?pages.athletePage:null}
          onPageChange={athletePage=>setPages({page:report.payments.page,athletePage})}
          headers={['athlete','totalReceivedAmount','planAssignmentAmount','manualNetAmount','vigoRealAmount','count'].map(key=>tr(key))}
          render={row=><tr key={row.coachAthleteId===null?'account:'+row.athleteId:'roster:'+row.coachAthleteId}><td className="cf-athlete-name"><strong><PersonName row={row} selected={selected}/></strong></td>{(['totalReceivedAmount','planAssignmentAmount','manualNetAmount','vigoRealAmount'] as const).map(key=><td key={key} className={key==='totalReceivedAmount'?'cf-athlete-received':undefined} data-label={tr(key)}><Money value={row[key]}/></td>)}<td data-label={tr('count')}>{number.format(row.count)}</td></tr>}/>
      </Panel>
      {detail&&<PaymentDetails row={detail} selected={selected} close={()=>setDetailKey(undefined)} onReverse={onReverse} onOpenSubscription={onOpenSubscription}/>}
    </>}
  </div>
}
