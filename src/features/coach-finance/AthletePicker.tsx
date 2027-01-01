import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import Pagination from '../../shared/pagination/Pagination'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import { State } from './FinanceUi'
import { useFinanceCopy } from './copy'

import { athleteName } from './roster'
export default function AthletePicker({ api, selected, onSelect, activeOnly = false, disabled = false }: { api: AthleteApi; selected: Athlete | null; onSelect: (athlete: Athlete | null) => void; activeOnly?: boolean; disabled?: boolean }) {
  const { tr } = useFinanceCopy()
  const [expanded, setExpanded] = useState(false)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState(false)
  const optionsId = useId()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  useEffect(() => {
    if (!expanded) return
    const closeOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setExpanded(false)
    }
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [expanded])
  const load = useCallback((page: number, signal: AbortSignal) => api.athletes({ page, size: 8, q: query, archived: activeOnly ? false : archived }, signal), [api, query, archived, activeOnly])
  const pager = usePaginatedQuery(load, { enabled: expanded && !disabled })
  const displayName = selected ? athleteName(selected) || tr('rosterId', { id: selected.id }) : ''
  return <div className="cf-picker" ref={root}>
    <span className="cf-label">{tr('athlete')}</span>
    <div className="cf-picker-search" data-selected={!!selected}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg>
      <input
        type="search"
        role="combobox"
        aria-label={tr('athlete')}
        aria-expanded={expanded}
        aria-controls={expanded ? optionsId : undefined}
        placeholder={tr(activeOnly?'searchAthletes':'allAthletes')}
        value={expanded ? search : displayName}
        disabled={disabled}
        onFocus={() => { setSearch(''); setExpanded(true) }}
        onChange={event => { setSearch(event.target.value); setExpanded(true) }}
      />
      {selected && <button type="button" className="cf-picker-clear" disabled={disabled} aria-label={tr('clearAthlete')} onClick={() => { onSelect(null); setSearch(''); setExpanded(false) }}>×</button>}
    </div>
    {selected?.archived && <small>{tr('selectedArchived')}</small>}
    {expanded && !disabled && <div className="cf-picker-options" id={optionsId}>
      {!activeOnly && <label className="cf-check"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)}/>{tr('archived')}</label>}
      <State loading={pager.loading && !pager.data} error={pager.error} retry={pager.retry}>
        {pager.data?.content.length === 0 && <p className="cf-muted">{tr('noAthletes')}</p>}
        <div className="cf-picker-list">{pager.data?.content.map(athlete => <button type="button" key={athlete.id} disabled={activeOnly && athlete.archived} onMouseDown={event => event.preventDefault()} onClick={() => { onSelect(athlete); setSearch(''); setExpanded(false) }}>
          <span dir="auto">{athleteName(athlete) || tr('rosterId',{id:athlete.id})}</span><small>{athlete.archived ? tr('archived') : tr('rosterId',{id:athlete.id})}</small>
        </button>)}</div>
        <Pagination page={pager.page} totalPages={pager.totalPages} pendingPage={pager.pendingPage} range={pager.range} onPageChange={page => void pager.goTo(page)}/>
      </State>
    </div>}
  </div>
}
