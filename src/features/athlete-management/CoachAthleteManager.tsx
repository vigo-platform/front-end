import { toLatinKeyboard, toAsciiDigits } from '../../shared/utils/verification-code'
import SelectionRail from '../../shared/components/ui/SelectionRail'
import PaginatedContent from '../../shared/pagination/PaginatedContent'
import Pagination from '../../shared/pagination/Pagination'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Spinner, Skeleton } from '../../shared/components/feedback'
import FilterSelect from '../../shared/components/ui/FilterSelect'
import { useTranslation } from 'react-i18next'
import { athleteStatuses, invitationStatuses, errorKey, type Athlete, type AthleteApi, type Invitation, type Lookup, type Page, type Update } from './api'
import { Badge, Button, DirectoryStatus, Field, Icon, Modal, type IconName } from './ui'
import ActionMenu from '../coaches/components/ActionMenu'
import RecordActionButton from '../coaches/components/RecordActionButton'
import PlanIcon from '../coaches/components/plans/PlanIcon'
import './athlete-directory.css'
import { asciiDigits, control, dateText } from './utils'

export type View = 'athletes' | 'invitations' | 'archive'
type AthleteShortcut = 'edit' | 'archiveAction' | 'restore' | 'send' | 'resend' | 'revoke'
type Panel = { kind: 'add' } | { kind: 'athlete' | 'invitation'; id: number; mode?: AthleteShortcut } | { kind: 'receipt'; invitation: Invitation }
type Read<T> = { data?: T; error?: string }
function useRead<T>(load: (signal: AbortSignal) => Promise<T>, refreshKey?: string | number) {
  const [state, setState] = useState<{ load: typeof load; result: Read<T> }>()
  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ load, result: { data } })
    }).catch(error => {
      if (!controller.signal.aborted) setState({ load, result: { error: errorKey(error) } })
    })
    return () => controller.abort()
  }, [load, refreshKey])
  return state?.load === load ? state.result : {}
}

export default function CoachAthleteManager({ api, view, selectedId, onViewChange, onOpenPrograms, onOpenFinance, showHeading = true }: { api: AthleteApi; view: View; selectedId?: number; onViewChange: (view: View, athleteId?: number) => void; onOpenPrograms: (rosterId: number) => void; onOpenFinance?: (rosterId: number) => void; showHeading?: boolean }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [panel, setPanel] = useState<Panel>()
  const [revision, refresh] = useState(0)
  const [notice, setNotice] = useState(false)
  const loadStats = useCallback(async (signal: AbortSignal) => {
    const totals = await Promise.all(['', 'CONNECTED', 'INVITED', 'MANUAL'].map(status => api.athletes({ page: 0, size: 1, archived: false, status }, signal)))
    return totals.map(result => result.totalElements)
  }, [api])
  const stats = useRead(loadStats, revision)
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value)
  const saved = (invitation?: Invitation) => {
    refresh(value => value + 1)
    setNotice(true)
    setPanel(invitation?.code ? { kind: 'receipt', invitation } : undefined)
  }
  return <section className="vigo-roster min-w-0 space-y-4">
    <div className="vigo-roster-heading">
      {showHeading && <h1>{t('title')}</h1>}
      <Button variant="primary" onClick={() => { setNotice(false); setPanel({ kind: 'add' }) }}><Icon name="plus" size={18}/>{t('add')}</Button>
    </div>
    <dl className="vigo-roster-totals">
      {(['total', 'connected', 'pending', 'manual'] as const).map((stat, index) => <div key={stat}>
        <dt>{t(stat)}</dt>
        <dd>{stats.data ? number(stats.data[index]) : stats.error ? '—' : <Skeleton className="h-6 w-10"/>}</dd>
      </div>)}
    </dl>
    {stats.error && <div className="flex items-center gap-3 text-sm text-danger-fg" role="status">{t(stats.error)}<Button onClick={() => refresh(value => value + 1)}>{t('retry')}</Button></div>}
    {notice && <p role="status" className="rounded-xl border border-success-border bg-success-surface p-3 text-sm text-success-fg">{t('done')}</p>}
    <div className="vigo-athlete-directory overflow-hidden rounded-[20px] border border-border-default bg-surface">
      <div role="group" className="roster-switch" aria-label={t('management')}>
        <SelectionRail value={view} mode="underline" />
        {([['athletes', 'users'], ['invitations', 'mail'], ['archive', 'archive']] as [View, IconName][]).map(([tab, icon]) => <button key={tab} type="button" aria-pressed={tab === view} onClick={() => onViewChange(tab)} ><Icon name={icon} size={17}/>{t(tab)}</button>)}
      </div>
      <Directory programs={onOpenPrograms} finance={onOpenFinance} key={view + (selectedId ?? '')} selectedId={selectedId} clearScope={() => onViewChange(view)} history={id => onViewChange('invitations', id)} api={api} view={view} revision={revision} open={setPanel}/>
    </div>
    {panel && <Modal title={t(('mode' in panel && panel.mode) || { add: 'add', athlete: 'details', invitation: 'invitationDetails', receipt: 'receipt' }[panel.kind])} close={() => setPanel(undefined)}>
      {panel.kind === 'add' && <AddAthlete api={api} onSaved={invitation => { setPanel(undefined); onViewChange('athletes'); saved(invitation ?? undefined) }} close={() => setPanel(undefined)}/>}
      {panel.kind === 'athlete' && <AthleteDetails mode={panel.mode} key={panel.id} id={panel.id} api={api} revision={revision} saved={saved} close={() => setPanel(undefined)}/>}
      {panel.kind === 'invitation' && <InvitationDetails mode={panel.mode} key={panel.id} id={panel.id} api={api} revision={revision} saved={saved} close={() => setPanel(undefined)}/>}
      {panel.kind === 'receipt' && <InvitationInfo invitation={panel.invitation} receipt/>}
    </Modal>}
  </section>
}

