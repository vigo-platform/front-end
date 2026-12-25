import { useCallback, useMemo, useState } from 'react'
import Button from '../../shared/components/ui/Button'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import AthletePicker from './AthletePicker'
import { Field, FinanceFilter, Panel, State } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { currentMonth, dateRange } from './format'
import JalaliDatePicker from '../../shared/components/ui/JalaliDatePicker'
import { createFinanceApi, type FinanceApi } from './service'
import { AddReceiptDialog, ReverseReceiptDialog } from './ReceiptDialogs'
import { ManualPanel, OnlinePanel } from './SourcePanels'
import { granularities, paymentMethods, settlementKinds, type Granularity, type PaymentMethod, type Receipt, type SettlementKind, type Source } from './types'
import { useFinanceRead } from './useFinanceRead'
import './finance.css'

import { financeEnabled } from './config'

export default function CoachFinancePage({ token, roster, rosterId, back }: { token: string; roster: AthleteApi; rosterId?: number; back: () => void }) {
  const api = useMemo(() => createFinanceApi(token), [token])
  const { tr } = useFinanceCopy()
  if (!financeEnabled || !token) return <p role="status">{tr('unavailable')}</p>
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
  const [source,setSource] = useState<Source>('MANUAL')
  const [granularity,setGranularity] = useState<Granularity>('DAY')
  const [method,setMethod] = useState<PaymentMethod | 'CHECKOUT' | ''>('')
  const [kind,setKind] = useState<SettlementKind | ''>('')
  const [revision,refresh] = useState(0)
  const [dialog,setDialog] = useState<'add' | Receipt | null>(null)
  const [notice,setNotice] = useState('')
  const period = useMemo(() => dateRange(dates.fromDate,dates.throughDate),[dates])
  const manual = useMemo(() => period && { ...period, ...(selected ? { coachAthleteId: selected.id } : {}), ...(method && method !== 'CHECKOUT' ? { method } : {}) },[period,selected,method])
  const online = useMemo(() => period && { ...period, ...(selected?.userId ? { athleteId: selected.userId } : {}), ...(method === 'CHECKOUT' ? { method: 'CHECKOUT' as const } : {}), ...(kind ? { settlementKind: kind } : {}) },[period,selected,method,kind])
  const saved = (message: string) => { setDialog(null); refresh(n=>n+1); setNotice(message) }
  return <div className="cf-root">
    <div className="cf-actions cf-top"><p className="cf-muted">{tr('currency')}</p><Button disabled={selected?.archived} onClick={() => { setNotice(''); setDialog('add') }}>{tr('add')}</Button></div>
    {notice && <p className="cf-success" role="status">{tr(notice)}</p>}
    <div className="cf-panel">
      <div className="cf-filters">
        <AthletePicker api={roster} selected={selected} onSelect={setSelected}/>
        <Field label={tr('from')}><JalaliDatePicker value={dates.fromDate} onChange={value => setDates(d=>({...d,fromDate:value}))} ariaLabel={tr('from')} className="cf-date-picker"/></Field>
        <Field label={tr('through')}><JalaliDatePicker value={dates.throughDate} onChange={value => setDates(d=>({...d,throughDate:value}))} ariaLabel={tr('through')} className="cf-date-picker"/></Field>
        <FinanceFilter label={tr('method')} value={method} onChange={value => setMethod(value as typeof method)} options={[
          { value: '', label: tr('allMethods') },
          ...(source === 'MANUAL' ? paymentMethods.map(m=>({value:m,label:tr(m)})) : [{value:'CHECKOUT',label:tr('CHECKOUT')}]),
        ]}/>
        {source === 'ONLINE' && <FinanceFilter label={tr('classification')} value={kind} onChange={value=>setKind(value as typeof kind)} options={[{value:'',label:tr('allKinds')},...settlementKinds.map(k=>({value:k,label:tr(k)}))]}/>}
        <FinanceFilter label={tr('report')} value={granularity} onChange={value=>setGranularity(value as Granularity)} options={granularities.map(g=>({value:g,label:tr(g)}))}/>
      </div>
      <p className="cf-muted">{tr('periodHint')}</p>
      {!period && <p className="cf-error" role="alert">{tr('invalidPeriod')}</p>}
      <div className="cf-tabs" role="group" aria-label={tr('source')}>{(['MANUAL','ONLINE'] as const).map(s=><button type="button" key={s} aria-pressed={source===s} onClick={()=>{setSource(s);setMethod('');setKind('')}}>{tr(s.toLowerCase())}</button>)}</div>
    </div>
    {period && source === 'MANUAL' && manual && <ManualPanel api={api} roster={roster} filters={manual} granularity={granularity} selected={selected} revision={revision} onReverse={setDialog}/>}
    {period && source === 'ONLINE' && (selected && !selected.userId ? <Panel title={tr('online')}><p>{tr('offline')}</p></Panel> : online && <OnlinePanel api={api} filters={online} granularity={granularity} selected={selected}/> )}
    {dialog === 'add' && <AddReceiptDialog api={api} roster={roster} initial={selected} close={()=>setDialog(null)} saved={()=>saved('saved')}/>}
    {dialog && dialog !== 'add' && <ReverseReceiptDialog api={api} receipt={dialog} close={()=>setDialog(null)} saved={()=>saved('reversed')}/>}
  </div>
}
