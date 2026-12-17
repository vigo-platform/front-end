import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import { apiRequest } from '../../../shared/api/client'
import { createAthleteApi, type Athlete, type Invitation, type AthleteLookup, type Page } from './api'

type View = 'athletes' | 'invitations' | 'archive'
const panel = 'rounded-2xl border border-border-default bg-surface shadow-sm'
const field = 'w-full rounded-xl border border-border-default bg-page px-3 py-2.5 text-sm text-fg outline-none focus:border-brand'
const button = 'rounded-xl border border-border-default px-4 py-2 text-sm font-semibold text-fg transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50'
const primary = 'rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition hover:opacity-90 disabled:opacity-50'
const statusKey: Record<string, string> = { CONNECTED:'connected', INVITED:'invited', MANUAL:'manual', PENDING:'pending', ACCEPTED:'accepted', EXPIRED:'expired', REVOKED:'revoked', INVITATION_EXPIRED:'expired', INVITATION_REVOKED:'revoked' }

export default function AthleteManagementPage() {
  const { t, i18n } = useTranslation('athleteManagement')
  const { accessToken } = useAuth()
  const api = useMemo(() => createAthleteApi(apiRequest, accessToken ?? undefined), [accessToken])
  const [view, setView] = useState<View>('athletes')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<Page<Athlete> | Page<Invitation>>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [adding, setAdding] = useState(false)
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [sendInvitation, setSendInvitation] = useState(true)
  const [lookup, setLookup] = useState<AthleteLookup>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [receipt, setReceipt] = useState<Invitation>()

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError('')
    try {
      const result = view === 'invitations'
        ? await api.invitations({ q: search || undefined, page, size: 10 }, signal)
        : await api.athletes({ q: search || undefined, page, size: 10, archived: view === 'archive' }, signal)
      setData(result)
    } catch { setError(t('error')) } finally { if (!signal?.aborted) setLoading(false) }
  }, [api, view, search, page, refresh, t])
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort() }, [load])

  const resetForm = () => { setAdding(false); setEmail(''); setFirstName(''); setLastName(''); setPhone(''); setNotes(''); setLookup(undefined); setSendInvitation(true) }
  const checkEmail = async () => {
    if (!email.trim()) return
    setBusy(true); setError('')
    try {
      const result = await api.lookup(email.trim())
      setLookup(result)
      if (result.user) { setFirstName(result.user.firstName || ''); setLastName(result.user.lastName || ''); setPhone(result.user.phoneNumber || '') }
    } catch { setError(t('error')) } finally { setBusy(false) }
  }
  const addAthlete = async (event: FormEvent) => {
    event.preventDefault()
    if (lookup && !lookup.canBeAdded) return
    setBusy(true); setError('')
    try {
      const result = await api.create({
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(!lookup?.user ? { firstName: firstName.trim(), lastName: lastName.trim(), ...(phone.trim() ? { phoneNumber: phone.trim() } : {}) } : {}),
        sendInvitation: !lookup?.user && !!email.trim() && sendInvitation,
        description: notes.trim() || null,
      })
      if (result.invitation?.code) setReceipt(result.invitation)
      resetForm(); setRefresh(value => value + 1); setMessage(t('success'))
    } catch { setError(t('error')) } finally { setBusy(false) }
  }
  const issueInvitation = async (fn: () => Promise<Invitation>) => {
    setBusy(true); setError('')
    try { const invitation = await fn(); setReceipt(invitation); setRefresh(value => value + 1); setMessage(t('success')) }
    catch { setError(t('error')) } finally { setBusy(false) }
  }
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true); setError('')
    try { await fn(); setRefresh(value => value + 1); setMessage(t('success')) } catch { setError(t('error')) } finally { setBusy(false) }
  }
  const number = new Intl.NumberFormat(i18n.language)
  const records = data?.content ?? []
  const totalPages = data?.totalPages ?? 0

  return <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm font-semibold text-brand">{t('active')}</p><h1 className="mt-1 text-2xl font-bold text-fg">{t('athletes')}</h1><p className="mt-2 text-sm text-fg-secondary">{t('subtitle')}</p></div>
      {view === 'athletes' && <button className={primary} onClick={() => { setAdding(true); setMessage('') }}>{t('add')}</button>}
    </header>
    <div className={panel + ' p-3'}>
      <div className="flex flex-wrap gap-2">
        {(['athletes','invitations','archive'] as View[]).map(item => <button key={item} className={view === item ? primary : button} onClick={() => { setView(item); setPage(0); setAdding(false) }}>{t(item)}</button>)}
        <div className="min-w-48 flex-1"><input className={field} value={search} placeholder={t('search')} onChange={event => { setSearch(event.target.value); setPage(0) }}/></div>
      </div>
    </div>
    {message && <p role="status" className="rounded-xl bg-surface-muted p-3 text-sm text-fg">{message}</p>}
    {error && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-sm text-danger-fg">{error}</p>}
    {adding && <section className={panel + ' p-5'}>
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-fg">{t('add')}</h2><button className={button} onClick={resetForm}>{t('close')}</button></div>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={addAthlete}>
        <label className="grid gap-1.5 text-sm text-fg-secondary md:col-span-2">{t('email')}<div className="flex gap-2"><input className={field} type="email" dir="ltr" value={email} onChange={event => { setEmail(event.target.value); setLookup(undefined) }}/><button type="button" className={button} disabled={busy || !email.trim()} onClick={() => void checkEmail()}>{t('lookup')}</button></div></label>
        {lookup && <p className="text-sm text-fg-secondary md:col-span-2">{lookup.canBeAdded ? (lookup.user ? t('lookupFound') : t('lookupMissing')) : t('lookupBlocked')}</p>}
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('firstName')}<input className={field} value={firstName} onChange={event => setFirstName(event.target.value)} required={!lookup?.user} readOnly={!!lookup?.user}/></label>
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('lastName')}<input className={field} value={lastName} onChange={event => setLastName(event.target.value)} required={!lookup?.user} readOnly={!!lookup?.user}/></label>
        <label className="grid gap-1.5 text-sm text-fg-secondary">{t('phone')}<input className={field} dir="ltr" value={phone} onChange={event => setPhone(event.target.value)} readOnly={!!lookup?.user}/></label>
        <label className="grid gap-1.5 text-sm text-fg-secondary md:col-span-2">{t('description')}<textarea className={field} rows={2} value={notes} onChange={event => setNotes(event.target.value)}/></label>
        {!lookup?.user && email.trim() && <label className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" checked={sendInvitation} onChange={event => setSendInvitation(event.target.checked)}/>{t('sendInvitation')}</label>}
        <div className="flex gap-2 md:col-span-2"><button className={primary} disabled={busy || (!!lookup && !lookup.canBeAdded)}>{t('save')}</button><button type="button" className={button} onClick={resetForm}>{t('cancel')}</button></div>
      </form>
    </section>}
    <section className={panel + ' overflow-hidden'}>
      {loading ? <p className="p-8 text-center text-sm text-fg-secondary">{t('loading')}</p> : records.length === 0 ? <p className="p-8 text-center text-sm text-fg-secondary">{view === 'invitations' ? t('noInvitations') : t('empty')}</p> :
      <div className="divide-y divide-border-default">
        {records.map(record => {
          const invitation = view === 'invitations'
          const item = record as Athlete & Invitation
          return <article key={`${invitation ? 'i' : 'a'}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
            <div className="min-w-0 flex-1"><p className="font-semibold text-fg" dir="auto">{[item.firstName,item.lastName].filter(Boolean).join(' ') || '—'}</p><p className="mt-1 break-all text-sm text-fg-secondary" dir="ltr">{item.email || '—'}</p><p className="mt-1 text-xs text-fg-muted">{t('status')}: {t(statusKey[item.status] || item.status)}</p></div>
            <div className="flex flex-wrap gap-2">
              {invitation ? <>
                {item.status === 'PENDING' && <><button className={button} disabled={busy} onClick={() => void issueInvitation(() => api.resend(item.id))}>{t('resend')}</button><button className={button} disabled={busy} onClick={() => { if (window.confirm(t('confirmRevoke'))) void act(() => api.revoke(item.id)) }}>{t('revoke')}</button></>}
              </> : <>
                {view === 'archive' ? <button className={button} disabled={busy} onClick={() => void act(() => api.restore(item.id))}>{t('restore')}</button> :
                  <><button className={button} disabled={busy} onClick={() => void issueInvitation(() => api.createInvitation(item.id))}>{t('invite')}</button><button className={button} disabled={busy} onClick={() => { if (window.confirm(t('confirmArchive'))) void act(() => api.archive(item.id)) }}>{t('archiveAction')}</button></>}
              </>}
            </div>
          </article>
        })}
      </div>}
      <footer className="flex items-center justify-between border-t border-border-default px-4 py-3 text-sm text-fg-secondary"><span>{t('page')} {number.format(page + 1)} / {number.format(Math.max(totalPages,1))}</span><div className="flex gap-2"><button className={button} disabled={page <= 0 || loading} onClick={() => setPage(value => value - 1)}>{t('previous')}</button><button className={button} disabled={page + 1 >= totalPages || loading} onClick={() => setPage(value => value + 1)}>{t('next')}</button></div></footer>
    </section>
    {receipt && <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"><section className={panel + ' w-full max-w-md p-6'}><h2 className="text-lg font-bold text-fg">{t('code')}</h2><p className="my-4 rounded-xl bg-surface-muted p-4 text-center font-mono text-3xl font-bold tracking-[.3em]" dir="ltr">{receipt.code || '—'}</p><button className={primary + ' w-full'} onClick={() => setReceipt(undefined)}>{t('close')}</button></section></div>}
  </main>
}