function Directory({ api, view, selectedId, clearScope, history, revision, open, programs, finance }: { selectedId?: number; clearScope: () => void; history:(id:number)=>void; programs:(id:number)=>void; finance?:(id:number)=>void; api: AthleteApi; view: View; revision: number; open: (p: Panel) => void }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [source, setSource] = useState('')
  const [status, setStatus] = useState('')
  const [athleteId, setAthleteId] = useState('')
  const [sort, setSort] = useState('createdAt,desc')
  const invites = view === 'invitations'
  const [filters, setFilters] = useState(false)
  const pageSize = 6
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(asciiDigits(search.trim())), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const load = useCallback((page: number, signal: AbortSignal): Promise<Page<Athlete | Invitation>> => {
    const params = { q, sort, status, page, size: pageSize }
    if (selectedId && !invites) return api.athlete(selectedId, signal).then(athlete => ({
      content: [athlete], page: 0, size: pageSize, totalElements: 1, totalPages: 1,
    }))
    return invites
      ? api.invitations({ ...params, athleteId: selectedId ?? (athleteId ? Number(athleteId) : undefined) }, signal)
      : api.athletes({ ...params, source, archived: view === 'archive' }, signal)
  }, [api, invites, q, sort, status, athleteId, source, view, selectedId])
  const pager = usePaginatedQuery(load, { revision })
  const { data } = pager
  const error = pager.error ? errorKey(pager.error) : undefined
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value)
  const clear = () => { setSearch(''); setQ(''); setSource(''); setStatus(''); setAthleteId(''); setSort('createdAt,desc') }
  return <div className="roster-content">
    <div className="vigo-roster-filters">
      <h2 className="sr-only">{t(view === 'athletes' ? 'roster' : view)} {data && t('count', { total: number(data.totalElements) })}</h2>
      {selectedId && <button className="vigo-roster-scope" type="button" onClick={clearScope} aria-label={t('resetFilters')}>
        {data?.content[0] && fullName(data.content[0]) + ' · '}{t('athleteId')} {selectedId.toLocaleString(i18n.language, { useGrouping: false })} <PlanIcon name="close" size={15}/>
      </button>}
      {(!selectedId || invites) && <div className="vigo-roster-tools">
        <label className="relative min-w-44 flex-1"><span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-muted"><Icon name="search" size={17}/></span><input type="search" className={`${control} ps-9`} value={search} aria-label={t('search')} placeholder={t('search')} onChange={event => setSearch(event.target.value)}/></label>
        <button type="button" className="vg-sub-action" aria-expanded={filters} onClick={() => setFilters(!filters)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>
          {t('filters')}{(source || status || athleteId || sort !== 'createdAt,desc') && ' •'}
        </button>
        {filters && <div className="vigo-roster-options">
          <Select label={t('statuses')} value={status} change={value => { setStatus(value) }} options={[['', t('statuses')], ...(invites ? invitationStatuses : athleteStatuses).map(value => [value, t(value)] as [string, string])]}/>
          {invites ? !selectedId && <input className={`${control} max-w-32`} inputMode="numeric" aria-label={t('athleteId')} placeholder={t('athleteId')} value={athleteId} onChange={event => { setAthleteId(asciiDigits(event.target.value).replace(/\D/g, '').slice(0, 15)) }}/> : <Select label={t('sources')} value={source} change={value => { setSource(value) }} options={[['', t('sources')], ['COACH_ADDED', t('COACH_ADDED')], ['PURCHASE', t('PURCHASE')]]}/>}
          <Select label={t('date')} value={sort} change={value => { setSort(value) }} options={[['createdAt,desc', t('recent')], ['createdAt,asc', t('oldest')]]}/>
          <Button onClick={clear}>{t('resetFilters')}</Button>
        </div>}
      </div>}
    </div>
    <div className="vigo-directory-table" role="table" aria-label={t(invites ? 'invitations' : 'roster')}>
      <PaginatedContent page={pager.page} pendingPage={pager.pendingPage} hasData={!!data} header={<div role="row" className="vigo-directory-head">
        {[t('name'), t('contact'), t('status'), t(invites ? 'expires' : 'date'), t('actions')].map((label, index) => <div role="columnheader" key={index}>{label}</div>)}
      </div>}>
        {error && !data ? <div className="flex flex-wrap items-center gap-3 px-6 py-8 text-sm text-danger-fg" role="alert">{t(error)}<Button onClick={pager.retry}>{t('retry')}</Button></div> : !data ? <DirectorySkeleton rows={pageSize}/>
          : data.content.length ? <div role="rowgroup">{data.content.map(record => <RecordRow key={record.id} record={record} history={history} programs={programs} finance={finance} open={mode => open({ kind: invites ? 'invitation' : 'athlete', id: record.id, mode })}/>)}</div>
          : <div className="grid justify-items-center gap-2 border-t border-border-default px-6 py-10 text-center"><span className="grid size-11 place-items-center rounded-xl bg-surface-muted"><Icon name={invites ? 'mail' : 'users'}/></span><b>{t('empty')}</b><p className="text-sm text-fg-muted">{t('emptyHint')}</p>{(q || source || status || athleteId) && <Button onClick={clear}>{t('resetFilters')}</Button>}</div>}
      </PaginatedContent>
    </div>
    {data && <Pagination className="border-t border-border-default px-4 sm:px-6" page={pager.page} totalPages={pager.totalPages} range={pager.range} pendingPage={pager.pendingPage} onPageChange={pager.goTo} error={error ? t(error) : undefined} onRetry={pager.retry}/>}
  </div>
}

