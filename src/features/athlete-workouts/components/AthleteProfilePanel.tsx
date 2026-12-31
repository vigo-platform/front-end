import { toLatinKeyboard } from '../../../shared/utils/verification-code'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isHttpsUrl } from '../services/user.service'
import { isPersianLanguage } from '../../../shared/utils/language'
import AccountAvatar from '../../../shared/components/ui/AccountAvatar'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { formatDateValue, parseDisplayDate } from '../../../shared/utils/date'
import type { UserProfile, UpdateProfileRequest, Gender, UserRole, UserStatus } from '../types/user.types'

type Props = {
  profile: UserProfile | null
  onSave: (data: UpdateProfileRequest) => Promise<void>
  busy: boolean
}

function formatDate(value: string | null | undefined, persian: boolean): string {
  return formatDateValue(value, persian, { dateStyle: 'full', timeStyle: 'short' })
}

function roleLabel(role: UserRole, t: (key: string) => string): string {
  const labels: Record<UserRole, string> = { ATHLETE: t('athleteProfilePanel.roles.athlete'), COACH: t('athleteProfilePanel.roles.coach'), ADMIN: t('athleteProfilePanel.roles.admin') }
  return labels[role] ?? role
}

function statusLabel(status: UserStatus, t: (key: string) => string): string {
  const labels: Record<UserStatus, string> = { ACTIVE: t('athleteProfilePanel.status.active'), SUSPENDED: t('athleteProfilePanel.status.suspended') }
  return labels[status] ?? status
}

function genderLabel(gender: Gender | null | undefined, t: (key: string) => string): string {
  if (!gender) return t('athleteProfilePanel.notSet')
  const labels: Record<Gender, string> = { MALE: t('athleteProfilePanel.gender.male'), FEMALE: t('athleteProfilePanel.gender.female'), OTHER: t('athleteProfilePanel.gender.other') }
  return labels[gender] ?? gender
}

function formatBirthDate(value: string | null | undefined, persian: boolean): string {
  return formatDateValue(value, persian, { dateStyle: 'long' })
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium text-fg-secondary">
      <span>{label}</span>
      {children}
      {hint && <span className="text-xs font-normal leading-6 text-fg-muted">{hint}</span>}
      {error && (
        <span role="alert" className="text-xs font-semibold leading-6 text-danger-fg">
          {error}
        </span>
      )}
    </label>
  )
}

const inputClass =
  'h-12 w-full rounded-2xl border border-border-default bg-surface px-4 text-base sm:text-sm text-fg shadow-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-[var(--focus-ring)]'

