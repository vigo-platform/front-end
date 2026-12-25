import { useState } from 'react'
import { programService } from '../services/program.service'
import type { ProgramDraftSupplementItem, ProgramDraftSupplementSection, ProgramIssue, SupplementCatalogItem, SupplementFrequency, SupplementTiming, SupplementUnit } from '../types/program.types'
import { emptySupplementItem, frequencyLabel, issueCode, issueText, SUPPLEMENT_FREQUENCIES, SUPPLEMENT_TIMINGS, SUPPLEMENT_UNITS, timingLabel } from '../utils/program-draft'
import CatalogPicker from './CatalogPicker'
import { inputClass } from './program-classes'
import { ProgramField } from './ProgramField'

const num = (value: string) => (value.trim() === '' ? null : Number(value))
const label = (fa: boolean, f: string, e: string) => (fa ? f : e)
const LIMIT_ITEMS = 50

/** SUPPLEMENT editor: dose, unit, timing and frequency per item picked from the supplement catalogue. */
export default function SupplementEditor({ token, fa, section, issues, onChange }: {
  token: string
  fa: boolean
  section: ProgramDraftSupplementSection
  issues: ProgramIssue[]
  onChange: (next: ProgramDraftSupplementSection) => void
}) {
  const [picker, setPicker] = useState<number | 'new' | null>(null)
  const items = section.items
  const issue = (path: string) => issueCode(issues, 'supplement.' + path)
  const update = (index: number, patch: Partial<ProgramDraftSupplementItem>) =>
    onChange({ items: items.map((item, i) => (i === index ? { ...item, ...patch } : item)) })

  function pick(supplement: SupplementCatalogItem) {
    if (picker === null) return
    const target = picker
    setPicker(null)
    if (target === 'new') {
      onChange({ items: [...items, { ...emptySupplementItem(items.length + 1), supplement_id: supplement.id, name: supplement.name_fa, unit: supplement.default_unit }] })
    } else {
      update(target, { supplement_id: supplement.id, name: supplement.name_fa, unit: supplement.default_unit })
    }
  }

  return <div className="space-y-3">
    {issue('items') && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-xs text-danger-fg">{issueText(issue('items'), fa)}</p>}
    {items.length === 0 && <p className="rounded-2xl border border-dashed border-border-default p-4 text-sm text-fg-secondary">
      {label(fa, 'هنوز مکملی اضافه نشده است.', 'No supplement added yet.')}
    </p>}
    {items.map((item, index) => {
      const prefix = `items[${index}]`
      const itemIssue = (field: string) => issue(`${prefix}.${field}`)
      return <div key={index} className="space-y-3 rounded-2xl border border-border-default bg-surface p-4">
        <div className="flex flex-wrap items-end gap-2">
          {item.supplement_id != null
            ? <>
                <p className="min-h-10 flex-1 py-2 text-sm font-bold text-fg">{item.name} <span className="text-xs font-normal text-fg-muted">#{item.supplement_id.toLocaleString(fa ? 'fa' : 'en')}</span></p>
                <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-fg" onClick={() => setPicker(index)}>
                  {label(fa, 'تغییر از کاتالوگ', 'Change from catalogue')}
                </button>
              </>
            : <ProgramField label={label(fa, 'نام مکمل اختصاصی', 'Custom supplement name')} issue={itemIssue('name')} className="min-w-36 flex-1">
                <input className={inputClass} value={item.name} maxLength={120} onChange={event => update(index, { name: event.target.value })} />
              </ProgramField>}
          {item.supplement_id == null && <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-fg" onClick={() => setPicker(index)}>
            {label(fa, 'انتخاب از کاتالوگ', 'Pick from catalogue')}
          </button>}
          <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-danger-fg" onClick={() => { setPicker(null); onChange({ items: items.filter((_, i) => i !== index) }) }}>
            {label(fa, 'حذف مکمل', 'Remove supplement')}
          </button>
        </div>
        {itemIssue('supplement_id') && <p role="alert" className="text-[11px] text-danger-fg">{issueText(itemIssue('supplement_id'), fa)}</p>}
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <ProgramField label={label(fa, 'مقدار', 'Dose')} issue={itemIssue('dose')}>
            <input className={inputClass} type="number" min={0.01} max={10000} step={0.01} value={item.dose ?? ''} onChange={event => update(index, { dose: num(event.target.value) })} />
          </ProgramField>
          <ProgramField label={label(fa, 'واحد', 'Unit')} issue={itemIssue('unit')}>
            <select className={inputClass} value={item.unit ?? ''} onChange={event => update(index, { unit: (event.target.value || null) as SupplementUnit | null })}>
              <option value="">—</option>
              {SUPPLEMENT_UNITS.map(unit => <option key={unit} value={unit}>{unit}</option>)}
            </select>
          </ProgramField>
          <ProgramField label={label(fa, 'زمان مصرف', 'Timing')} issue={itemIssue('timing')}>
            <select className={inputClass} value={item.timing ?? ''} onChange={event => update(index, { timing: (event.target.value || null) as SupplementTiming | null })}>
              <option value="">—</option>
              {SUPPLEMENT_TIMINGS.map(timing => <option key={timing} value={timing}>{timingLabel(timing, fa)}</option>)}
            </select>
          </ProgramField>
          <ProgramField label={label(fa, 'تکرار', 'Frequency')} issue={itemIssue('frequency')}>
            <select className={inputClass} value={item.frequency ?? ''} onChange={event => update(index, { frequency: (event.target.value || null) as SupplementFrequency | null })}>
              <option value="">—</option>
              {SUPPLEMENT_FREQUENCIES.map(frequency => <option key={frequency} value={frequency}>{frequencyLabel(frequency, fa)}</option>)}
            </select>
          </ProgramField>
          <ProgramField label={label(fa, 'یادداشت (اختیاری)', 'Notes (optional)')} issue={itemIssue('notes')}>
            <input className={inputClass} value={item.notes ?? ''} maxLength={400} onChange={event => update(index, { notes: event.target.value || null })} />
          </ProgramField>
        </div>
        {picker === index && <CatalogPicker<SupplementCatalogItem>
          fa={fa}
          label={label(fa, 'انتخاب مکمل از کاتالوگ', 'Pick a supplement from the catalogue')}
          placeholder={label(fa, 'نام مکمل…', 'Supplement name…')}
          title={supplement => (fa ? supplement.name_fa : supplement.name_en || supplement.name_fa)}
          load={(q, page) => programService.supplements(token, { q: q || undefined, page, size: 10 })}
          onSelect={pick}
        />}
      </div>
    })}
    {picker === 'new' && <CatalogPicker<SupplementCatalogItem>
      fa={fa}
      label={label(fa, 'انتخاب مکمل از کاتالوگ', 'Pick a supplement from the catalogue')}
      placeholder={label(fa, 'نام مکمل…', 'Supplement name…')}
      title={supplement => (fa ? supplement.name_fa : supplement.name_en || supplement.name_fa)}
      load={(q, page) => programService.supplements(token, { q: q || undefined, page, size: 10 })}
      onSelect={pick}
    />}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={items.length >= LIMIT_ITEMS} className="min-h-10 rounded-xl bg-brand px-4 text-xs font-bold text-on-brand disabled:opacity-60" onClick={() => setPicker('new')}>
        {label(fa, 'افزودن مکمل از کاتالوگ', 'Add supplement from catalogue')}
      </button>
      <button type="button" disabled={items.length >= LIMIT_ITEMS} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-60"
        onClick={() => onChange({ items: [...items, emptySupplementItem(items.length + 1)] })}>
        {label(fa, 'افزودن مکمل اختصاصی', 'Add custom supplement')}
      </button>
    </div>
  </div>
}
