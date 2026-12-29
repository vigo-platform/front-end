import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** The shared Skeleton is decorative; announce the actual pending operation once. */
export default function ProgramLoading({ children, label = 'loadingProgram', className = 'vg-stack' }: {
  children: ReactNode
  label?: 'loadingProgram' | 'loadingCatalog' | 'loadingHistory' | 'loadingRevision'
  className?: string
}) {
  const { t } = useTranslation()
  return <div role="status" className={className}><span className="sr-only">{t('dynamicProgram.' + label)}</span>{children}</div>
}
