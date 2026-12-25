import { useCallback, useMemo, useState } from 'react'
import Button from '../../shared/components/ui/Button'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import AthletePicker from './AthletePicker'
import { Field, Panel, State } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { currentMonth, dateRange } from './format'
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
  const [source,setSource] = useState<Source>('ALL')
  const [granularity,setGranularity] = useState<Granularity>('DAY')
  const [method,setMethod] = useState<PaymentMethod | 'CHECKOUT' | ''>('')
  const [kind,setKind] = useState<SettlementKind | ''>('')
  const [revision,refresh] = useState(0)
  const [dialog,setDialog] = useState<'add' | Receipt | null>(null)
  const [notice,setNotice] = useState('')
  const period = useMemo(() => dateRange(dates.fromDate,dates.throughDate),[dates])
  const manual = useMemo(() => period && { ...period, ...(selected ? { coachAthleteId: selected.id } : {}), ...(method && method !== 'CHECKOUT' ? { method } : {}) },[period,selected,method])
  const online = useMemo(() => period && { ...period, ...(selected?.userId ? { athleteId: selected.userId } : {}), ...(method === 'CHECKOUT' ? { method: 'CHECKOUT' as const } : {}), ...(kind ? { settlementKind: kind } : {}) },[period,selected,method,kind])
  const manualApplicable = method !== 'CHECKOUT' && !kind
  const onlineApplicable = !method || method === 'CHECKOUT'
  const saved = (message: string) => { setDialog(null); refresh(n=>n+1); setNotice(message) }
  return <div className="cf-root">
    <div className="cf-actions cf-top"><p className="cf-muted">{tr('currency')}</p><Button disabled={selected?.archived} onClick={() => { setNotice(''); setDialog('add') }}>{tr('add')}</Button></div>
    {notice && <p className="cf-success" role="status">{tr(notice)}</p>}
    <div className="cf-panel">
      <div className="cf-filters">
        <AthletePicker api={roster} selected={selected} onSelect={setSelected}/>
        <Field label={tr('from')}><input type="date" value={dates.fromDate} onChange={e => setDates(d=>({...d,fromDate:e.target.value}))}/></Field>
        <Field label={tr('through')}><input type="date" value={dates.throughDate} onChange={e => setDates(d=>({...d,throughDate:e.target.value}))}/></Field>
        <Field label={tr('method')}><select value={method} onChange={e => setMethod(e.target.value as typeof method)}><option value="">{tr('allMethods')}</option>{source !== 'ONLINE' && paymentMethods.map(m=><option key={m} value={m}>{tr(m)}</option>)}{source !== 'MANUAL' && <option value="CHECKOUT">{tr('CHECKOUT')}</option>}</select></Field>
        {source !== 'MANUAL' && <Field label={tr('classification')}><select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="">{tr('allKinds')}</option>{settlementKinds.map(k=><option key={k} value={k}>{tr(k)}</option>)}</select></Field>}
        <Field label={tr('report')}><select value={granularity} onChange={e=>setGranularity(e.target.value as Granularity)}>{granularities.map(g=><option key={g} value={g}>{tr(g)}</option>)}</select></Field>
      </div>
      <p className="cf-muted">{tr('periodHint')}</p>
      {!period && <p className="cf-error" role="alert">{tr('invalidPeriod')}</p>}
      <div className="cf-tabs" role="group" aria-label={tr('source')}>{(['ALL','MANUAL','ONLINE'] as const).map(s=><button type="button" key={s} aria-pressed={source===s} onClick={()=>{setSource(s); if(s==='MANUAL'){setKind('');if(method==='CHECKOUT')setMethod('')} if(s==='ONLINE'&&method!=='CHECKOUT')setMethod('')}}>{tr(s.toLowerCase())}</button>)}</div>
    </div>
    {period && source !== 'ONLINE' && (manualApplicable && manual ? <ManualPanel api={api} roster={roster} filters={manual} granularity={granularity} selected={selected} revision={revision} onReverse={setDialog}/> : <Panel title={tr('manual')}><p>{tr('incompatible')}</p></Panel>)}
    {period && source !== 'MANUAL' && (selected && !selected.userId ? <Panel title={tr('online')}><p>{tr('offline')}</p></Panel> : onlineApplicable && online ? <OnlinePanel api={api} filters={online} granularity={granularity} selected={selected}/> : <Panel title={tr('online')}><p>{tr('incompatible')}</p></Panel>)}
    {dialog === 'add' && <AddReceiptDialog api={api} roster={roster} initial={selected} close={()=>setDialog(null)} saved={()=>saved('saved')}/>}
    {dialog && dialog !== 'add' && <ReverseReceiptDialog api={api} receipt={dialog} close={()=>setDialog(null)} saved={()=>saved('reversed')}/>}
  </div>
}
