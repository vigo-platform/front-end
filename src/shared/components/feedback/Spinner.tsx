import { useTranslation } from 'react-i18next'
import './feedback.css'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  decorative?: boolean
  inheritColor?: boolean
}

const sizes = { sm: 16, md: 22, lg: 36 }

function Spinner({ size = 'md', className = '', decorative = false, inheritColor = false }: SpinnerProps) {
  const { t } = useTranslation()
  return (
    <span
      role={decorative ? undefined : 'status'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : t('auth.working')}
      className={`vigo-spinner ${inheritColor ? '' : 'text-brand'} ${className}`.trim()}
      style={{ fontSize: sizes[size] }}
    >
      <i /><i /><i />
    </span>
  )
}

export default Spinner
