import SelectionRail from '../../shared/components/ui/SelectionRail'
import { useCallback, useMemo, useState } from 'react'
import Button from '../../shared/components/ui/Button'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import AthletePicker from './AthletePicker'
import { Field, FinanceFilter, State } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { currentMonth, dateRange } from './format'
import JalaliDatePicker from '../../shared/components/ui/JalaliDatePicker'
import { createFinanceApi, type FinanceApi } from './service'
import { AddReceiptDialog, ReverseReceiptDialog } from './ReceiptDialogs'
import { FinanceReportPanel } from './SourcePanels'
import { granularities, paymentMethods, settlementKinds, sources, type FinanceFilters, type Granularity, type PaymentMethod, type PaymentStatus, type Receipt, type SettlementKind, type Source } from './types'
import { useFinanceRead } from './useFinanceRead'
import './finance.css'

export default function CoachFinancePage({ token, roster, rosterId, back }: { token: string; roster: AthleteApi; rosterId?: number; back: () => void }) {
  const api = useMemo(() => createFinanceApi(token), [token])
  const { tr } = useFinanceCopy()
  if (!token) return <p role="status">{tr('unavailable')}</p>
  return rosterId ? <AthleteFinance key={rosterId} api={api} roster={roster} rosterId={rosterId} back={back}/> : <FinanceWorkspace api={api} roster={roster}/>
}
function AthleteFinance({ api, roster, rosterId, back }: { api: FinanceApi; roster: AthleteApi; rosterId: number; back: () => void }) {
  const { tr } = useFinanceCopy()
  const load = useCallback((signal: AbortSignal) => roster.athlete(rosterId,signal),[roster,rosterId])
  const result = useFinanceRead(load)
  return <div className="cf-root"><Button variant="outline" onClick={back}>{tr('backToAthletes')}</Button><State {...result}>{result.data && <FinanceWorkspace api={api} roster={roster} initial={result.data}/>}</State></div>
}
export function FinanceWorkspace({ api, roster, initial = null }: { api: FinanceApi; roster: AthleteApi; initial?: Athlete | null }) {
  const { tr } = useFinanceCopy()
  const [selected,setSelected] = useState(initial)
  const [dates,setDates] = useState(currentMonth)
  const [source,setSource] = useState<Source>('ALL')
  const [granularity,setGranularity] = useState<Granularity>('DAY')
  const [method,setMethod] = useState<PaymentMethod | 'CHECKOUT' | ''>('')
  const [status,setStatus] = useState<PaymentStatus | ''>('')
  const [kind,setKind] = useState<SettlementKind | ''>('')
  const [revision,refresh] = useState(0)
  const [dialog,setDialog] = useState<'add' | Receipt | null>(null)
  const [notice,setNotice] = useState('')
  const period = useMemo(() => dateRange(dates.fromDate,dates.throughDate),[dates])
  const rosterId = selected?.id
  const filters = useMemo<FinanceFilters|null>(()=>period&&{
    ...period,source,granularity,
    ...(rosterId!==undefined?{coachAthleteId:rosterId}:{}),
    ...(source!=='VIGO'&&method?{method}:{}),
    ...(source!=='VIGO'&&status?{status}:{}),
    ...(source==='VIGO'&&kind?{settlementKind:kind}:{}),
  },[period,source,granularity,rosterId,method,status,kind])
  const saved = (message: string) => { setDialog(null); refresh(n=>n+1); setNotice(message) }
  const methods = source==='ALL' ? [...paymentMethods,'CHECKOUT'] : paymentMethods
  const statuses = source==='ALL' ? ['RECORDED','REVERSED','SETTLED'] : ['RECORDED','REVERSED']
  return <div className="cf-root">
    <div className="cf-actions cf-top"><Button disabled={selected?.archived} onClick={() => { setNotice(''); setDialog('add') }}>{tr('add')}</Button></div>
    {notice && <p className="cf-success" role="status">{tr(notice)}</p>}
    <div className="cf-panel">
      <div className="cf-filters">
        <AthletePicker api={roster} selected={selected} onSelect={setSelected}/>
        <Field label={tr('from')}><JalaliDatePicker value={dates.fromDate} onChange={value => setDates(d=>({...d,fromDate:value}))} ariaLabel={tr('from')} className="cf-date-picker"/></Field>
        <Field label={tr('through')}><JalaliDatePicker value={dates.throughDate} onChange={value => setDates(d=>({...d,throughDate:value}))} ariaLabel={tr('through')} className="cf-date-picker"/></Field>
        {source!=='VIGO'&&<>
          <FinanceFilter label={tr('method')} value={method} onChange={value=>setMethod(value as typeof method)} options={[{value:'',label:tr('allMethods')},...methods.map(value=>({value,label:tr(value)}))]}/>
          <FinanceFilter label={tr('status')} value={status} onChange={value=>setStatus(value as typeof status)} options={[{value:'',label:tr('allStatuses')},...statuses.map(value=>({value,label:tr(value)}))]}/>
        </>}
        {source==='VIGO'&&<FinanceFilter label={tr('classification')} value={kind} onChange={value=>setKind(value as typeof kind)} options={[{value:'',label:tr('allKinds')},...settlementKinds.map(value=>({value,label:tr(value)}))]}/>}
        <FinanceFilter label={tr('report')} value={granularity} onChange={value=>setGranularity(value as Granularity)} options={granularities.map(g=>({value:g,label:tr(g)}))}/>
      </div>
      {!period && <p className="cf-error" role="alert">{tr('invalidPeriod')}</p>}
      <div className="cf-tabs" role="group" aria-label={tr('source')}><SelectionRail value={source}/>{sources.map(s=><button type="button" key={s} aria-pressed={source===s} onClick={()=>{if(source!==s){setSource(s);setMethod('');setStatus('');setKind('')}}}>{tr(s)}</button>)}</div>
    </div>
    {filters&&<FinanceReportPanel key={JSON.stringify([filters,revision])} api={api} filters={filters} selected={selected} onReverse={setDialog}/>}
    {dialog === 'add' && <AddReceiptDialog api={api} roster={roster} initial={selected} close={()=>setDialog(null)} saved={receipt=>saved(receipt.status==='REVERSED'?'alreadyReversed':'saved')}/>}
    {dialog && dialog !== 'add' && <ReverseReceiptDialog api={api} receipt={dialog} close={()=>setDialog(null)} saved={()=>saved('reversed')}/>}
  </div>
}
