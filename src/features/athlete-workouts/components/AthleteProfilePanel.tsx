import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import JalaliDatePicker from '../../../shared/components/ui/JalaliDatePicker'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isHttpsUrl } from '../services/user.service'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import type { UserProfile, UpdateProfileRequest, Gender, UserRole, UserStatus } from '../types/user.types'

type Props = {
  profile: UserProfile | null
  onSave: (data: UpdateProfileRequest) => Promise<void>
  onLogout: () => Promise<void>
  isPreview: boolean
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
  'h-12 w-full rounded-2xl border border-border-default bg-surface px-4 text-sm text-fg shadow-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-[var(--focus-ring)]'

export default function AthleteProfilePanel({ profile, onSave, onLogout, isPreview, busy }: Props) {
  const { t, i18n } = useTranslation()
  const persian = isPersianLanguage(i18n)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(profile?.display_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [gender, setGender] = useState<Gender | ''>(profile?.gender ?? '')
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; avatarUrl?: string }>({})
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('')

  const startEditing = () => {
    setName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
    setBirthDate(profile?.birth_date ?? '')
    setGender(profile?.gender ?? '')
    setFieldErrors({})
    setFailedAvatarUrl('')
    setEditing(true)
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const trimmedName = name.trim()
    const trimmedAvatarUrl = avatarUrl.trim()
    const errors: { name?: string; avatarUrl?: string } = {}
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      errors.name = t('athleteProfilePanel.nameError')
    }
    if (trimmedAvatarUrl && !isHttpsUrl(trimmedAvatarUrl)) {
      errors.avatarUrl = t('athleteProfilePanel.profileImageUrlError')
    }
    setFieldErrors(errors)
    if (errors.name || errors.avatarUrl) return
    try {
      await onSave({
        display_name: trimmedName,
        avatar_url: trimmedAvatarUrl || null,
        birth_date: birthDate || null,
        gender: gender || null,
      })
      setEditing(false)
    } catch {
      // The parent displays the API error; keep the form open so values are not lost.
    }
  }

  const previewAvatar = isHttpsUrl(avatarUrl) && failedAvatarUrl !== avatarUrl.trim() ? avatarUrl.trim() : ''

  const genderOptions: { value: Gender | ''; label: string }[] = [
    { value: '', label: t('athleteProfilePanel.notSet') },
    { value: 'MALE', label: t('athleteProfilePanel.gender.male') },
    { value: 'FEMALE', label: t('athleteProfilePanel.gender.female') },
    { value: 'OTHER', label: t('athleteProfilePanel.gender.other') },
  ]

  return (
    <section className="overflow-visible rounded-[28px] border border-border-default bg-surface p-5 shadow-sm sm:p-7 lg:p-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-brand">
            {t('athleteProfilePanel.accountInformation')}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {t('athleteProfilePanel.title')}
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            {t('athleteProfilePanel.subtitle')}
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover"
          >
            <span aria-hidden="true">✎</span>
            {t('athleteProfilePanel.editProfile')}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-6" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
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
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-border-default bg-surface-muted text-sm font-bold text-brand">
                  {previewAvatar ? (
                    <img
                      src={previewAvatar}
                      alt=""
                      className="h-full w-full object-cover"
                      onError={() => setFailedAvatarUrl(avatarUrl.trim())}
                    />
                  ) : (
                    name.trim().slice(0, 1) || '—'
                  )}
                </span>
                <input
                  type="url"
                  inputMode="url"
                  value={avatarUrl}
                  onChange={(event) => {
                    setAvatarUrl(event.target.value)
                    if (fieldErrors.avatarUrl) setFieldErrors((current) => ({ ...current, avatarUrl: undefined }))
                  }}
                  className={`${inputClass} min-w-0 flex-1 ${fieldErrors.avatarUrl ? 'border-danger-border focus:border-danger-fg' : ''}`}
                  aria-invalid={!!fieldErrors.avatarUrl}
                  placeholder="https://example.com/avatar.jpg"
                  maxLength={500}
                  dir="ltr"
                />
              </div>
            </Field>
            <Field label={t('athleteProfilePanel.dateOfBirth')}>
              <JalaliDatePicker
                value={birthDate}
                onChange={setBirthDate}
                mode="date"
                persian={persian}
                size="lg"
                ariaLabel={t('athleteProfilePanel.chooseDateOfBirth')}
                placeholder={t('athleteProfilePanel.chooseDate')}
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
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-default pt-5">
            <button
              type="button"
              onClick={() => {
                setEditing(false)
                setFieldErrors({})
              }}
              disabled={busy}
              className="h-11 rounded-full border border-border-default px-5 text-sm font-semibold text-fg-secondary hover:bg-surface-muted disabled:opacity-50"
            >
              {t('storage.cancel')}
            </button>
            <LoadingButton
              type="submit"
              loading={busy}
              className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('storage.save')}
            </LoadingButton>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-7 flex flex-wrap items-center gap-4 rounded-3xl bg-surface-muted p-4 sm:p-5">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface text-xl font-bold text-brand">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                profile?.display_name?.slice(0, 1) ?? '—'
              )}
            </div>
            <div className="min-w-0">
              <h2 className="break-words text-lg font-bold">{profile?.display_name || t('athleteProfilePanel.nameNotSet')}</h2>
              <p className="mt-1 break-all text-sm text-fg-muted">{profile?.email || '—'}</p>
              <span className="mt-2 inline-flex rounded-full border border-border-default bg-surface px-3 py-1 text-xs font-semibold text-fg-secondary">
                {roleLabel(profile?.role ?? 'ATHLETE', t)}
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [t('athleteProfilePanel.phoneNumber'), profile?.phone || '—'],
              [t('athleteProfilePanel.dateOfBirth'), formatBirthDate(profile?.birth_date, persian)],
              [t('athleteProfilePanel.genderLabel'), genderLabel(profile?.gender, t)],
              [t('athleteProfilePanel.accountRole'), roleLabel(profile?.role ?? 'ATHLETE', t)],
              [t('athleteProfilePanel.accountStatus'), statusLabel(profile?.status ?? 'ACTIVE', t)],
              [t('athleteProfilePanel.accountCreated'), formatDate(profile?.created_at, persian)],
              [t('athleteProfilePanel.lastUpdated'), formatDate(profile?.updated_at, persian)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-2xl border border-border-default bg-surface p-4">
                <dt className="text-xs font-medium text-fg-muted">{label}</dt>
                <dd className="mt-2 break-words text-sm font-semibold leading-7 text-fg">{value}</dd>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
            <p className="text-xs text-fg-muted">
              {t('athleteProfilePanel.editHint')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!isPreview && (
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-danger-border px-4 text-sm font-semibold text-danger-fg transition hover:bg-danger-surface"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 17l5-5-5-5M15 12H3" />
                    <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
                  </svg>
                  {t('common.signOut')}
                </button>
              )}
              <button
                type="button"
                onClick={startEditing}
                className="h-10 shrink-0 rounded-full border border-border-default px-4 text-sm font-semibold hover:bg-surface-muted"
              >
                {t('storage.edit')}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