function Select({ label, value, change, options }: { label: string; value: string; change: (value: string) => void; options: [string, string][] }) {
  return <FilterSelect className="min-w-[138px]" label={label} value={value} onChange={change} options={options.map(([value, label]) => ({ value, label }))}/>
}
const fullName = (record: Athlete | Invitation) => `${record.firstName ?? ''} ${record.lastName ?? ''}`.trim()
function DirectorySkeleton({ rows }: { rows: number }) {
  return <div aria-hidden="true">{Array.from({ length: rows }, (_, index) => <div key={index} className="vigo-directory-row vigo-directory-skeleton">
    <div className="vigo-directory-name"><Skeleton className="size-9 shrink-0 rounded-full"/><Skeleton className="h-3 w-24 max-w-full"/></div>
    <div className="vigo-directory-contact"><Skeleton className="h-3 w-32 max-w-full"/><Skeleton className="h-3 w-24 max-w-full"/></div>
    <div className="vigo-directory-status"><Skeleton className="h-6 w-24 max-w-full rounded-full"/></div>
    <div className="vigo-directory-date"><Skeleton className="h-3 w-16 max-w-full"/></div>
    <div className="vigo-directory-action"><Skeleton className="size-8 rounded-xl"/></div>
  </div>)}</div>
}
function canInvite(athlete: Athlete) {
  return !athlete.archived && !athlete.userId && !!athlete.email && athlete.status !== 'INVITED'
}

