import { useCallback, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import Pagination from '../../shared/pagination/Pagination'
import PaginatedContent from '../../shared/pagination/PaginatedContent'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import { isPersianLanguage } from '../../shared/utils/language'
import AnimatedDisclosure from '../coaches/components/AnimatedDisclosure'
import { dynamicProgramService } from './service'
import { dynamicError } from './errors'
import { catalogName } from './model'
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
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [equipmentLevel, setEquipment] = useState('')
  useEffect(() => { const timer = window.setTimeout(() => setQ(search), 250); return () => window.clearTimeout(timer) }, [search])
  const load = useCallback((page: number, signal: AbortSignal) => dynamicProgramService.catalog(token, kind, page, { q, category, equipment_level: equipmentLevel }, signal), [token, kind, q, category, equipmentLevel])
  const result = usePaginatedQuery(load)
  const error = result.error ? t(dynamicError(result.error, 'catalogError')) : ''
  const waiting = search !== q
  const label = (code: string) => t('dynamicProgram.' + code)
  return <div className="vg-inset vg-stack dp-catalog">
    <div className="vg-line"><h3 className="font-bold">{label('catalog')}</h3><Button size="sm" variant="ghost" onClick={close}>{label('close')}</Button></div>
    <div className="dp-fields">
      <label className="cw-field"><span>{label('search')}</span><input type="search" maxLength={120} value={search} onChange={e => setSearch(e.target.value)} disabled={disabled}/></label>
      <label className="cw-field"><span>{label('category')}</span><select value={category} onChange={e => setCategory(e.target.value)} disabled={disabled}><option value="">{label('all')}</option>{categories[kind].map(c => <option key={c} value={c}>{label(c === 'PRE_WORKOUT' ? 'PRE_WORKOUT_CATEGORY' : c)}</option>)}</select></label>
      {kind === 'exercises' && <label className="cw-field"><span>{label('equipment')}</span><select value={equipmentLevel} onChange={e => setEquipment(e.target.value)} disabled={disabled}><option value="">{label('all')}</option>{equipment.map(c => <option key={c} value={c}>{label(c)}</option>)}</select></label>}
    </div>
    <PaginatedContent page={result.page} pendingPage={result.pendingPage} hasData={!!result.data}>
      {!result.data && result.loading ? <div className="space-y-2">{[1, 2, 3].map(n => <Skeleton className="h-14 rounded-xl" key={n}/>)}</div> : result.data?.content.length ? <div className="dp-catalog-list">
        {result.data.content.map(item => <article key={item.id} className="dp-catalog-row">
          <div className="min-w-0"><b dir="auto">{catalogName(item, fa)}</b><small className="block">{label(item.category === 'PRE_WORKOUT' && kind === 'supplements' ? 'PRE_WORKOUT_CATEGORY' : item.category)} · {label(item.owner === 'OWN' ? 'own' : 'global')}{item.equipment_level && ' · ' + label(item.equipment_level)}</small>
            {kind === 'foods' && <small className="block">{item.serving_label} · {item.serving_grams} {label('GRAM')} · {item.kcal} {label('kcal')}<br/>{label('protein')}: {item.protein_g} · {label('carbs')}: {item.carb_g} · {label('fat')}: {item.fat_g}</small>}
            {kind === 'exercises' && item.muscle_group && <small dir="auto">{item.muscle_group}</small>}{kind === 'supplements' && item.default_unit && <small className="block">{label('unit')}: {label(item.default_unit)}</small>}
          </div><Button size="sm" variant="outline" disabled={disabled || waiting || result.loading || !!result.error} onClick={() => pick(item)}>{label('add')}</Button>
        </article>)}
      </div> : !error && <p>{label('noResults')}</p>}
    </PaginatedContent>
    <Pagination page={result.page} totalPages={result.totalPages} range={result.range} pendingPage={result.pendingPage} onPageChange={result.goTo} error={error} onRetry={result.retry} disabled={disabled || waiting}/>
    <Button variant="secondary" disabled={disabled} onClick={() => pick(null)}>{label('custom')}</Button>
  </div>
}

export default function CatalogPicker({ token, kind, label, disabled, onPick }: { token: string; kind: CatalogKind; label: string; disabled: boolean; onPick: (item: CatalogItem | null) => void }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  return <div className="vg-stack">
    <Button variant="outline" disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}>{open ? '−' : '+'} {label}</Button>
    <AnimatedDisclosure open={open} id={id}><CatalogSearch token={token} kind={kind} disabled={disabled || !open} pick={item => { onPick(item); setOpen(false) }} close={() => setOpen(false)}/></AnimatedDisclosure>
  </div>
}
