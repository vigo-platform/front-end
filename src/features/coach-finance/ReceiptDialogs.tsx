import { toAsciiDigits } from '../../shared/utils/verification-code'
import { useRef, useState, type FormEvent } from 'react'
import { Modal } from '../athlete-management/ui'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import Button from '../../shared/components/ui/Button'
import { ApiError } from '../../shared/api/client'
import AthletePicker from './AthletePicker'
import { Field, FinanceErrorText, FinanceFilter, Money } from './FinanceUi'
import { useFinanceCopy } from './copy'
import { tehranInstant, tehranWallTime, tomanToRial } from './format'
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
  return <Modal title={tr('add')} closeDisabled={command.busy || command.uncertain} close={() => { if (!command.inFlight.current && !command.uncertain) close() }}><form className="cf-dialog-form" onSubmit={submit}>
    <p className="cf-muted">{tr('manualOnlyHint')}</p>
    <AthletePicker api={roster} selected={athlete} onSelect={setAthlete} activeOnly disabled={locked}/>
    <Field label={tr('amountInput')}><input dir="ltr" inputMode="decimal" value={amount} maxLength={24} onChange={e => setAmount(toAsciiDigits(e.target.value).replace(/٫/g, '.'))} required disabled={locked}/></Field>
    <FinanceFilter label={tr('method')} value={method} onChange={value => setMethod(value as PaymentMethod)} options={paymentMethods.map(m => ({ value: m, label: tr(m) }))} disabled={locked}/>
    <Field label={tr('paidAt')}><JalaliDatePicker value={paidAt} onChange={setPaidAt} mode="datetime" ariaLabel={tr('paidAt')} className="cf-date-picker" disabled={locked}/></Field>
    <Field label={tr('note')}><textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} disabled={locked}/></Field>
    {validation && <p className="cf-error" role="alert">{tr(validation)}</p>}{!!command.error && <div className="cf-error" role="alert"><FinanceErrorText error={command.error} operation="write"/></div>}{command.uncertain && <p role="status">{tr('actionError')}</p>}
    <div className="cf-actions"><Button type="submit" loading={command.busy}>{tr(command.uncertain ? 'retry' : 'save')}</Button><Button variant="outline" disabled={command.busy || command.uncertain} onClick={close}>{tr('cancel')}</Button></div>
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
