import PaginatedContent from '../../shared/pagination/PaginatedContent'
import Pagination from '../../shared/pagination/Pagination'
import { usePaginatedQuery } from '../../shared/pagination/usePaginatedQuery'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Spinner, Skeleton } from '../../shared/components/feedback'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { athleteStatuses, invitationStatuses, errorKey, type Athlete, type AthleteApi, type Invitation, type Lookup, type Page, type Update } from './api'
import { Badge, Button, Field, Icon, Modal, type IconName } from './ui'
import './athlete-directory.css'
import { asciiDigits, control, dateText } from './utils'

export type View = 'athletes' | 'invitations' | 'archive'
type Panel = { kind: 'add' } | { kind: 'athlete' | 'invitation'; id: number } | { kind: 'receipt'; invitation: Invitation }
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

export default function CoachAthleteManager({ api, view, onViewChange, onOpenPrograms, onOpenFinance, showHeading = true }: { api: AthleteApi; view: View; onViewChange: (view: View) => void; onOpenPrograms: (rosterId: number) => void; onOpenFinance?: (rosterId: number) => void; showHeading?: boolean }) {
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
    if (invitation?.code) setPanel({ kind: 'receipt', invitation })
  }
  return <section className="min-w-0 space-y-6">
    {showHeading && <div className="flex flex-wrap items-end justify-between gap-4">
      <div><div className="mb-2 flex items-center gap-2 text-sm font-bold text-fg-secondary"><span className="size-2 rounded-full bg-brand"/>{t('management')}</div><h1 className="text-[34px] leading-tight font-extrabold tracking-tight sm:text-[40px]">{t('title')}</h1><p className="mt-2 text-sm leading-7 text-fg-secondary">{t('subtitle')}</p></div>
      <Button variant="primary" onClick={() => { setNotice(false); setPanel({ kind: 'add' }) }}><Icon name="plus" size={18}/>{t('add')}</Button>
    </div>}
    {!showHeading && <div className="flex justify-end"><Button variant="primary" onClick={() => setPanel({ kind: 'add' })}><Icon name="plus" size={18}/>{t('add')}</Button></div>}
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
      {([
        ['total', 'totalNote', 'users', 'bg-success-surface text-success-fg'],
        ['connected', 'connectedNote', 'link', 'bg-[#e6f1e7] text-[#315a40] [[data-theme=dark]_&]:bg-success-surface [[data-theme=dark]_&]:text-success-fg'],
        ['pending', 'pendingNote', 'clock', 'bg-warning-surface text-warning-fg'],
        ['manual', 'manualNote', 'user', 'bg-surface-muted text-fg-secondary'],
      ] as const).map(([label, note, icon, tone], index) => <div key={label} className="min-w-0 rounded-2xl border border-border-default bg-surface p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold text-fg-secondary">{t(label)}</p><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}><Icon name={icon} size={17}/></span></div>
        <p className="mt-2 text-[30px] leading-9 font-extrabold tabular-nums">{stats.data ? number(stats.data[index]) : stats.error ? '—' : <Skeleton className="h-8 w-16"/>}</p><p className="mt-1 text-sm leading-6 text-fg-muted">{t(note)}</p>
      </div>)}
    </div>
    {stats.error && <div className="flex items-center gap-3 text-sm text-danger-fg" role="status">{t(stats.error)}<Button onClick={() => refresh(value => value + 1)}>{t('retry')}</Button></div>}
    {notice && <p role="status" className="rounded-xl border border-success-border bg-success-surface p-3 text-sm text-success-fg">{t('done')}</p>}
    <Directory key={view} api={api} view={view} onViewChange={onViewChange} revision={revision} open={setPanel}/>
    {panel && <Modal title={t({ add: 'add', athlete: 'details', invitation: 'invitationDetails', receipt: 'receipt' }[panel.kind])} close={() => setPanel(undefined)}>
      {panel.kind === 'add' && <AddAthlete api={api} onSaved={invitation => { setPanel(undefined); onViewChange('athletes'); saved(invitation ?? undefined) }} close={() => setPanel(undefined)}/>}
      {panel.kind === 'athlete' && <AthleteDetails key={panel.id} id={panel.id} api={api} revision={revision} saved={saved} openPrograms={id => { setPanel(undefined); onOpenPrograms(id) }} openFinance={onOpenFinance ? id => { setPanel(undefined); onOpenFinance(id) } : undefined} openInvitation={id => setPanel({ kind: 'invitation', id })}/>}
      {panel.kind === 'invitation' && <InvitationDetails key={panel.id} id={panel.id} api={api} revision={revision} saved={saved}/>}
      {panel.kind === 'receipt' && <InvitationInfo invitation={panel.invitation}/>}
    </Modal>}
  </section>
}

