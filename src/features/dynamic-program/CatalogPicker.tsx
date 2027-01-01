import { useMemo, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, FilterSelect } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import ProgramLoading from './ProgramLoading'
import Pagination from '../../shared/pagination/Pagination'
import PaginatedContent from '../../shared/pagination/PaginatedContent'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import { isPersianLanguage } from '../../shared/utils/language'
import AnimatedDisclosure from '../coaches/components/AnimatedDisclosure'
import ActionMenu, { ActionMenuIcon } from '../coaches/components/ActionMenu'
import { dynamicProgramService } from './service'
import { dynamicError } from './errors'
import { catalogName, programNumber } from './model'
import { focusEditorPath } from './editor-focus'
import type { CatalogItem, CatalogKind } from './types'
import { canManageCatalogItem, catalogCategories, catalogCategoryLabel, catalogEquipment, primaryCatalogField } from './catalog-model'
import { useCatalogRevision } from './catalog-revision'
import { createCatalogPageLoader, type CatalogScope } from './catalog-query'
import CatalogIcon from './CatalogIcon'
import PlanIcon from '../coaches/components/plans/PlanIcon'
import { Icon } from '../athlete-management/ui'
import CatalogMutationDialog, { type CatalogAction } from './CatalogMutationDialog'
import './dynamic-program.css'
import '../coaches/components/programs.css'

const createLabel = { exercises: 'catalogAddExercise', foods: 'catalogAddFood', supplements: 'catalogAddSupplement' } as const

export function CatalogRow({ item, kind, id, label, fa, disabled, pick, onEdit, onDelete }: {
  item: CatalogItem; kind: CatalogKind; id: string; label: (code: string) => string; fa: boolean; disabled: boolean
  pick?: (item: CatalogItem) => void; onEdit: () => void; onDelete: () => void
}) {
  const personal = canManageCatalogItem(item)
  const name = catalogName(item, fa)
  const otherName = [item.name_fa, item.name_en, item.name].find(value => value && value !== name)
  const n = (value: number | null | undefined) => value == null ? '—' : programNumber(value, fa)
  const macros = [
    ['kcal', item.kcal], ['catalogProteinShort', item.protein_g], ['catalogCarbsShort', item.carb_g], ['catalogFatShort', item.fat_g],
    ...(item.fiber_g == null ? [] : [['catalogFiberShort', item.fiber_g]] as const),
  ] as const
  return <article className="dp-catalog-row" data-catalog-owner={item.owner}>
    <div className="dp-catalog-row-head">
      <span className="dp-catalog-item-icon"><CatalogIcon name={kind} size={20}/></span>
      <div className="dp-catalog-identity">
        <b dir="auto" id={id}>{name}</b>
        {otherName && <small dir="auto">{otherName}</small>}
      </div>
      <div className="dp-catalog-row-tools">
        <Badge className="dp-catalog-owner" variant={personal ? 'success' : 'neutral'}>{personal ? <Icon name="user" size={13}/> : <CatalogIcon name="lock" size={13}/>} {label(personal ? 'own' : 'global')}</Badge>
        {personal && <ActionMenu triggerId={id + '-actions'} label={`${label('catalogMoreActions')}: ${name}`} tooltip={label('catalogMoreActions')} disabled={disabled}>
          <button type="button" className="vg-sub-menu-action" disabled={disabled} onClick={onEdit}><ActionMenuIcon name="edit"/><span>{label('catalogEditAction')}</span></button>
          <button type="button" className="vg-sub-menu-action is-delete" disabled={disabled} onClick={onDelete}><ActionMenuIcon name="delete"/><span>{label('catalogDelete')}</span></button>
        </ActionMenu>}
      </div>
    </div>
    <div className="dp-catalog-details">
      <div className="dp-catalog-meta">
        <span>{label(catalogCategoryLabel(item.category))}</span>
        {kind === 'exercises' && item.equipment_level && <span>{label(item.equipment_level)}</span>}
        {kind === 'exercises' && item.muscle_group && <span dir="auto">{item.muscle_group}</span>}
        {kind === 'supplements' && item.default_unit && <span>{label('unit')}: {label(item.default_unit)}</span>}
      </div>
      {kind === 'foods' && <div className="dp-catalog-nutrition">
        <div className="dp-catalog-serving"><small>{label('catalogPerServing')}</small><strong><bdi>{item.serving_label}</bdi>{item.serving_grams != null && <> · <bdi>{n(item.serving_grams)}</bdi> {label('GRAM')}</>}</strong></div>
        <dl className="dp-catalog-macros">
          {macros.map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd><bdi>{n(value)}</bdi>{key !== 'kcal' && value != null && <small>{label('catalogGramShort')}</small>}</dd></div>)}
        </dl>
      </div>}
      {kind === 'exercises' && item.description && <small className="dp-notes" dir="auto">{item.description}</small>}
      {kind === 'supplements' && item.default_note && <small className="dp-notes" dir="auto">{item.default_note}</small>}
    </div>
    {pick && <div className="dp-catalog-actions dp-catalog-row-actions">
      <Button size="sm" variant="primary" aria-describedby={id} disabled={disabled} onClick={() => pick(item)}><PlanIcon name="plus" size={15}/>{label('add')}</Button>
    </div>}
  </article>
}

