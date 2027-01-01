import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, FilterSelect } from '../../shared/components/ui'
import { ApiError } from '../../shared/api/client'
import { isPersianLanguage } from '../../shared/utils/language'
import { Modal } from '../athlete-management/ui'
import PlanIcon from '../coaches/components/plans/PlanIcon'
import CatalogIcon from './CatalogIcon'
import { catalogCategoryLabel, catalogFields, initialCatalogValues, parseCatalogValues, primaryCatalogField } from './catalog-model'
import { dynamicError, writeOutcomeUncertain } from './errors'
import { catalogName, validationIssues } from './model'
import { dynamicProgramService } from './service'
import type { CatalogItem, CatalogKind, ProgramIssue } from './types'

export type CatalogAction = { mode: 'create' } | { mode: 'edit' | 'delete'; item: CatalogItem }

export default function CatalogMutationDialog({ token, kind, action, close, onSaved, onDeleted, onUncertain }: {
  token: string; kind: CatalogKind; action: CatalogAction; close: () => void
  onSaved: (item: CatalogItem, created: boolean) => void; onDeleted: () => void
  onUncertain: (search?: string) => void
}) {
  const { t, i18n } = useTranslation()
  const label = (code: string) => t('dynamicProgram.' + code)
  const item = action.mode === 'create' ? undefined : action.item
  const editing = action.mode === 'edit'
  const deleting = action.mode === 'delete'
  const [values, setValues] = useState(() => initialCatalogValues(kind, item))
  const [issues, setIssues] = useState<ProgramIssue[]>([])
  const [error, setError] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const parsed = parseCatalogValues(kind, values, item)
  const sections = kind === 'foods' ? [
    { label: 'catalogItemDetails', fields: catalogFields[kind].slice(0, 3) },
    { label: 'catalogServing', fields: catalogFields[kind].slice(3, 5) },
    { label: 'catalogNutritionValues', fields: catalogFields[kind].slice(5) },
  ] : [{ label: 'catalogItemDetails', fields: catalogFields[kind] }]
  const newLabel = kind === 'exercises' ? 'catalogAddExercise' : kind === 'foods' ? 'catalogAddFood' : 'catalogAddSupplement'
  const unchanged = editing && !parsed.issues.length && !Object.keys(parsed.body).length
  const dismiss = () => { if (!running.current) close() }

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>(deleting ? '[data-catalog-cancel]' : 'input:not(:disabled)')?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [deleting])

  function showIssues(next: ProgramIssue[]) {
    setIssues(next)
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (running.current || busy || blocked || unchanged) return
    setError('')
    if (!deleting && parsed.issues.length) {
      showIssues(parsed.issues)
      setError('dynamicProgram.validation')
      return
    }
    setIssues([])
    running.current = true
    setBusy(true)
    try {
      if (deleting && item) {
        await dynamicProgramService.deleteCatalogItem(token, kind, item)
        onDeleted()
      } else {
        const saved = editing && item
          ? await dynamicProgramService.updateCatalogItem(token, kind, item, parsed.body)
          : await dynamicProgramService.createCatalogItem(token, kind, parsed.body)
        onSaved(saved, !editing)
      }
    } catch (cause) {
      if (writeOutcomeUncertain(cause)) {
        setError('dynamicProgram.catalogWriteUncertain')
        setBlocked(true)
        onUncertain(deleting ? undefined : values[primaryCatalogField(kind)]?.trim())
      } else if (cause instanceof ApiError && cause.status === 404) {
        setError('dynamicProgram.catalogUnavailable')
        setBlocked(true)
      } else if (cause instanceof ApiError && cause.code === 'CATALOG_NAME_CONFLICT') {
        setError('dynamicProgram.catalogNameConflict')
        showIssues([{ path: primaryCatalogField(kind), code: 'catalogNameConflict' }])
      } else {
        setError(dynamicError(cause, deleting ? 'catalogDeleteError' : 'catalogSaveError'))
        if (cause instanceof ApiError && cause.code === 'VALIDATION_FAILED') showIssues(validationIssues(cause.data))
      }
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return <Modal title={label(deleting ? 'catalogDeleteTitle' : editing ? 'catalogEdit' : newLabel)} close={dismiss} closeDisabled={busy}>
    <form className="vg-stack dp-catalog-form" ref={formRef} onSubmit={submit} noValidate aria-busy={busy}>
      {deleting && item ? <>
        <div className="dp-catalog-delete-summary"><CatalogIcon name="trash" size={22}/><b dir="auto">{catalogName(item, isPersianLanguage(i18n))}</b></div>
        <p>{label('catalogDeleteDraft')}</p>
        <div className="dp-catalog-form-note"><PlanIcon name="info"/><span>{label('catalogDeleteSafe')}</span></div>
      </> : <>
        {sections.map((section, index) => <fieldset key={section.label} className={'dp-fieldset dp-catalog-form-fields' + (index ? ' dp-catalog-form-group' : '')} disabled={busy || blocked}>
          {sections.length > 1 && <legend>{label(section.label)}</legend>}
          {section.label === 'catalogNutritionValues' && <p className="dp-catalog-full">{label('catalogServingHint')}</p>}
          {section.fields.map(field => {
            const id = formId + '-' + field.key
            const fieldIssues = issues.filter(issue => issue.path === field.key)
            const update = (value: string) => {
              setValues(old => ({ ...old, [field.key]: value }))
              setIssues(old => old.filter(issue => issue.path !== field.key))
              setError('')
            }
            const control = {
              id, value: values[field.key] ?? '',
              'aria-invalid': fieldIssues.length > 0 || undefined,
              'aria-describedby': fieldIssues.length ? id + '-error' : undefined,
            }
            const common = { ...control, required: field.required,
              // Keep the text (including a trailing decimal separator) intact during
              // editing; the shared parser normalizes it only for validation/submit.
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(event.target.value)
            }
            return <div key={field.key} className={'cw-field dp-field' + (field.type === 'textarea' ? ' dp-catalog-full' : '')} data-invalid={fieldIssues.length > 0}>
              <label htmlFor={id}>{label(field.label)}{field.required && <span className="dp-required" aria-hidden="true"> *</span>}</label>
              {field.type === 'choice' ? <FilterSelect {...control} label={label(field.label)} disabled={busy || blocked} onChange={update}
                options={[{ value: '', label: label('catalogSelect') }, ...field.options.map(value => ({ value, label: label(catalogCategoryLabel(value)) }))]}/>
                : field.type === 'textarea' ? <textarea {...common} rows={3} dir="auto" maxLength={field.max}/>
                : field.type === 'number' ? <input {...common} type="text" inputMode="decimal" dir="ltr" autoComplete="off" spellCheck={false} placeholder={field.scale === 2 ? '0.00' : '0.0'} maxLength={24}/>
                : <input {...common} type="text" dir="auto" maxLength={field.max}/>}
              {!!fieldIssues.length && <div id={id + '-error'}>{fieldIssues.map((issue, i) => <small className="cw-field-error" key={i}>{t('dynamicProgram.' + issue.code, { defaultValue: label('unknownIssue') })}</small>)}</div>}
            </div>
          })}
        </fieldset>)}
        {editing && <div className="dp-catalog-form-note"><PlanIcon name="info"/><span>{label('catalogEditHint')}</span></div>}
      </>}
      {error && <p className="cw-alert" role="alert">{t(error)}</p>}
      <div className="dp-catalog-actions">
        <Button type="button" variant="outline" data-catalog-cancel disabled={busy} onClick={dismiss}>{label(blocked ? 'close' : 'catalogCancel')}</Button>
        <Button type="submit" variant={deleting ? 'danger' : 'primary'} loading={busy} disabled={blocked || unchanged}>{label(deleting ? 'catalogDelete' : 'catalogSave')}</Button>
      </div>
    </form>
  </Modal>
}
