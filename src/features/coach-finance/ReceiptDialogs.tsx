import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Modal } from '../athlete-management/ui'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import Button from '../../shared/components/ui/Button'
import { ApiError } from '../../shared/api/client'
import AthletePicker from './AthletePicker'
import { Field, FinanceErrorText, FinanceFilter, FinanceIcon, Money } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { editTomanInput, formatTomanInput, tehranInstant, tehranWallTime, tomanToRial } from './format'
import { paymentMethods, type PaymentMethod, type Receipt } from './types'
import JalaliDatePicker from '../../shared/components/ui/JalaliDatePicker'
import type { FinanceApi } from './service'

/** One UUID per logical payload, preserved on retry of the same operation. */
function useReceiptCommand(onSuccess: () => void) {
  const keys = useRef(new Map<string, string>())
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()
  const [uncertain, setUncertain] = useState(false)
  async function run<T extends object>(payload: T, send: (body: T & { idempotencyKey: string }) => Promise<unknown>) {
    if (inFlight.current) return
    const signature = JSON.stringify(payload)
    const key = keys.current.get(signature) ?? crypto.randomUUID()
    keys.current.set(signature, key)
    inFlight.current = true
    setBusy(true); setError(undefined)
    try { await send({ ...payload, idempotencyKey: key }); onSuccess() }
    catch (cause) {
      const knownRejected = cause instanceof ApiError && [400, 401, 403, 404, 409, 422].includes(cause.status)
      setUncertain(previous => previous || !knownRejected)
      setError(cause)
    } finally { inFlight.current = false; setBusy(false) }
  }
  return { busy, error, uncertain, run, inFlight }
}
function TomanInput({ value, onChange, disabled, invalid }: {value:string; onChange:(value:string)=>void; disabled:boolean; invalid:boolean}) {
  const {tr}=useFinanceCopy()
  const inputRef=useRef<HTMLInputElement>(null)
  const caret=useRef<number|null>(null)
  useLayoutEffect(()=>{
    const input=inputRef.current
    if(input&&caret.current!==null&&document.activeElement===input) input.setSelectionRange(caret.current,caret.current)
    caret.current=null
  },[value])
  return <div dir="ltr" className="cf-amount-control">
    <input ref={inputRef} type="text" inputMode="decimal" dir="ltr" autoComplete="off" placeholder="0" value={formatTomanInput(value)} maxLength={32} required disabled={disabled} aria-label={tr('amountInput')} aria-invalid={invalid||undefined} onChange={event=>{
      const input=event.currentTarget
      const next=editTomanInput(value,input.value,input.selectionStart??input.value.length,(event.nativeEvent as InputEvent).inputType??'')
      caret.current=next.caret
      input.value=next.formatted
      input.setSelectionRange(next.caret,next.caret)
      onChange(next.raw)
    }}/>
    <span className="cf-amount-unit" dir="auto">{tr('toman')}</span>
  </div>
}
export function AddReceiptDialog({ api, roster, initial, close, saved }: { api: FinanceApi; roster: AthleteApi; initial: Athlete | null; close: () => void; saved: () => void }) {
  const { tr } = useFinanceCopy()
  const [athlete, setAthlete] = useState(initial?.archived ? null : initial)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [paidAt, setPaidAt] = useState(tehranWallTime)
  const [note, setNote] = useState('')
  const [validation, setValidation] = useState('')
  const command = useReceiptCommand(saved)
  const locked = command.busy || command.uncertain
  const previewAmount = tomanToRial(amount)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (command.inFlight.current) return
    const rial = tomanToRial(amount)
    const date = tehranInstant(paidAt)
    const invalid = !athlete || athlete.archived ? 'selectAthlete' : rial === null ? 'invalidAmount' : !date || Date.parse(date) > Date.now() ? 'invalidDate' : note.length > 500 ? 'invalidNote' : ''
    setValidation(invalid)
    if (invalid || !athlete || rial === null || !date) return
    await command.run({ coachAthleteId: athlete.id, amount: rial, currency: 'IRR' as const, method, paidAt: date, ...(note.trim() ? { note: note.trim() } : {}) }, api.create)
  }
  return <Modal className="cf-receipt-modal" title={tr('add')} closeDisabled={command.busy || command.uncertain} close={() => { if (!command.inFlight.current && !command.uncertain) close() }}><form className="cf-dialog-form cf-receipt-form" onSubmit={submit}>
    <p className="cf-receipt-hint"><FinanceIcon name="receipt" size={17}/>{tr('manualOnlyHint')}</p>
    <AthletePicker api={roster} selected={athlete} onSelect={value=>{setAthlete(value);setValidation('')}} activeOnly disabled={locked}/>
    <div className="cf-amount-card">
      <Field label={tr('amount')}><TomanInput value={amount} onChange={value=>{setAmount(value);setValidation('')}} disabled={locked} invalid={validation==='invalidAmount'}/></Field>
      <div className="cf-amount-caption"><span>{tr('reportAmountPreview')}</span><strong>{previewAmount===null?'—':<Money value={previewAmount}/>}</strong></div>
    </div>
    <div className="cf-receipt-fields">
      <FinanceFilter label={tr('method')} value={method} onChange={value => setMethod(value as PaymentMethod)} options={paymentMethods.map(m => ({ value: m, label: tr(m) }))} disabled={locked}/>
      <Field label={tr('paidAt')}><JalaliDatePicker value={paidAt} onChange={setPaidAt} mode="datetime" ariaLabel={tr('paidAt')} className="cf-date-picker" disabled={locked}/></Field>
    </div>
    <Field label={tr('note')}><textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} disabled={locked} rows={2}/></Field>
    {validation && <p className="cf-error" role="alert">{tr(validation)}</p>}{!!command.error && <div className="cf-error" role="alert"><FinanceErrorText error={command.error} operation="write"/></div>}{command.uncertain && <p role="status">{tr('actionError')}</p>}
    <div className="cf-actions cf-receipt-actions"><Button type="submit" loading={command.busy}><FinanceIcon name="receipt" size={17}/>{tr(command.uncertain ? 'retry' : 'save')}</Button><Button variant="outline" disabled={command.busy || command.uncertain} onClick={close}>{tr('cancel')}</Button></div>
  </form></Modal>
}
export function ReverseReceiptDialog({ api, receipt, close, saved }: { api: FinanceApi; receipt: Receipt; close: () => void; saved: () => void }) {
  const { tr } = useFinanceCopy()
  const [reason, setReason] = useState('')
  const [invalid, setInvalid] = useState(false)
  const command = useReceiptCommand(saved)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (command.inFlight.current) return
    if (!reason.trim() || reason.length > 500) { setInvalid(true); return }
    setInvalid(false)
    await command.run({ reason: reason.trim() }, body => api.reverse(receipt.id,body))
  }
  return <Modal title={tr('reverse')} closeDisabled={command.busy || command.uncertain} close={() => { if (!command.inFlight.current && !command.uncertain) close() }}><form className="cf-dialog-form" onSubmit={submit}>
    <p>{tr('reverseHint')}</p><strong><Money value={receipt.amount}/></strong>
    <Field label={tr('reason')}><textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} disabled={command.busy || command.uncertain}/></Field>
    {invalid && <p className="cf-error" role="alert">{tr('invalidReason')}</p>}{!!command.error && <div className="cf-error" role="alert"><FinanceErrorText error={command.error} operation="write"/></div>}{command.uncertain && <p>{tr('actionError')}</p>}
    <div className="cf-actions"><Button type="submit" variant="danger" loading={command.busy}>{tr(command.uncertain ? 'retry' : 'confirmReverse')}</Button><Button variant="outline" disabled={command.busy || command.uncertain} onClick={close}>{tr('cancel')}</Button></div>
  </form></Modal>
}