export function CatalogBrowser({ token, kind, disabled = false, pick, close }: { token: string; kind: CatalogKind; disabled?: boolean; pick?: (item: CatalogItem | null) => void; close?: () => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const catalogId = useId()
  const [scope, setScope] = useState<CatalogScope>(pick ? 'all' : 'own')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [equipmentLevel, setEquipment] = useState('')
  const [action, setAction] = useState<CatalogAction | null>(null)
  const [notice, setNotice] = useState('')
  const [refresh, setRefresh] = useState(0)
  const revision = useCatalogRevision(kind)
  const searchRef = useRef<HTMLInputElement>(null)
  const actionTrigger = useRef<HTMLElement | null>(null)
  function findName(name: string) {
    setScope('own'); setSearch(name); setQ(name); setCategory(''); setEquipment('')
  }
  function finish(message: string) {
    setAction(null)
    setNotice(message)
    actionTrigger.current = null
    requestAnimationFrame(() => searchRef.current?.focus())
  }
  function clearFilters() {
    setSearch(''); setQ(''); setCategory(''); setEquipment('')
    searchRef.current?.focus()
  }
  function openAction(next: CatalogAction) {
    actionTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setNotice(''); setAction(next)
  }
  function dismissAction() {
    setAction(null)
    requestAnimationFrame(() => {
      const trigger = actionTrigger.current
      if (trigger?.isConnected && !trigger.matches(':disabled')) trigger.focus()
      else searchRef.current?.focus()
      actionTrigger.current = null
    })
  }
  const openCreate = () => openAction({ mode: 'create' })
  useEffect(() => { const timer = window.setTimeout(() => setQ(search), 250); return () => window.clearTimeout(timer) }, [search])
  // Rebuild both the shared pagination cache and personal ownership snapshot
  // whenever a write (including a possibly committed write) invalidates them.
  const load = useMemo(() => createCatalogPageLoader(scope, (page, signal, size) =>
    dynamicProgramService.catalog(token, kind, page, { q, category, equipment_level: equipmentLevel }, signal, size)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scope, token, kind, q, category, equipmentLevel, revision, refresh])
  const result = usePaginatedQuery(load, { revision })
  const error = result.error ? t(dynamicError(result.error, 'catalogError')) : ''
  const waiting = search !== q
  const locked = disabled || !!action
  const rowsDisabled = locked || waiting || result.loading || !!result.error
  const label = (code: string) => t('dynamicProgram.' + code, { defaultValue: code })
  const filtersActive = Boolean(search || category || equipmentLevel)
  const emptyPersonal = scope === 'own' && !filtersActive
  return <div className={`vg-stack dp-catalog ${pick ? 'vg-inset dp-catalog-picker' : 'dp-catalog-management'}`}>
    <div className="dp-catalog-toolbar">
      <div className="dp-catalog-scope" role="group" aria-label={label('catalogTitle')}>
        {(['own', 'all'] as const).map(value => <button key={value} type="button" aria-pressed={scope === value} disabled={locked} onClick={() => { setScope(value); setNotice('') }}>
          <Icon name={value === 'own' ? 'user' : 'globe'} size={17}/>{label(value === 'own' ? 'catalogMine' : 'catalogAll')}
        </button>)}
      </div>
      <div className="dp-catalog-actions">
        <Button className="dp-catalog-primary" disabled={locked} onClick={openCreate}><PlanIcon name="plus"/>{label(createLabel[kind])}</Button>
        {close && <Button size="sm" variant="ghost" disabled={locked} onClick={close}>{label('close')}</Button>}
      </div>
    </div>
    {scope === 'all' && <p className="dp-catalog-hint"><CatalogIcon name="lock" size={16}/>{label('catalogOwnershipHint')}</p>}
    {notice && <p className="dp-catalog-notice" role="status"><PlanIcon name="check" size={18}/>{label(notice)}<button type="button" onClick={() => setNotice('')} aria-label={label('close')}><Icon name="close" size={17}/></button></p>}
    <div className="dp-catalog-filterbar">
      <div className="cw-field dp-catalog-search"><label htmlFor={catalogId + '-search'}>{label('search')}</label><div className="dp-catalog-search-control"><Icon name="search" size={19}/><input id={catalogId + '-search'} ref={searchRef} data-catalog-search type="search" dir="auto" maxLength={120} value={search} placeholder={label('catalogSearchPlaceholder')} onChange={e => setSearch(e.target.value)} disabled={locked}/></div></div>
      <div className="cw-field"><label htmlFor={catalogId + '-category'}>{label('category')}</label><FilterSelect id={catalogId + '-category'} label={label('category')} value={category} onChange={setCategory} disabled={locked} options={[{ value: '', label: label('all') }, ...catalogCategories[kind].map(value => ({ value, label: label(catalogCategoryLabel(value)) }))]}/></div>
      {kind === 'exercises' && <div className="cw-field"><label htmlFor={catalogId + '-equipment'}>{label('equipment')}</label><FilterSelect id={catalogId + '-equipment'} label={label('equipment')} value={equipmentLevel} onChange={setEquipment} disabled={locked} options={[{ value: '', label: label('all') }, ...catalogEquipment.map(value => ({ value, label: label(value) }))]}/></div>}
    </div>
    {filtersActive && <Button size="sm" variant="ghost" className="dp-catalog-clear" disabled={locked} onClick={clearFilters}><Icon name="close" size={15}/>{label('catalogClearFilters')}</Button>}
    <PaginatedContent page={result.page} pendingPage={result.pendingPage} hasData={!!result.data}>
      {!result.data && result.loading ? <ProgramLoading label="loadingCatalog" className="dp-catalog-list dp-catalog-loading">{[1, 2, 3, 4].map(n => <Skeleton className="dp-catalog-skeleton rounded-xl" key={n}/>)}</ProgramLoading> : result.data?.content.length ? <div className="dp-catalog-list" aria-busy={result.loading}>
        {result.data.content.map(item => <CatalogRow key={item.id} id={catalogId + '-' + item.id} item={item} kind={kind} label={label} fa={fa} disabled={rowsDisabled} pick={pick}
          onEdit={() => openAction({ mode: 'edit', item })} onDelete={() => openAction({ mode: 'delete', item })}/>)}
      </div> : !error && !waiting && <div className="dp-catalog-empty" role="status">
        <span className="dp-catalog-empty-icon"><CatalogIcon name={kind} size={30}/></span>
        <h3>{label(emptyPersonal ? 'catalogEmptyOwn' : 'catalogEmptySearch')}</h3>
        <p>{label(emptyPersonal ? 'catalogEmptyOwnHint' : 'catalogEmptySearchHint')}</p>
        {emptyPersonal ? <Button disabled={locked} onClick={openCreate}><PlanIcon name="plus"/>{label(createLabel[kind])}</Button> : filtersActive ? <Button variant="outline" disabled={locked} onClick={clearFilters}>{label('catalogClearFilters')}</Button> : null}
      </div>}
    </PaginatedContent>
    <Pagination page={result.page} totalPages={result.totalPages} range={result.range} pendingPage={result.pendingPage} onPageChange={result.goTo} error={error} onRetry={result.retry} disabled={locked || waiting}/>
    <div className="dp-catalog-actions dp-catalog-footer">
      {pick && <Button variant="secondary" disabled={locked} onClick={() => pick(null)}>{label('custom')}</Button>}
      <Button variant="ghost" size="sm" disabled={locked || waiting || result.loading} onClick={() => setRefresh(old => old + 1)}><PlanIcon name="restore" size={16}/>{label('catalogRefresh')}</Button>
    </div>
    {action && <CatalogMutationDialog token={token} kind={kind} action={action} close={dismissAction}
      onSaved={(item, created) => { findName(String(item[primaryCatalogField(kind)] ?? catalogName(item, fa))); finish(created ? 'catalogCreated' : 'catalogUpdated') }}
      onDeleted={() => finish('catalogDeleted')} onUncertain={name => { if (name) findName(name) }}/>}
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
    if (open && event.key === 'Escape' && !event.defaultPrevented && !(event.target instanceof Element && event.target.closest('dialog'))) { event.preventDefault(); event.stopPropagation(); close() }
  }}>
    <Button data-catalog-trigger variant="outline" disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => open ? close() : setOpen(true)}>{open ? '−' : '+'} {label}</Button>
    <AnimatedDisclosure open={open} id={id}><CatalogBrowser token={token} kind={kind} disabled={disabled || !open} pick={item => { if (!disabled && open) { const path = onPick(item); close(typeof path === 'string' ? path : undefined) } }} close={() => close()}/></AnimatedDisclosure>
  </div>
}