export default function AthleteProfilePanel({ profile, onSave, busy }: Props) {
  const { t, i18n } = useTranslation()
  const persian = isPersianLanguage(i18n)
  const [editing, setEditing] = useState(false)
  const saving = useRef(false)
  const [name, setName] = useState(profile?.display_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [gender, setGender] = useState<Gender | ''>(profile?.gender ?? '')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; avatarUrl?: string; birthDate?: string }>({})
  const [formError, setFormError] = useState('')

  const startEditing = () => {
    setName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
    setBirthDate(profile?.birth_date ?? '')
    setGender(profile?.gender ?? '')
    setFieldErrors({})
    setFormError('')
    setEditing(true)
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || saving.current) return
    const trimmedName = name.trim()
    const trimmedAvatarUrl = avatarUrl.trim()
    const errors: { name?: string; avatarUrl?: string; birthDate?: string } = {}
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      errors.name = t('athleteProfilePanel.nameError')
    }
    if (trimmedAvatarUrl && trimmedAvatarUrl !== profile?.avatar_url && !isHttpsUrl(trimmedAvatarUrl)) {
      errors.avatarUrl = t('athleteProfilePanel.profileImageUrlError')
    }
    if (birthDate) {
      const parsed = parseDisplayDate(birthDate)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !parsed || parsed > new Date()) errors.birthDate = t('coachWorkspace.copy.invalidBirthDate')
    }
    setFieldErrors(errors)
    if (Object.keys(errors).length) return
    setFormError('')
    saving.current = true
    try {
      await onSave({
        display_name: trimmedName,
        ...(trimmedAvatarUrl || profile?.avatar_url ? { avatar_url: trimmedAvatarUrl || null } : {}),
        birth_date: birthDate || null,
        gender: gender || null,
      })
      setEditing(false)
    } catch (error) {
      setFormError(getUserErrorMessage(error, t, 'errors.saveProfile'))
    } finally {
      saving.current = false
    }
  }

  const previewAvatar = avatarUrl === profile?.avatar_url || isHttpsUrl(avatarUrl) ? avatarUrl.trim() : ''
  const changed = name.trim() !== (profile?.display_name ?? '').trim()
    || avatarUrl.trim() !== (profile?.avatar_url ?? '') || birthDate !== (profile?.birth_date ?? '')
    || gender !== (profile?.gender ?? '')

  const genderOptions: { value: Gender | ''; label: string }[] = [
    { value: '', label: t('athleteProfilePanel.notSet') },
    { value: 'MALE', label: t('athleteProfilePanel.gender.male') },
    { value: 'FEMALE', label: t('athleteProfilePanel.gender.female') },
    { value: 'OTHER', label: t('athleteProfilePanel.gender.other') },
  ]

  return (
    <section className="overflow-visible rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-fg">{t('athleteProfilePanel.accountInformation')}</h2>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover"
          >
            <span aria-hidden="true">✎</span>
            {t('athleteProfilePanel.editProfile')}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-5" noValidate>
          <div className="flex items-center gap-4 rounded-2xl border border-border-default bg-surface-subtle p-4">
            <AccountAvatar className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border-default bg-surface-muted text-xl font-bold text-brand" name={name} url={previewAvatar}/>
            <div className="min-w-0"><b className="block break-words text-base">{name || t('athleteProfilePanel.nameNotSet')}</b><p className="mt-1 break-all text-xs text-fg-muted">{profile?.email || '—'}</p></div>
          </div>
          <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Field label={t('athleteProfilePanel.displayName')} error={fieldErrors.name}>
              <input
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  if (fieldErrors.name) setFieldErrors((current) => ({ ...current, name: undefined }))
                }}
                className={`${inputClass} ${fieldErrors.name ? 'border-danger-border focus:border-danger-fg' : ''}`}
                aria-invalid={!!fieldErrors.name}
                autoComplete="name"
              />
            </Field>
            <Field
              label={t('athleteProfilePanel.profileImageUrl')}
              hint={t('athleteProfilePanel.profileImageUrlHint')}
              error={fieldErrors.avatarUrl}
            >
                <input
                  type="url"
                  inputMode="url"
                  value={avatarUrl}
                  onChange={(event) => {
                    setAvatarUrl(event.target.value.replace(/^(?:[^/]+:\/\/)?[^/?#]+/, host => toLatinKeyboard(host)))
                    if (fieldErrors.avatarUrl) setFieldErrors((current) => ({ ...current, avatarUrl: undefined }))
                  }}
                  className={`${inputClass} min-w-0 flex-1 ${fieldErrors.avatarUrl ? 'border-danger-border focus:border-danger-fg' : ''}`}
                  aria-invalid={!!fieldErrors.avatarUrl}
                  placeholder="https://example.com/avatar.jpg"
                  maxLength={500}
                  dir="ltr"
                />
            </Field>
            <Field label={t('athleteProfilePanel.dateOfBirth')} error={fieldErrors.birthDate}>
              <JalaliDatePicker
                value={birthDate}
                onChange={value => {
                  setBirthDate(value)
                  if (fieldErrors.birthDate) setFieldErrors(current => ({ ...current, birthDate: undefined }))
                }}
                mode="date"
                persian={persian}
                size="lg"
                ariaLabel={t('athleteProfilePanel.chooseDateOfBirth')}
                placeholder={t('athleteProfilePanel.chooseDate')}
                invalid={!!fieldErrors.birthDate}
              />
            </Field>
            <Field label={t('athleteProfilePanel.genderLabel')}>
              <select
                value={gender}
                onChange={(event) => setGender(event.target.value as Gender | '')}
                className={inputClass}
                style={{ colorScheme: 'var(--select-color-scheme, light)' }}
              >
                {genderOptions.map((option) => (
                  <option key={option.value} value={option.value} className="bg-surface text-fg">
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </fieldset>
          {formError && <p role="alert" className="rounded-xl border border-danger-border bg-danger-surface p-3 text-sm text-danger-fg">{formError}</p>}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-default pt-5">
            <button
              type="button"
              onClick={() => {
                setEditing(false)
                setFieldErrors({})
              }}
              disabled={busy}
              className="h-11 rounded-xl border border-border-default px-5 text-sm font-semibold text-fg-secondary hover:bg-surface-muted disabled:opacity-50"
            >
              {t('storage.cancel')}
            </button>
            <LoadingButton
              type="submit"
              disabled={!changed}
              loading={busy}
              className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('storage.save')}
            </LoadingButton>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-7 flex flex-wrap items-center gap-4 rounded-2xl border border-border-default bg-surface-subtle p-4 sm:p-5">
            <AccountAvatar className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface text-xl font-bold text-brand" name={profile?.display_name} url={profile?.avatar_url}/>
            <div className="min-w-0">
              <h2 className="break-words text-lg font-bold">{profile?.display_name || t('athleteProfilePanel.nameNotSet')}</h2>
              <p className="mt-1 break-all text-sm text-fg-muted">{profile?.email || '—'}</p>
              <span className="mt-2 inline-flex rounded-full border border-border-default bg-surface px-3 py-1 text-xs font-semibold text-fg-secondary">
                {roleLabel(profile?.role ?? 'ATHLETE', t)}
              </span>
            </div>
          </div>

          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [t('athleteProfilePanel.phoneNumber'), profile?.phone || '—'],
              [t('athleteProfilePanel.dateOfBirth'), formatBirthDate(profile?.birth_date, persian)],
              [t('athleteProfilePanel.genderLabel'), genderLabel(profile?.gender, t)],
              [t('athleteProfilePanel.accountRole'), roleLabel(profile?.role ?? 'ATHLETE', t)],
              [t('athleteProfilePanel.accountStatus'), statusLabel(profile?.status ?? 'ACTIVE', t)],
              [t('athleteProfilePanel.accountCreated'), formatDate(profile?.created_at, persian)],
              [t('athleteProfilePanel.lastUpdated'), formatDate(profile?.updated_at, persian)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 border-b border-border-default py-4">
                <dt className="text-xs font-medium text-fg-muted">{label}</dt>
                <dd className="mt-2 break-words text-sm font-semibold leading-7 text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  )
}