export function RecordRow({ record, programs, history, finance, open }: { record: Athlete | Invitation; history:(id:number)=>void; programs:(id:number)=>void; finance?:(id:number)=>void; open: (mode?: AthleteShortcut) => void }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const name = fullName(record) || t('noName')
  const athlete = 'source' in record ? record : null
  const contact = record.email || record.phoneNumber || '—'
  return <div role="row" className="vigo-directory-row">
    <div role="cell" className="vigo-directory-name">
      <span className="vigo-roster-initials" aria-hidden="true">{name[0]}</span>
      <button type="button" className="vigo-roster-name" onClick={() => open()}><bdi>{name}</bdi>
        <small>{'source' in record ? t(record.source) : t('athleteId') + ' ' + record.athleteId.toLocaleString(i18n.language, { useGrouping:false })}</small>
      </button>
    </div>
    <div role="cell" className="vigo-directory-contact"><bdi dir="ltr" title={contact}>{contact}</bdi></div>
    <div role="cell" className="vigo-directory-status"><DirectoryStatus status={record.status}/></div>
    <div role="cell" className="vigo-directory-date"><span className="vigo-directory-mobile-label">{t('expiresAt' in record ? 'expires' : 'date')}</span>{dateText('expiresAt' in record ? record.expiresAt : record.createdAt, i18n.language)}</div>
    <div role="cell" className="vigo-directory-action">
      {athlete && !athlete.archived && <RecordActionButton label={t('programsEnrollment') + ' · ' + name} tooltip={t('programsEnrollment')} onClick={()=>programs(athlete.id)}/>}
      <ActionMenu label={t('actions')+' · '+name} disabled={false}>
        <button className="vg-sub-menu-action" type="button" onClick={() => open()}><Icon name="user" size={16}/><span>{t(athlete ? 'details' : 'invitationDetails')}</span></button>
        {athlete ? <>
          {!athlete.archived && <>
            <button className="vg-sub-menu-action" type="button" onClick={() => open('edit')}><PlanIcon name="edit" size={16}/><span>{t('edit')}</span></button>
            <button className="vg-sub-menu-action" type="button" onClick={() => programs(athlete.id)}><PlanIcon name="stack" size={16}/><span>{t('programsEnrollment')}</span></button>
          </>}
          {canInvite(athlete) && <button type="button" className="vg-sub-menu-action" onClick={() => open('send')}><Icon name="mail" size={16}/><span>{t('send')}</span></button>}
          <button className="vg-sub-menu-action" type="button" onClick={() => history(athlete.id)}><Icon name="clock" size={16}/><span>{t('history')}</span></button>
          {finance && <button className="vg-sub-menu-action" type="button" onClick={()=>finance(athlete.id)}><PlanIcon name="layout" size={16}/><span>{t('coachFinance.athleteHistory', { ns: 'translation' })}</span></button>}
          <button type="button" className={athlete.archived ? 'vg-sub-menu-action' : 'vg-sub-menu-action is-danger'} onClick={() => open(athlete.archived ? 'restore' : 'archiveAction')}>
            <PlanIcon name={athlete.archived ? 'restore' : 'archive'} size={16}/><span>{t(athlete.archived ? 'restore' : 'archiveAction')}</span>
          </button>
        </> : record.status === 'PENDING' && <>
          <button type="button" className="vg-sub-menu-action" onClick={() => open('resend')}><Icon name="mail" size={16}/><span>{t('resend')}</span></button>
          <button type="button" className="vg-sub-menu-action is-danger" onClick={() => open('revoke')}><PlanIcon name="close" size={16}/><span>{t('revoke')}</span></button>
        </>}
      </ActionMenu>
    </div>
  </div>
}

