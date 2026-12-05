import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon'

/* ------------------------------------------------------------------ Avatar */

function getInitials(name?: string | null) {
  if (!name) return 'V'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

interface AvatarProps {
  name?: string | null
  src?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const avatarSizes = {
  xs: 'h-7 w-7 text-[9px]',
  sm: 'h-9 w-9 text-[10px]',
  md: 'h-11 w-11 text-[12px]',
  lg: 'h-14 w-14 text-[15px]',
  xl: 'h-20 w-20 text-[22px]',
}

export function Avatar({ name, src, size = 'md', className = '' }: AvatarProps) {
  const base = `${avatarSizes[size]} shrink-0 rounded-full object-cover`
  if (src) {
    return <img src={src} alt="" className={`${base} ${className}`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`${base} grid place-items-center bg-moss font-extrabold tracking-wide text-accent ${className}`}
    >
      {getInitials(name)}
    </span>
  )
}

/* -------------------------------------------------------------- StatusPill */

const statusTone: Record<string, string> = {
  ACTIVE: 'chip-lime',
  APPROVED: 'chip-lime',
  DELIVERED: 'chip-lime',
  SUCCESS: 'chip-lime',
  PENDING: 'border-[#e7d7a6] bg-[#fdf6e3] text-[#8a6410]',
  SUSPENDED: 'border-[#ecc9bd] bg-[#fdf0ea] text-[#b5371c]',
  REJECTED: 'border-[#ecc9bd] bg-[#fdf0ea] text-[#b5371c]',
  ARCHIVED: 'border-line bg-soft-gray text-muted',
}

export function StatusPill({ value, className = '' }: { value: string; className?: string }) {
  const tone = statusTone[value?.toUpperCase()] ?? 'border-line bg-soft-gray text-muted'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] ${tone} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {value}
    </span>
  )
}

/* -------------------------------------------------------------- EmptyState */

interface EmptyStateProps {
  icon?: IconName
  title: string
  description?: string
  action?: ReactNode
  tone?: 'light' | 'dark'
}

export function EmptyState({ icon = 'info', title, description, action, tone = 'light' }: EmptyStateProps) {
  const dark = tone === 'dark'
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[18px] border border-dashed px-6 py-12 text-center ${
        dark ? 'border-white/15 bg-white/[0.03]' : 'border-border bg-paper/60'
      }`}
    >
      <span
        className={`grid h-12 w-12 place-items-center rounded-full ${
          dark ? 'bg-white/[0.07] text-accent' : 'bg-soft-gray text-moss'
        }`}
      >
        <Icon name={icon} size={22} />
      </span>
      <p className={`mt-4 text-[15px] font-bold ${dark ? 'text-white' : 'text-ink'}`}>{title}</p>
      {description && (
        <p className={`mt-2 max-w-md text-[12.5px] leading-6 ${dark ? 'text-white/55' : 'text-muted'}`}>
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ------------------------------------------------------------- NoticeBanner */

export function NoticeBanner({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'danger' | 'success' | 'warn'
  title?: string
  children: ReactNode
}) {
  const tones = {
    info: 'border-line bg-paper text-muted',
    danger: 'border-[#ecc9bd] bg-[#fdf1ec] text-[#8f2e17]',
    success: 'border-[#cfe3bf] bg-[#f1f8e8] text-[#2f6b3a]',
    warn: 'border-[#e7d7a6] bg-[#fdf6e3] text-[#7a5a0e]',
  } as const
  const icons = { info: 'info', danger: 'alert', success: 'check', warn: 'alert' } as const

  return (
    <div
      role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-[12px] leading-5 ${tones[tone]}`}
    >
      <Icon name={icons[tone]} size={15} className="mt-0.5 shrink-0" />
      <div>
        {title && <p className="font-bold">{title}</p>}
        <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- StatTile */

interface StatTileProps {
  label: string
  value: ReactNode
  caption?: string
  icon?: IconName
  tone?: 'paper' | 'accent' | 'dark'
  footer?: ReactNode
}

export function StatTile({ label, value, caption, icon, tone = 'paper', footer }: StatTileProps) {
  if (tone === 'accent') {
    return (
      <article className="relative flex flex-col justify-between overflow-hidden rounded-[18px] border border-accent-deep/40 bg-accent p-5 text-ink">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-ink/55">{label}</p>
          {icon && <Icon name={icon} size={16} className="text-ink/40" />}
        </div>
        <p className="numeral mt-6 text-[38px] text-ink">{value}</p>
        {caption && <p className="mt-1 text-[10.5px] font-semibold text-ink/60">{caption}</p>}
        {footer}
      </article>
    )
  }

  if (tone === 'dark') {
    return (
      <article className="card-dark flex flex-col justify-between p-5">
        <div className="relative z-10 flex items-start justify-between gap-3">
          <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-white/45">{label}</p>
          {icon && <Icon name={icon} size={16} className="text-accent/70" />}
        </div>
        <p className="numeral relative z-10 mt-6 text-[38px] text-white">{value}</p>
        {caption && <p className="relative z-10 mt-1 text-[10.5px] text-white/45">{caption}</p>}
      </article>
    )
  }

  return (
    <article className="card flex flex-col justify-between p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-muted">{label}</p>
        {icon && <Icon name={icon} size={16} className="text-faint" />}
      </div>
      <p className="numeral mt-6 text-[38px] text-ink">{value}</p>
      {caption && <p className="mt-1 text-[10.5px] text-muted">{caption}</p>}
      {footer}
    </article>
  )
}

/* ------------------------------------------------------------ SectionTitle */

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string
  title: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-2 text-[19px] font-extrabold tracking-[-0.025em] text-ink">{title}</h2>
      </div>
      {action}
    </div>
  )
}