function Directory({ api, view, onViewChange, revision, open }: { api: AthleteApi; view: View; onViewChange: (v: View) => void; revision: number; open: (p: Panel) => void }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [source, setSource] = useState('')
  const [status, setStatus] = useState('')
  const [athleteId, setAthleteId] = useState('')
  const [sort, setSort] = useState('createdAt,desc')
  const invites = view === 'invitations'
  const pageSize = 6
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(asciiDigits(search.trim())), 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const load = useCallback((page: number, signal: AbortSignal): Promise<Page<Athlete | Invitation>> => {
    const params = { q, sort, status, page, size: pageSize }
    return invites
      ? api.invitations({ ...params, athleteId: athleteId ? Number(athleteId) : undefined }, signal)
      : api.athletes({ ...params, source, archived: view === 'archive' }, signal)
  }, [api, invites, q, sort, status, athleteId, source, view])
  const pager = usePaginatedQuery(load, { revision })
  const { data } = pager
  const error = pager.error ? errorKey(pager.error) : undefined
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value)
  const clear = () => { setSearch(''); setQ(''); setSource(''); setStatus(''); setAthleteId('') }
  return <div className="vigo-athlete-directory overflow-hidden rounded-[20px] border border-border-default bg-surface">
    <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-border-default px-4 sm:px-6" aria-label={t('management')}>
      {([['athletes', 'users'], ['invitations', 'mail'], ['archive', 'archive']] as [View, IconName][]).map(([tab, icon]) => <button key={tab} type="button" aria-pressed={tab === view} onClick={() => onViewChange(tab)} className={`inline-flex min-h-12 items-center gap-2 border-b-2 px-1 text-sm font-bold ${tab === view ? 'border-brand text-fg' : 'border-transparent text-fg-secondary hover:text-fg'}`}><Icon name={icon} size={17}/>{t(tab)}</button>)}
    </div>
    <div className="space-y-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-extrabold">{t(view === 'athletes' ? 'roster' : view)}</h2><p className="mt-1 text-sm leading-6 text-fg-muted">{t(view === 'athletes' ? 'rosterHint' : invites ? 'invitationHint' : 'archiveHint')}</p></div>{data && <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-bold">{t('count', { total: number(data.totalElements) })}</span>}</div>
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-44 flex-1"><span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-fg-muted"><Icon name="search" size={17}/></span><input type="search" className={`${control} ps-9`} value={search} aria-label={t('search')} placeholder={t('search')} onChange={event => setSearch(event.target.value)}/></label>
        <div className="flex flex-wrap gap-2">
          <Select label={t('statuses')} value={status} change={value => { setStatus(value) }} options={[['', t('statuses')], ...(invites ? invitationStatuses : athleteStatuses).map(value => [value, t(value)] as [string, string])]}/>
          {invites ? <input className={`${control} max-w-32`} inputMode="numeric" aria-label={t('athleteId')} placeholder={t('athleteId')} value={athleteId} onChange={event => { setAthleteId(asciiDigits(event.target.value).replace(/\D/g, '').slice(0, 15)) }}/> : <Select label={t('sources')} value={source} change={value => { setSource(value) }} options={[['', t('sources')], ['COACH_ADDED', t('COACH_ADDED')], ['PURCHASE', t('PURCHASE')]]}/>}
          <Select label={t('date')} value={sort} change={value => { setSort(value) }} options={[['createdAt,desc', t('recent')], ['createdAt,asc', t('oldest')]]}/>
        </div>
      </div>
    </div>
    <div className="vigo-directory-table" role="table" aria-label={t(invites ? 'invitations' : 'roster')}>
      <PaginatedContent page={pager.page} pendingPage={pager.pendingPage} hasData={!!data} header={<div role="row" className="vigo-directory-head">
        {[t('name'), t('contact'), t(invites ? 'athleteId' : 'source'), t('status'), t(invites ? 'expires' : 'date'), t('actions')].map((label, index) => <div role="columnheader" key={index}>{label}</div>)}
      </div>}>
        {error && !data ? <div className="flex flex-wrap items-center gap-3 px-6 py-8 text-sm text-danger-fg" role="alert">{t(error)}<Button onClick={pager.retry}>{t('retry')}</Button></div> : !data ? <DirectorySkeleton rows={pageSize}/>
          : data.content.length ? <div role="rowgroup">{data.content.map((record, index) => <RecordRow key={record.id} record={record} index={index} open={() => open({ kind: invites ? 'invitation' : 'athlete', id: record.id })}/>)}</div>
          : <div className="grid justify-items-center gap-2 border-t border-border-default px-6 py-10 text-center"><span className="grid size-11 place-items-center rounded-xl bg-surface-muted"><Icon name={invites ? 'mail' : 'users'}/></span><b>{t('empty')}</b><p className="text-sm text-fg-muted">{t('emptyHint')}</p>{(q || source || status || athleteId) && <Button onClick={clear}>{t('resetFilters')}</Button>}</div>}
      </PaginatedContent>
    </div>
    {data && <Pagination className="border-t border-border-default px-4 sm:px-6" page={pager.page} totalPages={pager.totalPages} range={pager.range} pendingPage={pager.pendingPage} onPageChange={pager.goTo} error={error ? t(error) : undefined} onRetry={pager.retry}/>}
  </div>
}

