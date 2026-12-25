import { useCallback, useState } from 'react'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import type { Athlete, AthleteApi } from '../athlete-management/api'
import Button from '../../shared/components/ui/Button'
import { Field, State } from './FinanceUi'
import { useFinanceCopy } from './copy'

import { athleteName } from './roster'
export default function AthletePicker({ api, selected, onSelect, activeOnly = false, disabled = false }: { api: AthleteApi; selected: Athlete | null; onSelect: (athlete: Athlete | null) => void; activeOnly?: boolean; disabled?: boolean }) {
  const { tr } = useFinanceCopy()
  const [expanded, setExpanded] = useState(false)
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)
  const load = useCallback((page: number, signal: AbortSignal) => api.athletes({ page, size: 10, q: search.trim(), archived: activeOnly ? false : archived }, signal), [api, search, archived, activeOnly])
  const pager = usePaginatedQuery(load, { enabled: expanded && !disabled })
  return <div className="cf-picker"><span className="cf-label">{tr('athlete')}</span><div className="cf-actions"><Button type="button" variant="outline" disabled={disabled} aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{selected ? athleteName(selected) || tr('rosterId', { id: selected.id }) : tr(activeOnly ? 'selectAthlete' : 'allAthletes')}</Button>{selected && <Button type="button" variant="ghost" disabled={disabled} onClick={() => onSelect(null)}>{tr('clearAthlete')}</Button>}</div>
    {selected?.archived && <small>{tr('selectedArchived')}</small>}
    {expanded && !disabled && <div className="cf-picker-options"><Field label={tr('searchAthletes')}><input value={search} onChange={e => setSearch(e.target.value)}/></Field>{!activeOnly && <label className="cf-check"><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)}/>{tr('archived')}</label>}
      <State loading={pager.loading && !pager.data} error={pager.error} retry={pager.retry}>
        {pager.data?.content.length === 0 && <p>{tr('noAthletes')}</p>}
        <div className="cf-picker-list">{pager.data?.content.map(athlete => <button type="button" key={athlete.id} disabled={activeOnly && athlete.archived} onClick={() => { onSelect(athlete); setExpanded(false) }}><span dir="auto">{athleteName(athlete) || tr('rosterId',{id:athlete.id})}</span><small>{athlete.archived ? tr('archived') : tr('rosterId',{id:athlete.id})}</small></button>)}</div>
        <div className="cf-actions"><Button type="button" size="sm" variant="outline" disabled={pager.loading || pager.page === 0} onClick={() => void pager.goTo(pager.page - 1)}>{tr('previous')}</Button><Button type="button" size="sm" variant="outline" disabled={pager.loading || pager.page + 1 >= pager.totalPages} onClick={() => void pager.goTo(pager.page + 1)}>{tr('next')}</Button></div>
      </State>
    </div>}
  </div>
}