function useCommand() {
  const [pending, toggle] = useState(false)
  const inFlight = useRef(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    toggle(true); setError('')
    try { await action() } catch (failure) { setError(errorKey(failure)) } finally { inFlight.current = false; toggle(false) }
  }
  return { pending, error, run }
}
function Feedback({ error }: { error?: string }) {
  const { t } = useTranslation('athleteManagement')
  return error ? <p role="alert" className="rounded-xl bg-danger-surface p-3 text-sm text-danger-fg">{t(error)}</p> : null
}
function AddAthlete({ api, onSaved, close }: { api: AthleteApi; onSaved: (invitation: Invitation | null) => void; close: () => void }) {
  const { t } = useTranslation('athleteManagement')
  const [email, setEmail] = useState('')
  const [lookup, setLookup] = useState<Lookup>()
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [send, setSend] = useState(false)
  const { pending, error, run } = useCommand()
  const linked = lookup?.status === 'FOUND'
  return <>
    {!lookup ? <form className="space-y-4" onSubmit={event => { event.preventDefault(); void run(async () => { const result = await api.lookup(email.trim()); setEmail(email.trim()); setLookup(result); setFirst(result.user?.firstName ?? ''); setLast(result.user?.lastName ?? ''); setPhone(result.user?.phoneNumber ?? ''); setSend(false) }) }}>
      <p className="text-sm leading-6 text-fg-secondary">{t('lookupHint')}</p><Field label={t('email')} type="email" value={email} onChange={event => setEmail(toLatinKeyboard(event.target.value))} required dir="ltr" disabled={pending}/>
      <Feedback error={error}/><div className="flex flex-wrap gap-2"><Button variant="primary" type="submit" loading={pending}>{t('lookup')}</Button><Button disabled={pending} onClick={() => { setEmail(''); setFirst(''); setLast(''); setPhone(''); setSend(false); setLookup({ status: 'NOT_FOUND', canBeAdded: true, user: null, athleteId: null }) }}>{t('skipEmail')}</Button></div>
    </form> : <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!lookup.canBeAdded) return; void run(async () => {
      const result = await api.create({ ...(email ? { email } : {}), ...(!linked ? { firstName: first.trim(), lastName: last.trim(), ...(phone.trim() ? { phoneNumber: asciiDigits(phone.trim()) } : {}) } : {}), sendInvitation: !linked && !!email && send, description: notes.trim() || null })
      onSaved(result.invitation)
    }) }}>
      {email && <div className="flex flex-wrap items-center justify-between gap-2"><bdi className="break-all text-sm">{email}</bdi><Button disabled={pending} onClick={() => setLookup(undefined)}>{t('changeEmail')}</Button></div>}
      {email && <p role="status" className="rounded-xl bg-surface-muted p-3 text-sm leading-6">{t(lookup.status)}</p>}
      {lookup.canBeAdded && <>
        <div className="grid gap-3 sm:grid-cols-2"><Field label={t('firstName')} value={first} onChange={event => setFirst(event.target.value)} required={!linked} readOnly={linked}/><Field label={t('lastName')} value={last} onChange={event => setLast(event.target.value)} required={!linked} readOnly={linked}/></div>
        <Field label={t('phone')} type="tel" dir="ltr" value={phone} onChange={event => setPhone(toAsciiDigits(event.target.value))} readOnly={linked}/>
        <Notes value={notes} change={setNotes}/>
        {!linked && email && <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={send} onChange={event => setSend(event.target.checked)} className="size-4 accent-lime-700"/>{t('send')}</label>}
      </>}
      <Feedback error={error}/><div className="flex flex-wrap gap-2">{lookup.canBeAdded && <Button variant="primary" type="submit" loading={pending}>{t('add')}</Button>}<Button disabled={pending} onClick={close}>{t('cancel')}</Button></div>
    </form>}
  </>
}

