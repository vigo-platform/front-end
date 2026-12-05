import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { NavigationItem } from '../../../app/config/navigation'

interface NavigationProps {
  items: NavigationItem[]
  mobile?: boolean
}

export function WorkspaceNavigation({ items, mobile = false }: NavigationProps) {
  const { t } = useTranslation()
  if (!items.length) return null

  return (
    <nav
      aria-label={t('navigation.main')}
      className={mobile
        ? 'flex gap-x-4 gap-y-1 flex-wrap border-b border-border-default bg-surface px-4 py-1 sm:px-6 md:hidden'
        : 'grid gap-1'}
    >
      {items.map((item) => (
        <NavLink
          key={item.href}
          to={item.href}
          end
          className={({ isActive }) =>
            (mobile ? 'inline-flex min-h-10 items-center border-b-2 px-0.5 text-sm ' :
              'flex min-h-10 items-center rounded-lg border-s-2 px-3 text-sm ') +
            (isActive
              ? mobile
                ? 'border-brand font-semibold text-brand'
                : 'border-s-brand bg-success-surface font-semibold text-fg'
              : 'border-transparent font-medium text-fg-secondary hover:bg-surface-muted hover:text-fg')
          }
        >
          {t(item.label)}
        </NavLink>
      ))}
    </nav>
  )
}

function Sidebar({ items, label }: { items: NavigationItem[]; label: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-6 overflow-y-auto border-e border-border-default bg-surface px-3 py-5 md:flex">
      <Link
        to={items[0]?.href ?? '/'}
        className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-on-brand">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12h4l2-6 4 12 2-6h6" />
          </svg>
        </span>
        <span className="min-w-0 truncate">Vigo<span className="sr-only"> · {label}</span></span>
      </Link>
      <WorkspaceNavigation items={items} />
    </aside>
  )
}

export default Sidebar
