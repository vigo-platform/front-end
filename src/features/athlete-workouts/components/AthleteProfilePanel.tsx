import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UserProfile, UpdateProfileRequest, Gender, UserRole, UserStatus } from '../types/user.types'

type Props = {
  profile: UserProfile | null
  onSave: (data: UpdateProfileRequest) => Promise<void>
  onLogout: () => Promise<void>
  isPreview: boolean
  busy: boolean
}

type CalendarParts = {
  year: number
  month: number
  day: number
}

const pad = (value: number) => String(value).padStart(2, '0')

function parseDate(value?: string | null): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
}

function toApiDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function calendarParts(date: Date, persian: boolean): CalendarParts {
  const formatter = new Intl.DateTimeFormat(
    persian ? 'fa-IR-u-ca-persian-nu-latn' : 'en-US',
    { year: 'numeric', month: 'numeric', day: 'numeric' },
  )
  const parts = formatter.formatToParts(date)
  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value),
    day: Number(parts.find((part) => part.type === 'day')?.value),
  }
}

function firstDayOfCalendarMonth(date: Date, persian: boolean): Date {
  const first = new Date(date)
  first.setHours(12, 0, 0, 0)
  while (calendarParts(first, persian).day !== 1) {
    first.setDate(first.getDate() - 1)
  }
  return first
}

function formatDate(value: string | null | undefined, persian: boolean): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(persian ? 'fa-IR-u-ca-persian' : 'en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(date)
}

function roleLabel(role: UserRole, persian: boolean): string {
  const labels: Record<UserRole, [string, string]> = {
    ATHLETE: ['ورزشکار', 'Athlete'],
    COACH: ['مربی', 'Coach'],
    ADMIN: ['مدیر', 'Administrator'],
  }
  return labels[role]?.[persian ? 0 : 1] ?? role
}

function statusLabel(status: UserStatus, persian: boolean): string {
  const labels: Record<UserStatus, [string, string]> = {
    ACTIVE: ['فعال', 'Active'],
    SUSPENDED: ['تعلیق‌شده', 'Suspended'],
  }
  return labels[status]?.[persian ? 0 : 1] ?? status
}

function genderLabel(gender: Gender | undefined, persian: boolean): string {
  if (!gender) return persian ? 'ثبت نشده' : 'Not set'
  const labels: Record<Gender, [string, string]> = {
    MALE: ['مرد', 'Male'],
    FEMALE: ['زن', 'Female'],
    OTHER: ['سایر', 'Other'],
  }
  return labels[gender]?.[persian ? 0 : 1] ?? gender
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium text-fg-secondary">
      <span>{label}</span>
      {children}
    </label>
  )
}

const inputClass =
  'h-12 w-full rounded-2xl border border-border-default bg-surface px-4 text-sm text-fg shadow-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-[var(--focus-ring)]'

