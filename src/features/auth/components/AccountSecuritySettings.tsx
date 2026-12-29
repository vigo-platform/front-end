import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import Spinner from '../../../shared/components/feedback/Spinner'
import { userService } from '../../athlete-workouts/services/user.service'
import { useAuth } from '../context/auth-context'

export default function AccountSecuritySettings({ preview = false }: { preview?: boolean }) {
  const { accessToken, user, isPreview } = useAuth()
  // Admin security settings are not managed by these endpoints.
  if (!user || (user.role !== 'COACH' && user.role !== 'ATHLETE')) return null
  return <SecurityCard key={JSON.stringify([user.user_id, accessToken, preview || isPreview])} token={accessToken} preview={preview || Boolean(isPreview)} />
}

function SecurityCard({ token, preview }: { token: string | null; preview: boolean }) {
  const { t } = useTranslation()
  const { user, updateUser } = useAuth()
  const [enabled, setEnabled] = useState<boolean | undefined>(preview ? user?.twoFactorEnabled ?? false : undefined)
  const [loading, setLoading] = useState(!preview)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<{ cause: unknown; key: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(false)
  const inFlight = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (preview) return
    let live = true
    async function readStatus() {
      try {
        if (!token) throw new Error('Missing access token')
        const profile = await userService.getMe(token)
        if (typeof profile.twoFactorEnabled !== 'boolean') throw new Error('Invalid 2FA status')
        if (live) setEnabled(profile.twoFactorEnabled)
      } catch (cause) {
        if (live) setError({ cause, key: 'accountSecurity.loadFailed' })
      } finally {
        if (live) setLoading(false)
      }
    }
    void readStatus()
    return () => { live = false }
  }, [token, preview, attempt])

  function retry() {
    setError(null)
    setEnabled(undefined)
    setLoading(true)
    setAttempt(value => value + 1)
  }

  async function toggle() {
    if (loading || inFlight.current || enabled === undefined || (!preview && !token)) return
    const next = !enabled
    setError(null)
    if (preview) {
      setEnabled(next)
      if (user) updateUser({ ...user, twoFactorEnabled: next })
      return
    }
    inFlight.current = true
    setSaving(true)
    try {
      const confirmed = await userService.setTwoFactorEnabled(token!, next)
      if (!mounted.current) return
      setEnabled(confirmed)
      if (user) updateUser({ ...user, twoFactorEnabled: confirmed })
      if (confirmed !== next) setError({ cause: null, key: 'accountSecurity.updateFailed' })
    } catch (cause) {
      if (!mounted.current) return
      setError({ cause, key: 'accountSecurity.updateFailed' })
      // A verified-email rejection is definitive; a transport or malformed-response
      // failure may have applied the change, so require a fresh read before toggling.
      if (!(cause instanceof ApiError && cause.code === 'VERIFIED_EMAIL_REQUIRED')) setEnabled(undefined)
    } finally {
      inFlight.current = false
      if (mounted.current) setSaving(false)
    }
  }

  const status = loading ? 'loading' : saving ? 'saving' : enabled === undefined ? 'unavailable' : enabled ? 'enabled' : 'disabled'

  return (
    <section className="min-w-0 rounded-2xl border border-border-default bg-surface p-5 sm:p-6 md:col-span-2" aria-labelledby="account-security-title">
      <h2 id="account-security-title" className="text-base font-bold text-fg">{t('accountSecurity.title')}</h2>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border-default bg-surface-subtle p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border-default bg-surface text-fg" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22S4 18 4 11V5l8-3 8 3v6c0 7-8 11-8 11Z"/><path d="m9 12 2 2 4-4"/></svg>
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="account-2fa-label" className="text-sm font-bold text-fg">{t('accountSecurity.twoFactor')}</h3>
          <p id="account-2fa-description" className="mt-1 text-xs leading-relaxed text-fg-muted">{t('accountSecurity.description')}</p>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-3 border-t border-border-default pt-3 sm:col-span-1 sm:justify-end sm:border-t-0 sm:pt-0">
          <span role="status" className={`text-xs font-semibold ${enabled === true && !loading && !saving ? 'text-success-fg' : 'text-fg-muted'}`}>{t(`accountSecurity.${status}`)}</span>
          {loading ? <Spinner size="sm" decorative /> : enabled === undefined ? null : (
            <button type="button" role="switch" aria-checked={enabled} aria-labelledby="account-2fa-label" aria-describedby="account-2fa-description" aria-busy={saving || undefined} disabled={saving || (!preview && !token)} onClick={() => void toggle()} dir="ltr" className={`relative flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-wait motion-reduce:transition-none ${enabled ? 'border-brand bg-brand' : 'border-border-strong bg-surface-muted'}`}>
              <span className={`absolute left-1 flex size-6 items-center justify-center rounded-full bg-white text-zinc-800 shadow-sm transition-transform duration-200 motion-reduce:transition-none ${enabled ? 'translate-x-6' : 'translate-x-0'}`}>{saving && <Spinner size="sm" decorative inheritColor />}</span>
            </button>
          )}
        </div>
      </div>
      {error && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger-border bg-danger-surface px-3 py-2 text-sm text-danger-fg" role="alert">
        <span>{getUserErrorMessage(error.cause, t, error.key)}</span>
        {enabled === undefined && !loading && <button type="button" className="font-semibold underline underline-offset-4" onClick={retry}>{t('accountSecurity.retry')}</button>}
      </div>}
      {preview && <p className="mt-3 text-xs text-fg-muted">{t('accountSecurity.preview')}</p>}
    </section>
  )
}
