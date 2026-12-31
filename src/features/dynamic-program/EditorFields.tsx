import LocalizedInput from '../../shared/components/forms/LocalizedInput'
import { useContext, useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FilterSelect } from '../../shared/components/ui'
import { isPersianLanguage } from '../../shared/utils/language'
import { toPersianDigits } from '../../shared/utils/date'
import { IssueContext } from './issue-context'
interface FieldControl {
  id: string
  'aria-invalid'?: true
  'aria-describedby'?: string
}
export function Field({ label, path, required = false, hint, children }: { label: string; path: string; required?: boolean; hint?: string; children: (props: FieldControl) => ReactNode }) {
  const { t } = useTranslation()
  const id = useId()
  const issues = useContext(IssueContext).filter(i => i.path === path)
  const describedBy = [hint && id + '-hint', issues.length && id + '-errors'].filter(Boolean).join(' ')
  return <div className="cw-field dp-field" data-issue-path={path} data-invalid={!!issues.length}>
    <label htmlFor={id}>{t('dynamicProgram.' + label)}{required && <span aria-hidden="true" className="dp-required"> *</span>}</label>
    {children({ id, 'aria-invalid': issues.length ? true : undefined, 'aria-describedby': describedBy || undefined })}
    {hint && <small id={id + '-hint'}>{t('dynamicProgram.' + hint)}</small>}
    {issues.length > 0 && <div id={id + '-errors'}>{issues.map((i, index) => <small className="cw-field-error" key={index}>{t('dynamicProgram.' + (i.code === 'REQUIRED' && path.endsWith('.duration_seconds') ? 'repsOrDuration' : i.code), { defaultValue: t('dynamicProgram.unknownIssue') })}</small>)}</div>}
  </div>
}
export function TextField({ label, path, value, onChange, max = 120, multiline = false, required = false }: { label: string; path: string; value?: string | null; onChange: (value: string) => void; max?: number; multiline?: boolean; required?: boolean }) {
  return <Field label={label} path={path} required={required}>{props => multiline
    ? <textarea {...props} dir="auto" required={required} rows={2} maxLength={max} value={value ?? ''} onChange={e => onChange(e.target.value)}/>
    : <input {...props} dir="auto" required={required} type="text" maxLength={max} value={value ?? ''} onChange={e => onChange(e.target.value)}/>}</Field>
}
export function NumberField({ label, path, value, onChange, min, max, step = 1, required = false, hint }: { label: string; path: string; value?: number | null; onChange: (value: number | null) => void; min: number; max: number; step?: number; required?: boolean; hint?: string }) {
  return <Field label={label} path={path} required={required} hint={hint}>{props => <LocalizedInput {...props} required={required} type="number" dir="ltr" inputMode={step < 1 ? 'decimal' : 'numeric'} min={min} max={max} step={step} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}/>}</Field>
}
export function Choice({ label, path, value, options, onChange, disabled }: { label: string; path: string; value: string; options: string[]; onChange: (value: string) => void; disabled: boolean }) {
  const { t } = useTranslation()
  return <Field label={label} path={path} required>{props => <FilterSelect {...props} label={t('dynamicProgram.' + label)} disabled={disabled} value={value} onChange={onChange} options={options.map(value => ({ value, label: t('dynamicProgram.' + value) }))}/>}</Field>
}
export function MealTime({ path, value, disabled, onChange }: { path: string; value?: string | null; disabled: boolean; onChange: (value: string) => void }) {
  const { t, i18n } = useTranslation()
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? '')
  const [hour, minute] = valid ? value!.split(':') : ['', '']
  const choices = (count: number) => Array.from({ length: count }, (_, number) => {
    const value = String(number).padStart(2, '0')
    return { value, label: isPersianLanguage(i18n) ? toPersianDigits(value) : value }
  })
  return <Field label="time" path={path}>{props => <div dir="ltr" className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5">
    <FilterSelect compact {...props} label={t('dynamicProgram.timeHour')} disabled={disabled} value={hour}
      options={[{ value: '', label: t('dynamicProgram.timeUnset') }, ...choices(24)]}
      onChange={next => onChange(next ? next + ':' + (minute || '00') : '')}/>
    <span aria-hidden="true" className="text-fg-muted">:</span>
    <FilterSelect compact aria-describedby={props['aria-describedby']} aria-invalid={props['aria-invalid']} label={t('dynamicProgram.timeMinute')} disabled={disabled || !hour} value={minute}
      options={choices(60)} onChange={next => onChange(hour + ':' + next)}/>
  </div>}</Field>
}
