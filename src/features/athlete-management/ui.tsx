import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import LoadingButton from '../../shared/components/feedback/LoadingButton'
import RecordStatus, { type RecordStatusIcon } from '../../shared/components/ui/RecordStatus'
import { control } from './utils'

const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  archive: 'M3 4h18v4H3z M5 8v12h14V8m-9 4h4',
  link: 'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
  plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M18 6 6 18', search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 5 5 5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-5v5l3 2',
  chevron: 'm9 18 6-6-6-6', arrow: 'M5 12h14m-6-6 6 6-6 6', check: 'm5 12 4 4L19 6',
  moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z', sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2m-2 5a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18m-9-9c-5 5-5 13 0 18 5-5 5-13 0-18Z',
  dots: 'M5 12h.01m7 0h.01m7 0h.01', sort: 'M8 19V5m-3 3 3-3 3 3m5-3v14m-3-3 3 3 3-3',
} as const
export type IconName = keyof typeof paths
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'dots' ? 3 : 1.65} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Button({ children, variant = 'plain', className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'plain' | 'primary' | 'danger'; loading?: boolean }) {
  const style = { plain: 'border border-border-default bg-surface hover:bg-surface-muted', primary: 'bg-brand text-on-brand hover:bg-brand-hover', danger: 'border border-danger-border bg-danger-surface text-danger-fg' }
  return <LoadingButton type={type} className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-55 ${style[variant]} ${className}`} {...props}>{children}</LoadingButton>
}
export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">{label}<input {...props} className={control}/></label>
}
export function Badge({ status }: { status: string }) {
  const { t } = useTranslation('athleteManagement')
  const tone = ['CONNECTED', 'ACCEPTED'].includes(status) ? 'bg-[#e8f1e2] text-[#2f5b37] [[data-theme=dark]_&]:bg-success-surface [[data-theme=dark]_&]:text-success-fg'
    : ['INVITED', 'PENDING'].includes(status) ? 'bg-warning-surface text-warning-fg'
    : ['INVITATION_REVOKED', 'REVOKED'].includes(status) ? 'bg-danger-surface text-danger-fg' : 'bg-surface-muted text-fg-secondary'
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}><span className="size-1.5 rounded-full bg-current"/>{t(status)}</span>
}
const directoryStatuses: Record<string, { tone: string; icon: RecordStatusIcon }> = {
  CONNECTED: { tone: 'delivered', icon: 'link' },
  ACCEPTED: { tone: 'delivered', icon: 'check' },
  INVITED: { tone: 'pending', icon: 'mail' },
  PENDING: { tone: 'pending', icon: 'clock' },
  MANUAL: { tone: 'draft', icon: 'user' },
  INVITATION_EXPIRED: { tone: 'neutral', icon: 'clock' },
  EXPIRED: { tone: 'neutral', icon: 'clock' },
  INVITATION_REVOKED: { tone: 'danger', icon: 'close' },
  REVOKED: { tone: 'danger', icon: 'close' },
}

export function DirectoryStatus({ status }: { status: string }) {
  const { t } = useTranslation('athleteManagement')
  const { tone, icon } = directoryStatuses[status] ?? { tone: 'neutral', icon: 'clock' }
  return <RecordStatus label={t(status)} tone={tone} icon={icon}/>
}

export function Modal({ title, children, close, closeDisabled = false, className = '' }: { title: string; children: ReactNode; close: () => void; closeDisabled?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    if (!dialog.open) dialog.showModal()
    return () => { dialog.close(); if (opener instanceof HTMLElement && opener.isConnected) opener.focus() }
  }, [])
  const { t } = useTranslation('athleteManagement')
  return <dialog ref={ref} aria-labelledby={id} className={`fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-border-default bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/50 ${className}`} onCancel={event => { event.preventDefault(); if (!closeDisabled) close() }}>
    <div className="flex items-center justify-between gap-3 border-b border-border-default px-5 py-3"><h2 id={id} className="text-xl font-extrabold">{title}</h2><Button className="px-0" onClick={close} disabled={closeDisabled} aria-label={t('close')}><Icon name="close" size={17}/></Button></div>
    <div className="space-y-4 p-5">{children}</div>
  </dialog>
}