function LocalizedDatePicker({
  value,
  onChange,
  persian,
  label,
}: {
  value: string
  onChange: (value: string) => void
  persian: boolean
  label: string
}) {
  const [open, setOpen] = useState(false)
  const selected = parseDate(value)
  const [visibleMonth, setVisibleMonth] = useState<Date>(() => selected ?? new Date())
  const monthStart = firstDayOfCalendarMonth(visibleMonth, persian)
  const monthParts = calendarParts(monthStart, persian)
  const monthTitle = new Intl.DateTimeFormat(
    persian ? 'fa-IR-u-ca-persian' : 'en-US',
    { month: 'long', year: 'numeric' },
  ).format(monthStart)
  const weekDays = persian
    ? ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
  const offset = persian ? (monthStart.getDay() + 1) % 7 : monthStart.getDay()
  const gridStart = new Date(monthStart)
  gridStart.setDate(gridStart.getDate() - offset)
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)
    return date
  })
  const today = new Date()
  const formatDay = (date: Date) => new Intl.NumberFormat(persian ? 'fa-IR' : 'en-US').format(
    calendarParts(date, persian).day,
  )

  const moveMonth = (amount: number) => {
    const next = new Date(monthStart)
    next.setDate(15)
    next.setDate(next.getDate() + amount * 20)
    setVisibleMonth(firstDayOfCalendarMonth(next, persian))
  }

  return (
    <div className="relative">
      <span className="sr-only">{label}</span>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => {
          if (!open && selected) setVisibleMonth(selected)
          setOpen((current) => !current)
        }}
        className={`${inputClass} flex items-center justify-between gap-3 text-start`}
      >
        <span className={value ? 'text-fg' : 'text-fg-muted'}>
          {selected
            ? new Intl.DateTimeFormat(persian ? 'fa-IR-u-ca-persian' : 'en-US', {
                dateStyle: 'long',
              }).format(selected)
            : (persian ? 'انتخاب تاریخ' : 'Choose a date')}
        </span>
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-fg-muted" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </button>

      {open && (
        <div
          dir={persian ? 'rtl' : 'ltr'}
          className="absolute z-30 mt-2 w-[min(340px,calc(100vw-3rem))] rounded-3xl border border-border-default bg-surface p-4 text-fg shadow-2xl"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              className="grid size-9 place-items-center rounded-xl border border-border-default text-lg hover:bg-surface-muted"
              aria-label={persian ? 'ماه قبل' : 'Previous month'}
            >
              ‹
            </button>
            <div className="text-sm font-bold">{monthTitle}</div>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              className="grid size-9 place-items-center rounded-xl border border-border-default text-lg hover:bg-surface-muted"
              aria-label={persian ? 'ماه بعد' : 'Next month'}
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((day) => (
              <div key={day} className="grid h-9 place-items-center text-xs font-semibold text-fg-muted">
                {day}
              </div>
            ))}
            {days.map((date) => {
              const parts = calendarParts(date, persian)
              const inMonth = parts.year === monthParts.year && parts.month === monthParts.month
              const isSelected = selected?.toDateString() === date.toDateString()
              const isToday = today.toDateString() === date.toDateString()
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  disabled={!inMonth}
                  onClick={() => {
                    onChange(toApiDate(date))
                    setOpen(false)
                  }}
                  className={[
                    'grid aspect-square place-items-center rounded-xl text-sm transition',
                    inMonth ? 'text-fg hover:bg-surface-muted' : 'cursor-default text-transparent',
                    isSelected ? 'bg-brand font-bold text-on-brand hover:bg-brand' : '',
                    isToday && !isSelected ? 'ring-1 ring-brand' : '',
                  ].join(' ')}
                >
                  {formatDay(date)}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border-default pt-3">
            <button
              type="button"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
              className="text-xs font-semibold text-fg-secondary hover:text-fg"
            >
              {persian ? 'پاک کردن' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(toApiDate(today))
                setVisibleMonth(today)
                setOpen(false)
              }}
              className="rounded-xl bg-surface-muted px-3 py-2 text-xs font-semibold"
            >
              {persian ? 'امروز' : 'Today'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AthleteProfilePanel({ profile, onSave, onLogout, isPreview, busy }: Props) {
  const { i18n } = useTranslation()
  const persian = i18n.resolvedLanguage?.startsWith('fa') ?? false
  const tr = (fa: string, en: string) => (persian ? fa : en)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(profile?.display_name ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '')
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? '')
  const [gender, setGender] = useState<Gender | ''>(profile?.gender ?? '')

  const startEditing = () => {
    setName(profile?.display_name ?? '')
    setAvatarUrl(profile?.avatar_url ?? '')
    setBirthDate(profile?.birth_date ?? '')
    setGender(profile?.gender ?? '')
    setEditing(true)
  }

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      await onSave({
        display_name: name.trim(),
        avatar_url: avatarUrl.trim() || null,
        birth_date: birthDate || null,
        gender: gender || undefined,
      })
      setEditing(false)
    } catch {
      // The parent displays the API error; keep the form open so values are not lost.
    }
  }

  const genderOptions: { value: Gender | ''; label: string }[] = [
    { value: '', label: tr('انتخاب نشده', 'Not set') },
    { value: 'MALE', label: tr('مرد', 'Male') },
    { value: 'FEMALE', label: tr('زن', 'Female') },
    { value: 'OTHER', label: tr('سایر', 'Other') },
  ]

  return (
    <section className="overflow-visible rounded-[28px] border border-border-default bg-surface p-5 shadow-sm sm:p-7 lg:p-8">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide text-brand">
            {tr('اطلاعات حساب کاربری', 'ACCOUNT INFORMATION')}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {tr('پروفایل من', 'My profile')}
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            {tr('اطلاعات شخصی و وضعیت حساب خود را مدیریت کنید.', 'Manage your personal information and account details.')}
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover"
          >
            <span aria-hidden="true">✎</span>
            {tr('ویرایش پروفایل', 'Edit profile')}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={tr('نام نمایشی', 'Display name')}>
              <input
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClass}
                autoComplete="name"
              />
            </Field>
            <Field label={tr('آدرس تصویر پروفایل', 'Profile image URL')}>
              <input
                type="text"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                className={inputClass}
                placeholder="/api/v1/media/..."
                dir="ltr"
              />
            </Field>
            <Field label={tr('تاریخ تولد', 'Date of birth')}>
              <LocalizedDatePicker
                value={birthDate}
                onChange={setBirthDate}
                persian={persian}
                label={tr('انتخاب تاریخ تولد', 'Choose date of birth')}
              />
            </Field>
            <Field label={tr('جنسیت', 'Gender')}>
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
              onClick={() => setEditing(false)}
              disabled={busy}
              className="h-11 rounded-full border border-border-default px-5 text-sm font-semibold text-fg-secondary hover:bg-surface-muted disabled:opacity-50"
            >
              {tr('انصراف', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-on-brand shadow-sm hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? tr('در حال ذخیره…', 'Saving…') : tr('ذخیره تغییرات', 'Save changes')}
            </button>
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
              <h2 className="break-words text-lg font-bold">{profile?.display_name || tr('نام ثبت نشده', 'Name not set')}</h2>
              <p className="mt-1 break-all text-sm text-fg-muted">{profile?.email || '—'}</p>
              <span className="mt-2 inline-flex rounded-full border border-border-default bg-surface px-3 py-1 text-xs font-semibold text-fg-secondary">
                {roleLabel(profile?.role ?? 'ATHLETE', persian)}
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              [tr('تلفن همراه', 'Phone number'), profile?.phone || '—'],
              [tr('تاریخ تولد', 'Date of birth'), profile?.birth_date
                ? new Intl.DateTimeFormat(persian ? 'fa-IR-u-ca-persian' : 'en-US', { dateStyle: 'long' }).format(parseDate(profile.birth_date) ?? new Date(profile.birth_date))
                : '—'],
              [tr('جنسیت', 'Gender'), genderLabel(profile?.gender, persian)],
              [tr('نقش حساب', 'Account role'), roleLabel(profile?.role ?? 'ATHLETE', persian)],
              [tr('وضعیت حساب', 'Account status'), statusLabel(profile?.status ?? 'ACTIVE', persian)],
              [tr('تاریخ ایجاد حساب', 'Account created'), formatDate(profile?.created_at, persian)],
              [tr('آخرین تغییر', 'Last updated'), formatDate(profile?.updated_at, persian)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-2xl border border-border-default bg-surface p-4">
                <dt className="text-xs font-medium text-fg-muted">{label}</dt>
                <dd className="mt-2 break-words text-sm font-semibold leading-7 text-fg">{value}</dd>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
            <p className="text-xs text-fg-muted">
              {tr('برای تغییر اطلاعات شخصی، گزینه ویرایش پروفایل را انتخاب کنید.', 'Select Edit profile to change your personal information.')}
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
                  {tr('خروج از حساب', 'Sign out')}
                </button>
              )}
              <button
                type="button"
                onClick={startEditing}
                className="h-10 shrink-0 rounded-full border border-border-default px-4 text-sm font-semibold hover:bg-surface-muted"
              >
                {tr('ویرایش', 'Edit')}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