function Select({ label, value, change, options }: { label: string; value: string; change: (value: string) => void; options: [string, string][] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number }>({ top: 0, left: 0, width: 0, maxHeight: 256 })
  const selected = options.find(([key]) => key === value)?.[1] ?? options[0]?.[1] ?? label

  useEffect(() => {
    if (!open) return
    const updatePosition = () => {
      const rect = trigger.current?.getBoundingClientRect()
      if (!rect) return
      const spaceBelow = window.innerHeight - rect.bottom - 12
      const spaceAbove = rect.top - 12
      const openAbove = spaceBelow < 190 && spaceAbove > spaceBelow
      const maxHeight = Math.max(112, Math.min(280, openAbove ? spaceAbove : spaceBelow))
      const width = Math.max(rect.width, 176)
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
      const menuHeight = Math.min(maxHeight, options.length * 40 + 12)
      setPosition({ top: openAbove ? Math.max(8, rect.top - menuHeight - 7) : rect.bottom + 7, left, width, maxHeight })
    }
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (root.current?.contains(target) || menu.current?.contains(target)) return
      setOpen(false)
    }
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeEscape)
    }
  }, [open, options.length])

  return <div ref={root} className="relative min-w-[138px]">
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(current => !current)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border-default bg-surface px-3.5 text-sm font-semibold text-fg shadow-sm transition hover:border-brand/60 hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50">
      <span className="truncate">{selected}</span>
      <Icon name="chevron" size={16} className={`shrink-0 text-fg-muted transition-transform ${open ? '-rotate-90' : 'rotate-90'}`}/>
    </button>
    {open && createPortal(<div ref={menu} role="listbox" aria-label={label} style={{ position: 'fixed', top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }} className="z-[100] overflow-y-auto rounded-xl border border-border-default bg-surface p-1.5 shadow-2xl">
      {options.map(([key, text]) => <button key={key} type="button" role="option" aria-selected={key === value} onClick={() => { change(key); setOpen(false) }} className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-start text-sm transition hover:bg-surface-subtle ${key === value ? 'bg-brand/10 font-bold text-fg' : 'text-fg-secondary'}`}>
        <span>{text}</span>{key === value && <Icon name="check" size={15} className="shrink-0 text-brand"/>}
      </button>)}
    </div>, document.body)}
  </div>
}
const tones = ['bg-[#ebeed9] text-[#4f5b24]', 'bg-[#ece6f6] text-[#56416f]', 'bg-[#f3e7db] text-[#6b4a2c]', 'bg-[#e5edf4] text-[#34556b]', 'bg-[#f3e6e9] text-[#703e4a]', 'bg-[#e4eee6] text-[#345944]']
const fullName = (record: Athlete | Invitation) => `${record.firstName ?? ''} ${record.lastName ?? ''}`.trim()
function DirectorySkeleton({ rows }: { rows: number }) {
  return <div aria-hidden="true">{Array.from({ length: rows }, (_, index) => <div key={index} className="vigo-directory-row vigo-directory-skeleton">
    <div className="vigo-directory-name"><Skeleton className="size-9 shrink-0 rounded-full"/><Skeleton className="h-3 w-24 max-w-full"/></div>
    <div className="vigo-directory-contact"><Skeleton className="h-3 w-32 max-w-full"/><Skeleton className="h-3 w-24 max-w-full"/></div>
    <div className="vigo-directory-source"><Skeleton className="h-3 w-20 max-w-full"/></div>
    <div className="vigo-directory-status"><Skeleton className="h-6 w-24 max-w-full rounded-full"/></div>
    <div className="vigo-directory-date"><Skeleton className="h-3 w-16 max-w-full"/></div>
    <div className="vigo-directory-action"><Skeleton className="size-8 rounded-xl"/></div>
  </div>)}</div>
}
function RecordRow({ record, index, open }: { record: Athlete | Invitation; index: number; open: () => void }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const name = fullName(record) || t('noName')
  return <div role="row" className="vigo-directory-row">
    <div role="cell" className="vigo-directory-name"><span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold ${tones[index % tones.length]}`}>{name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span><b className="text-sm" dir="auto">{name}</b></div>
    <div role="cell" className="vigo-directory-contact text-sm text-fg-secondary"><bdi dir="ltr">{record.email || '—'}</bdi>{record.phoneNumber && <bdi dir="ltr" className="text-xs text-fg-muted">{record.phoneNumber}</bdi>}</div>
    <div role="cell" className="vigo-directory-source text-sm text-fg-secondary"><span className="vigo-directory-mobile-label">{t('source' in record ? 'source' : 'athleteId')}</span>{'source' in record ? t(record.source) : new Intl.NumberFormat(i18n.language, { useGrouping: false }).format(record.athleteId)}</div>
    <div role="cell" className="vigo-directory-status"><span className="vigo-directory-mobile-label">{t('status')}</span><Badge status={record.status}/></div>
    <div role="cell" className="vigo-directory-date text-sm text-fg-secondary"><span className="vigo-directory-mobile-label">{t('expiresAt' in record ? 'expires' : 'date')}</span>{dateText('expiresAt' in record ? record.expiresAt : record.createdAt, i18n.language)}</div>
    <div role="cell" className="vigo-directory-action"><Button className="border-transparent px-0" aria-label={`${t('details')} — ${name}`} onClick={open}><Icon name="dots" size={19}/></Button></div>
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
      <p className="text-sm leading-6 text-fg-secondary">{t('lookupHint')}</p><Field label={t('email')} type="email" value={email} onChange={event => setEmail(event.target.value)} required dir="ltr" disabled={pending}/>
      <Feedback error={error}/><div className="flex flex-wrap gap-2"><Button variant="primary" type="submit" loading={pending}>{t('lookup')}</Button><Button disabled={pending} onClick={() => { setEmail(''); setFirst(''); setLast(''); setPhone(''); setSend(false); setLookup({ status: 'NOT_FOUND', canBeAdded: true, user: null, athleteId: null }) }}>{t('skipEmail')}</Button></div>
    </form> : <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!lookup.canBeAdded) return; void run(async () => {
      const result = await api.create({ ...(email ? { email } : {}), ...(!linked ? { firstName: first.trim(), lastName: last.trim(), ...(phone.trim() ? { phoneNumber: asciiDigits(phone.trim()) } : {}) } : {}), sendInvitation: !linked && !!email && send, description: notes.trim() || null })
      onSaved(result.invitation)
    }) }}>
      {email && <div className="flex flex-wrap items-center justify-between gap-2"><bdi className="break-all text-sm">{email}</bdi><Button disabled={pending} onClick={() => setLookup(undefined)}>{t('changeEmail')}</Button></div>}
      {email && <p role="status" className="rounded-xl bg-surface-muted p-3 text-sm leading-6">{t(lookup.status)}</p>}
      {lookup.canBeAdded && <>
        <div className="grid gap-3 sm:grid-cols-2"><Field label={t('firstName')} value={first} onChange={event => setFirst(event.target.value)} required={!linked} readOnly={linked}/><Field label={t('lastName')} value={last} onChange={event => setLast(event.target.value)} required={!linked} readOnly={linked}/></div>
        <Field label={t('phone')} type="tel" dir="ltr" value={phone} onChange={event => setPhone(event.target.value)} readOnly={linked}/>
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
function AthleteDetails({ id, api, revision, saved, openInvitation, openPrograms, openFinance }: { id: number; api: AthleteApi; revision: number; saved: (inv?: Invitation) => void; openInvitation: (id: number) => void; openPrograms: (id: number) => void; openFinance?: (id: number) => void }) {
  const { t } = useTranslation('athleteManagement')
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | 'history'>()
  const [retry, setRetry] = useState(0)
  const load = useCallback((signal: AbortSignal) => api.athlete(id, signal), [api, id])
  const { data, error } = useRead(load, `${revision}:${retry}`)
  const command = useCommand()
  if (!data) return error ? <><Feedback error={error}/><Button onClick={() => setRetry(retry + 1)}>{t('retry')}</Button></> : <div className="flex min-h-24 items-center justify-center"><Spinner size="lg"/></div>
  return <>
    <div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-bold" dir="auto">{fullName(data) || t('noName')}</h3><Badge status={data.status}/></div>
    <Details items={[[t('email'), <bdi>{data.email}</bdi>], [t('phone'), <bdi>{data.phoneNumber}</bdi>], [t('source'), t(data.source)], [t('description'), data.description]]}/>
    <div className="flex flex-wrap gap-2">
      {!data.archived && <Button variant="primary" onClick={()=>openPrograms(data.id)}>{t('programsEnrollment')}</Button>}
      {openFinance && <Button disabled={command.pending} onClick={() => openFinance(data.id)}>{t('coachFinance.athleteHistory', { ns: 'translation' })}</Button>}
      <Button disabled={command.pending} onClick={() => setMode(mode === 'history' ? undefined : 'history')}>{t('history')}</Button>
      {!data.archived && <Button disabled={command.pending} onClick={() => setMode('edit')}>{t('edit')}</Button>}
      {!data.archived && !data.userId && !!data.email && data.status !== 'INVITED' && <Button variant="primary" loading={command.pending && !mode} disabled={command.pending} onClick={() => { setMode(undefined); void command.run(async () => saved(await api.invite(id))) }}>{t('send')}</Button>}
      <Button variant={data.archived ? 'plain' : 'danger'} disabled={command.pending} onClick={() => setMode(data.archived ? 'restore' : 'archive')}>{t(data.archived ? 'restore' : 'archiveAction')}</Button>
    </div>
    {mode === 'edit' && <EditAthlete athlete={data} pending={command.pending} close={() => setMode(undefined)} save={body => void command.run(async () => { await api.edit(id, body); setMode(undefined); saved() })}/>}
    {(mode === 'archive' || mode === 'restore') && <Confirm text={t(mode === 'archive' ? 'archiveConfirm' : 'restoreConfirm')} cancel={() => setMode(undefined)} pending={command.pending} action={() => void command.run(async () => { if (mode === 'archive') await api.archive(id); else await api.restore(id); setMode(undefined); saved() })}/>}
    {mode === 'history' && <History api={api} id={id} revision={revision} open={openInvitation}/>}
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
  return <form className="space-y-3 rounded-xl border border-border-default p-4" onSubmit={event => { event.preventDefault(); if (Object.keys(body).length) save(body) }}><Field label={t('firstName')} value={first} onChange={event => setFirst(event.target.value)} required/><Field label={t('email')} type="email" value={email} dir="ltr" readOnly={!!athlete.userId} required={!!athlete.email && !athlete.userId} onChange={event => setEmail(event.target.value)}/>{body.email && athlete.status === 'INVITED' && <p className="rounded-xl bg-warning-surface p-3 text-sm text-warning-fg">{t('emailChangeWarning')}</p>}<Field label={t('phone')} type="tel" value={phone} dir="ltr" onChange={event => setPhone(event.target.value)} required={!!athlete.phoneNumber}/><Notes value={notes} change={setNotes}/><div className="flex flex-wrap gap-2"><Button variant="primary" type="submit" loading={pending} disabled={!Object.keys(body).length}>{t('save')}</Button><Button disabled={pending} onClick={close}>{t('cancel')}</Button></div></form>
}
function History({ api, id, revision, open }: { api: AthleteApi; id: number; revision: number; open: (id: number) => void }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [status, setStatus] = useState('')
  const load = useCallback((page: number, signal: AbortSignal) => api.athleteInvitations(id, { page, size: 5, status, sort: 'createdAt,desc' }, signal), [api, id, status])
  const pager = usePaginatedQuery(load, { revision })
  const { data } = pager
  const error = pager.error ? errorKey(pager.error) : undefined
  return <div className="space-y-2 border-t border-border-default pt-4"><Select label={t('statuses')} value={status} change={value => { setStatus(value) }} options={[['', t('statuses')], ...invitationStatuses.map(value => [value, t(value)] as [string, string])]}/>
    <PaginatedContent page={pager.page} pendingPage={pager.pendingPage} hasData={!!data}><div className="space-y-2">{error && !data ? <><Feedback error={error}/><Button onClick={pager.retry}>{t('retry')}</Button></> : !data ? <div className="flex min-h-24 items-center justify-center"><Spinner size="lg"/></div> : !data.content.length ? <p className="text-sm">{t('empty')}</p> : data.content.map(invitation => <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-subtle p-2 text-sm"><span>{dateText(invitation.createdAt, i18n.language)}</span><Badge status={invitation.status}/><Button onClick={() => open(invitation.id)}>{t('details')}</Button></div>)}
    </div></PaginatedContent>
    {data && <Pagination page={pager.page} totalPages={pager.totalPages} range={pager.range} pendingPage={pager.pendingPage} onPageChange={pager.goTo} error={error ? t(error) : undefined} onRetry={pager.retry}/>}
  </div>
}
function InvitationDetails({ id, api, revision, saved }: { id: number; api: AthleteApi; revision: number; saved: (inv?: Invitation) => void }) {
  const { t } = useTranslation('athleteManagement')
  const [mode, setMode] = useState<'revoke' | 'resend'>()
  const [retry, setRetry] = useState(0)
  const load = useCallback((signal: AbortSignal) => api.invitation(id, signal), [api, id])
  const { data, error } = useRead(load, `${revision}:${retry}`)
  const command = useCommand()
  if (!data) return error ? <><Feedback error={error}/><Button onClick={() => setRetry(retry + 1)}>{t('retry')}</Button></> : <div className="flex min-h-24 items-center justify-center"><Spinner size="lg"/></div>
  return <>
    <InvitationInfo invitation={data}/>
    {data.status === 'PENDING' && <div className="flex flex-wrap gap-2"><Button disabled={command.pending} onClick={() => setMode('resend')}>{t('resend')}</Button><Button disabled={command.pending} variant="danger" onClick={() => setMode('revoke')}>{t('revoke')}</Button></div>}
    {mode && data.status === 'PENDING' && <Confirm text={t(mode === 'resend' ? 'resendConfirm' : 'revokeConfirm')} pending={command.pending} cancel={() => setMode(undefined)} action={() => void command.run(async () => { if (mode === 'revoke') { await api.revoke(id); saved() } else saved(await api.resend(id)); setMode(undefined) })}/>}
    <Feedback error={command.error}/>
  </>
}
function InvitationInfo({ invitation }: { invitation: Invitation }) {
  const { t, i18n } = useTranslation('athleteManagement')
  const [copyStatus, setCopyStatus] = useState('')
  return <><div className="flex flex-wrap items-center gap-3"><h3 className="text-lg font-bold" dir="auto">{fullName(invitation) || t('noName')}</h3><Badge status={invitation.status}/></div>
    <Details items={[[t('email'), <bdi>{invitation.email}</bdi>], [t('expires'), dateText(invitation.expiresAt, i18n.language)], [t('date'), dateText(invitation.createdAt, i18n.language)], [t('athleteId'), new Intl.NumberFormat(i18n.language, { useGrouping: false }).format(invitation.athleteId)]]}/>
    {invitation.code && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-default p-3 text-sm"><b>{t('code')}</b><code dir="ltr" className="font-bold tracking-widest">{invitation.code}</code><Button onClick={async () => { try { await navigator.clipboard.writeText(invitation.code!); setCopyStatus('copied') } catch { setCopyStatus('copyError') } }}>{t('copy')}</Button>{copyStatus && <span role="status">{t(copyStatus)}</span>}</div>}
  </>
}