function Notes({ value, change }: { value: string; change: (value: string) => void }) {
  const { t } = useTranslation('athleteManagement')
  return <label className="grid gap-2 text-sm font-medium">{t('description')}<textarea dir="auto" className={control} value={value} maxLength={2000} rows={3} onChange={event => change(event.target.value)}/><span className="font-normal text-fg-muted">{t('notesHint')}</span></label>
}
function Details({ items }: { items: [string, ReactNode][] }) {
  return <dl className="grid gap-3 rounded-xl bg-surface-subtle p-4 text-sm sm:grid-cols-2">{items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="font-medium text-fg-muted">{label}</dt><dd className="mt-1 break-words font-semibold">{value || '—'}</dd></div>)}</dl>
}
function Confirm({ text, cancel, action, pending }: { text: string; cancel: () => void; action: () => void; pending: boolean }) {
  const { t } = useTranslation('athleteManagement')
  return <div className="space-y-3 rounded-xl border border-warning-border bg-warning-surface p-4 text-sm text-warning-fg"><p>{text}</p><div className="flex flex-wrap gap-2"><Button loading={pending} variant="primary" onClick={action}>{t('confirm')}</Button><Button disabled={pending} className="text-fg" onClick={cancel}>{t('cancel')}</Button></div></div>
}
type RecordPanelProps = { mode?: AthleteShortcut; id: number; api: AthleteApi; revision: number; saved: (inv?: Invitation) => void; close: () => void }
function AthleteDetails({ mode, id, api, revision, saved, close }: RecordPanelProps) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [retry, setRetry] = useState(0)
  const load = useCallback((signal: AbortSignal) => api.athlete(id, signal), [api, id])
  const { data, error } = useRead(load, `${revision}:${retry}`)
  const command = useCommand()
  if (!data) return error ? <><Feedback error={error}/><Button onClick={() => setRetry(retry + 1)}>{t('retry')}</Button></> : <div className="flex min-h-24 items-center justify-center"><Spinner size="lg"/></div>
  return <>
    <div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-bold" dir="auto">{fullName(data) || t('noName')}</h3><Badge status={data.status}/></div>
    {!mode && <Details items={[[t('athleteId'), id.toLocaleString(i18n.language, { useGrouping: false })], [t('source'), t(data.source)], [t('email'), <bdi>{data.email || '—'}</bdi>], [t('phone'), <bdi>{data.phoneNumber || '—'}</bdi>], [t('date'), dateText(data.createdAt, i18n.language)], [t('description'), data.description]]}/>}
    {((mode === 'edit' && data.archived) || (mode === 'send' && !canInvite(data)) || (mode === 'archiveAction' && data.archived) || (mode === 'restore' && !data.archived)) && <p role="status">{t('recordChanged')}</p>}
    {mode === 'edit' && !data.archived && <EditAthlete athlete={data} pending={command.pending} close={close} save={body => void command.run(async () => { await api.edit(id, body); saved() })}/>}
    {mode === 'send' && canInvite(data) && <Confirm text={t('inviteConfirm', { email: data.email })} cancel={close} pending={command.pending} action={() => void command.run(async () => saved(await api.invite(id)))}/>}
    {((mode === 'archiveAction' && !data.archived) || (mode === 'restore' && data.archived)) && <Confirm text={t(mode === 'archiveAction' ? 'archiveConfirm' : 'restoreConfirm')} cancel={close} pending={command.pending} action={() => void command.run(async () => { if (mode === 'archiveAction') await api.archive(id); else await api.restore(id); saved() })}/>}
    <Feedback error={command.error}/>
  </>
}
function EditAthlete({ athlete, pending, save, close }: { athlete: Athlete; pending: boolean; save: (body: Update) => void; close: () => void }) {
  const { t } = useTranslation('athleteManagement')
  const [first, setFirst] = useState(athlete.firstName ?? '')
  const [email, setEmail] = useState(athlete.email ?? '')
  const [phone, setPhone] = useState(athlete.phoneNumber ?? '')
  const [notes, setNotes] = useState(athlete.description ?? '')
  const body: Update = {}
  if (first.trim() && first.trim() !== athlete.firstName) body.firstName = first.trim()
  if (!athlete.userId && email.trim() && email.trim() !== athlete.email) body.email = email.trim()
  if (phone.trim() && asciiDigits(phone.trim()) !== athlete.phoneNumber) body.phoneNumber = asciiDigits(phone.trim())
  if ((notes.trim() || null) !== (athlete.description ?? null)) body.description = notes.trim() || null
  return <form className="space-y-3 rounded-xl border border-border-default p-4" onSubmit={event => { event.preventDefault(); if (Object.keys(body).length) save(body) }}><Field label={t('firstName')} value={first} onChange={event => setFirst(event.target.value)} required/><Field label={t('email')} type="email" value={email} dir="ltr" readOnly={!!athlete.userId} required={!!athlete.email && !athlete.userId} onChange={event => setEmail(toLatinKeyboard(event.target.value))}/>{body.email && athlete.status === 'INVITED' && <p className="rounded-xl bg-warning-surface p-3 text-sm text-warning-fg">{t('emailChangeWarning')}</p>}<Field label={t('phone')} type="tel" value={phone} dir="ltr" onChange={event => setPhone(toAsciiDigits(event.target.value))} required={!!athlete.phoneNumber}/><Notes value={notes} change={setNotes}/><div className="flex flex-wrap gap-2"><Button variant="primary" type="submit" loading={pending} disabled={!Object.keys(body).length}>{t('save')}</Button><Button disabled={pending} onClick={close}>{t('cancel')}</Button></div></form>
}
function InvitationDetails({ mode, close, id, api, revision, saved }: RecordPanelProps) {
  const { t } = useTranslation('athleteManagement')
  const [retry, setRetry] = useState(0)
  const load = useCallback((signal: AbortSignal) => api.invitation(id, signal), [api, id])
  const { data, error } = useRead(load, `${revision}:${retry}`)
  const command = useCommand()
  if (!data) return error ? <><Feedback error={error}/><Button onClick={() => setRetry(retry + 1)}>{t('retry')}</Button></> : <div className="flex min-h-24 items-center justify-center"><Spinner size="lg"/></div>
  return <>
    <InvitationInfo invitation={data}/>
    {mode && data.status !== 'PENDING' && <p role="status">{t('recordChanged')}</p>}
    {mode && data.status === 'PENDING' && <Confirm text={t(mode === 'resend' ? 'resendConfirm' : 'revokeConfirm')} pending={command.pending} cancel={close} action={() => void command.run(async () => { if (mode === 'revoke') { await api.revoke(id); saved() } else saved(await api.resend(id)) })}/>}
    <Feedback error={command.error}/>
  </>
}
function InvitationInfo({ invitation, receipt = false }: { invitation: Invitation; receipt?: boolean }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [copyStatus, setCopyStatus] = useState('')
  return <><div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-bold" dir="auto">{fullName(invitation) || t('noName')}</h3><Badge status={invitation.status}/></div>
    <Details items={[[t('email'), <bdi>{invitation.email}</bdi>], [t('expires'), dateText(invitation.expiresAt, i18n.language)], [t('date'), dateText(invitation.createdAt, i18n.language)], [t('athleteId'), new Intl.NumberFormat(i18n.language, { useGrouping: false }).format(invitation.athleteId)]]}/>
    {receipt && invitation.code && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-default p-3 text-sm"><b>{t('code')}</b><code dir="ltr" className="font-bold tracking-widest">{invitation.code}</code><Button onClick={async () => { try { await navigator.clipboard.writeText(invitation.code!); setCopyStatus('copied') } catch { setCopyStatus('copyError') } }}>{t('copy')}</Button>{copyStatus && <span role="status">{t(copyStatus)}</span>}</div>}
  </>
}
