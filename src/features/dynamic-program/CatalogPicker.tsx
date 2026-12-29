import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, FilterSelect } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import ProgramLoading from './ProgramLoading'
import Pagination from '../../shared/pagination/Pagination'
import PaginatedContent from '../../shared/pagination/PaginatedContent'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import { isPersianLanguage } from '../../shared/utils/language'
import AnimatedDisclosure from '../coaches/components/AnimatedDisclosure'
import { dynamicProgramService } from './service'
import { deliveryIssue, dynamicError } from './errors'
import DeliveryIssues from './DeliveryIssues'
import { catalogName, programNumber } from './model'
import { focusEditorPath } from './editor-focus'
import type { CatalogItem, CatalogKind } from './types'

const categories: Record<CatalogKind, string[]> = {
  exercises: ['STRENGTH', 'CARDIO', 'MOBILITY', 'CORE', 'FLEXIBILITY', 'PLYOMETRIC'],
  foods: ['PROTEIN', 'CARBOHYDRATE', 'FAT', 'VEGETABLE', 'FRUIT', 'DAIRY', 'LEGUME', 'GRAIN', 'BEVERAGE', 'OTHER'],
  supplements: ['PROTEIN', 'CREATINE', 'VITAMIN', 'MINERAL', 'OMEGA', 'AMINO_ACID', 'PRE_WORKOUT', 'OTHER'],
}
const equipment = ['NONE', 'BASIC', 'ADVANCED', 'GYM']

function CatalogSearch({ token, kind, disabled, pick, close }: { token: string; kind: CatalogKind; disabled: boolean; pick: (item: CatalogItem | null) => void; close: () => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const catalogId = useId()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [equipmentLevel, setEquipment] = useState('')
  useEffect(() => { const timer = window.setTimeout(() => setQ(search), 250); return () => window.clearTimeout(timer) }, [search])
  const load = useCallback((page: number, signal: AbortSignal) => dynamicProgramService.catalog(token, kind, page, { q, category, equipment_level: equipmentLevel }, signal), [token, kind, q, category, equipmentLevel])
  const result = usePaginatedQuery(load)
  const error = result.error ? t(dynamicError(result.error, 'catalogError')) : ''
  const waiting = search !== q
  const label = (code: string) => t('dynamicProgram.' + code, { defaultValue: code })
  const n = (value: number | null | undefined) => value == null ? '—' : programNumber(value, fa)
  return <div className="vg-inset vg-stack dp-catalog">
    <div className="vg-line"><h3 className="font-bold">{label('catalog')}</h3><Button size="sm" variant="ghost" onClick={close}>{label('close')}</Button></div>
    <div className="dp-fields">
      <div className="cw-field"><label htmlFor={catalogId + '-search'}>{label('search')}</label><input id={catalogId + '-search'} data-catalog-search type="search" dir="auto" maxLength={120} value={search} onChange={e => setSearch(e.target.value)} disabled={disabled}/></div>
      <div className="cw-field"><label htmlFor={catalogId + '-category'}>{label('category')}</label><FilterSelect id={catalogId + '-category'} label={label('category')} value={category} onChange={setCategory} disabled={disabled} options={[{ value: '', label: label('all') }, ...categories[kind].map(value => ({ value, label: label(value === 'PRE_WORKOUT' ? 'PRE_WORKOUT_CATEGORY' : value) }))]}/></div>
      {kind === 'exercises' && <div className="cw-field"><label htmlFor={catalogId + '-equipment'}>{label('equipment')}</label><FilterSelect id={catalogId + '-equipment'} label={label('equipment')} value={equipmentLevel} onChange={setEquipment} disabled={disabled} options={[{ value: '', label: label('all') }, ...equipment.map(value => ({ value, label: label(value) }))]}/></div>}
    </div>
    <PaginatedContent page={result.page} pendingPage={result.pendingPage} hasData={!!result.data}>
      {!result.data && result.loading ? <ProgramLoading label="loadingCatalog" className="space-y-2">{[1, 2, 3].map(n => <Skeleton className="h-14 rounded-xl" key={n}/>)}</ProgramLoading> : result.data?.content.length ? <div className="dp-catalog-list">
        {result.data.content.map(item => <article key={item.id} className="dp-catalog-row">
          <div className="min-w-0"><b dir="auto" id={catalogId + '-' + item.id}>{catalogName(item, fa)}</b><small className="block">{label(item.category === 'PRE_WORKOUT' && kind === 'supplements' ? 'PRE_WORKOUT_CATEGORY' : item.category)} · {label(item.owner === 'OWN' ? 'own' : 'global')}{item.equipment_level && ' · ' + label(item.equipment_level)}</small>
            {kind === 'foods' && <small className="block"><bdi>{item.serving_label}</bdi> · {n(item.serving_grams)} {label('GRAM')} · {n(item.kcal)} {label('kcal')}<br/>{label('protein')}: {n(item.protein_g)} · {label('carbs')}: {n(item.carb_g)} · {label('fat')}: {n(item.fat_g)}</small>}
            {kind === 'exercises' && item.muscle_group && <small dir="auto">{item.muscle_group}</small>}{kind === 'supplements' && item.default_unit && <small className="block">{label('unit')}: {label(item.default_unit)}</small>}
          </div><Button size="sm" variant="outline" aria-describedby={catalogId + '-' + item.id} disabled={disabled || waiting || result.loading || !!result.error} onClick={() => pick(item)}>{label('add')}</Button>
        </article>)}
      </div> : !error && <p role="status">{label('noResults')}</p>}
    </PaginatedContent>
    {!!result.error && <DeliveryIssues issues={[deliveryIssue('catalog',result.error)]} includeSummary={false}/>}
    <Pagination page={result.page} totalPages={result.totalPages} range={result.range} pendingPage={result.pendingPage} onPageChange={result.goTo} error={error} onRetry={result.retry} disabled={disabled || waiting}/>
    <Button variant="secondary" disabled={disabled} onClick={() => pick(null)}>{label('custom')}</Button>
  </div>
}

export default function CatalogPicker({ token, kind, label, disabled, onPick }: { token: string; kind: CatalogKind; label: string; disabled: boolean; onPick: (item: CatalogItem | null) => void | string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open && !disabled) root.current?.querySelector<HTMLElement>('[data-catalog-search]')?.focus()
  }, [open, disabled])
  function close(focusPath?: string) {
    const editor = root.current?.closest('.dp-fieldset')
    setOpen(false)
    // The newly added row is mounted after this event; focus it, not closing content.
    requestAnimationFrame(() => {
      if (focusPath && editor?.isConnected && focusEditorPath(editor, focusPath)) return
      root.current?.querySelector<HTMLElement>('[data-catalog-trigger]:not(:disabled)')?.focus()
    })
  }
  return <div className="vg-stack" ref={root} data-row-add-root onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
  }}>
    <Button data-catalog-trigger variant="outline" disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => open ? close() : setOpen(true)}>{open ? '−' : '+'} {label}</Button>
    <AnimatedDisclosure open={open} id={id}><CatalogSearch token={token} kind={kind} disabled={disabled || !open} pick={item => { if (!disabled && open) { const path = onPick(item); close(typeof path === 'string' ? path : undefined) } }} close={() => close()}/></AnimatedDisclosure>
  </div>
}
