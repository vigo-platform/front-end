import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'

interface PageHeaderProps {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  backTo?: { href: string; label: string }
}

/**
 * One heading rhythm for every workspace page:
 * eyebrow → display title → supporting line, with actions aligned to the end.
 */
function PageHeader({ eyebrow, title, description, actions, backTo }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-5 border-b border-line pb-6 xl:flex-row xl:items-end xl:justify-between">
      <div className="min-w-0">
        {backTo && (
          <div className="mb-4">
            <Link
              to={backTo.href}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted transition hover:text-ink"
            >
              <Icon name="arrow-left" size={13} className="rtl:-scale-x-100" />
              {backTo.label}
            </Link>
          </div>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="display mt-3 text-[clamp(28px,4vw,44px)] text-ink">{title}</h1>
        {description && <p className="lede mt-2.5 max-w-2xl">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  )
}

export default PageHeader
