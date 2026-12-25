import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

function BrandMark() {
  const { t } = useTranslation()
  return (
    <Link to="/" aria-label={t('landing.nav.brandHome')} className="inline-flex items-center">
      <img src="/vigo-logo.svg" alt="Vigo" className="h-10 w-auto max-w-[132px] object-contain vigo-logo" />
    </Link>
  )
}

export default BrandMark
