import { useCallback, useMemo, useState } from 'react'
import Button from '../../shared/components/ui/Button'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import type { ManagedCoachPlan } from '../coaches/types/coach.types'
import AthletePicker from './AthletePicker'
import { Field, FinanceFilter, FinanceIcon, State } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { currentMonth, dateRange } from './format'
import JalaliDatePicker from '../../shared/components/ui/JalaliDatePicker'
import { createFinanceApi, type FinanceApi } from './service'
import { AddReceiptDialog, ReverseReceiptDialog } from './ReceiptDialogs'
import { FinanceReportPanel } from './SourcePanels'
import { defaultChartSettings, paymentMethods, settlementKinds, type ChartSettings, type FinanceFilters, type ManualType, type PaymentStatus, type RecordMethod, type Receipt, type SettlementKind, type Source } from './types'
import { useFinanceRead } from './useFinanceRead'
import './finance.css'

type Navigation = { plans?: ManagedCoachPlan[]; onOpenSubscription?: (id:number)=>void }
export default function CoachFinancePage({ token, roster, rosterId, back, plans, onOpenSubscription }: { token: string; roster: AthleteApi; rosterId?: number; back: () => void } & Navigation) {
  const api = useMemo(() => createFinanceApi(token), [token])
  const { tr } = useFinanceCopy()
  if (!token) return <p role="status">{tr('unavailable')}</p>
  const props={api,roster,plans,onOpenSubscription}
  return rosterId ? <AthleteFinance key={rosterId} {...props} rosterId={rosterId} back={back}/> : <FinanceWorkspace {...props}/>
}
function AthleteFinance({ api, roster, rosterId, back, plans, onOpenSubscription }: { api: FinanceApi; roster: AthleteApi; rosterId: number; back: () => void } & Navigation) {
  const { tr } = useFinanceCopy()
  const load = useCallback((signal: AbortSignal) => roster.athlete(rosterId,signal),[roster,rosterId])
  const result = useFinanceRead(load)
  return <div className="cf-root"><Button className="cf-back" variant="ghost" size="sm" onClick={back}>{tr('backToAthletes')}</Button><State {...result}>{result.data && <FinanceWorkspace api={api} roster={roster} initial={result.data} plans={plans} onOpenSubscription={onOpenSubscription}/>}</State></div>
}
type SourceOption = Source | ManualType
export function FinanceWorkspace({ api, roster, initial = null, plans = [], onOpenSubscription }: { api: FinanceApi; roster: AthleteApi; initial?: Athlete | null } & Navigation) {
  const { tr, language } = useFinanceCopy()
  const [selected,setSelected] = useState(initial)
  const [dates,setDates] = useState(currentMonth)
  const [category,setCategory] = useState<SourceOption>('ALL')
  const [method,setMethod] = useState<RecordMethod | ''>('')
  const [status,setStatus] = useState<PaymentStatus | ''>('')
  const [kind,setKind] = useState<SettlementKind | ''>('')
  const [planId,setPlanId] = useState('')
  const [advanced,setAdvanced] = useState(false)
  const [chartSettings,setChartSettings] = useState<ChartSettings>(defaultChartSettings)
  const [revision,refresh] = useState(0)
  const [dialog,setDialog] = useState<'add' | Receipt | null>(null)
  const [notice,setNotice] = useState('')
  const period = useMemo(() => dateRange(dates.fromDate,dates.throughDate),[dates])
  const manualType = category==='PLAN_ASSIGNMENT'||category==='MANUAL_ENTRY'?category:undefined
  const source: Source = category==='ALL'||category==='VIGO'?category:'MANUAL'
  const methods: RecordMethod[] = category==='VIGO'?['CHECKOUT']:category==='PLAN_ASSIGNMENT'?['ASSIGNMENT']:category==='MANUAL_ENTRY'?[...paymentMethods]:source==='MANUAL'?[...paymentMethods,'ASSIGNMENT']:[...paymentMethods,'CHECKOUT','ASSIGNMENT']
  const statuses: PaymentStatus[] = category==='VIGO'?['SETTLED']:category==='PLAN_ASSIGNMENT'?['ASSIGNED']:category==='MANUAL_ENTRY'?['RECORDED','REVERSED']:source==='MANUAL'?['RECORDED','REVERSED','ASSIGNED']:['RECORDED','REVERSED','SETTLED','ASSIGNED']
  const rosterId = selected?.id
  const filters = useMemo<FinanceFilters|null>(()=>period&&{
    ...period,source,
    ...(manualType?{manualType}:{}),
    ...(rosterId!==undefined?{coachAthleteId:rosterId}:{}),
    ...(planId?{planId:Number(planId)}:{}),
    ...(method?{method}:{}),
    ...(status?{status}:{}),
    ...(kind?{settlementKind:kind}:{}),
  },[period,source,manualType,rosterId,planId,method,status,kind])
  const saved = (message: string) => { setDialog(null); refresh(n=>n+1); setNotice(message) }
  const clearAdvanced = () => {setMethod('');setStatus('');setKind('');setPlanId('')}
  const reset = () => {setCategory('ALL');setSelected(initial);setDates(currentMonth());clearAdvanced()}
  const extraCount = [method,status,kind,planId].filter(Boolean).length
  const sourceOptions: SourceOption[] = ['ALL','VIGO','MANUAL','PLAN_ASSIGNMENT','MANUAL_ENTRY']
  const sourceLabel = (value:SourceOption) => value==='PLAN_ASSIGNMENT'||value==='MANUAL_ENTRY'?tr('MANUAL')+' · '+tr(value):tr(value)
  return <div className="cf-root">
    <header className="cf-page-heading"><div><h1>{tr(initial?'athleteHistory':'title')}</h1><p>{tr('description')}</p></div><Button className="cf-add" disabled={selected?.archived} onClick={() => {setNotice('');setDialog('add')}}><FinanceIcon name="plus" size={18}/>{tr('add')}</Button></header>
    {notice && <p className="cf-success" role="status">{tr(notice)}</p>}
    <section className="cf-filter-panel">
      <div className="cf-filter-main">
        <FinanceFilter label={tr('source')} value={category} onChange={v=>{setCategory(v as SourceOption);clearAdvanced()}} options={sourceOptions.map(value=>({value,label:sourceLabel(value)}))}/>
        <AthletePicker api={roster} selected={selected} onSelect={setSelected}/>
        <Field label={tr('from')}><JalaliDatePicker value={dates.fromDate} onChange={value => setDates(d=>({...d,fromDate:value}))} ariaLabel={tr('from')} className="cf-date-picker"/></Field>
        <Field label={tr('through')}><JalaliDatePicker value={dates.throughDate} onChange={value => setDates(d=>({...d,throughDate:value}))} ariaLabel={tr('through')} className="cf-date-picker"/></Field>
        <div className="cf-filter-actions">
          <button type="button" className="cf-more-button" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><FinanceIcon name="filter" size={16}/>{tr('advanced')}{extraCount>0&&<b>{new Intl.NumberFormat(language).format(extraCount)}</b>}</button>
          <button type="button" className="cf-icon-button" title={tr('reset')} aria-label={tr('reset')} onClick={reset}><FinanceIcon name="reset" size={16}/></button>
        </div>
      </div>
      {advanced&&<div className="cf-filter-advanced">
        <FinanceFilter label={tr('method')} value={method} onChange={v=>setMethod(v as typeof method)} options={[{value:'',label:tr('allMethods')},...methods.map(value=>({value,label:tr(value)}))]}/>
        <FinanceFilter label={tr('status')} value={status} onChange={v=>setStatus(v as typeof status)} options={[{value:'',label:tr('allStatuses')},...statuses.map(value=>({value,label:tr(value)}))]}/>
        {source!=='MANUAL'&&<FinanceFilter label={tr('classification')} value={kind} onChange={v=>setKind(v as typeof kind)} options={[{value:'',label:tr('allKinds')},...settlementKinds.map(value=>({value,label:tr(value)}))]}/>}
        {category!=='MANUAL_ENTRY'&&<FinanceFilter label={tr('plan')} value={planId} onChange={setPlanId} options={[{value:'',label:tr('allPlans')},...plans.map(plan=>({value:String(plan.planId),label:plan.title}))]}/>}
      </div>}
      {!period && <p className="cf-error" role="alert">{tr('invalidPeriod')}</p>}
    </section>
    {filters&&<FinanceReportPanel key={JSON.stringify([filters,revision])} api={api} filters={filters} selected={selected} onReverse={setDialog} chartSettings={chartSettings} onChartSettings={setChartSettings} onOpenSubscription={onOpenSubscription}/>}
    {dialog === 'add' && <AddReceiptDialog api={api} roster={roster} initial={selected} close={()=>setDialog(null)} saved={()=>saved('saved')}/>}
    {dialog && dialog !== 'add' && <ReverseReceiptDialog api={api} receipt={dialog} close={()=>setDialog(null)} saved={()=>saved('reversed')}/>}
  </div>
}
