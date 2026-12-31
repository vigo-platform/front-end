import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import BrandMark from './BrandMark'
import ArrowIcon from './ArrowIcon'

export default function PublicFooter() {
  const { t } = useTranslation()
  const { isAuthenticated, isInitializing } = useAuth()
  return (
    <footer className="public-footer">
      <div className="public-width">
        <div className="footer-main">
          <div className="footer-brand">
            <BrandMark />
            <p>{t('landing.footer.about')}</p>
          </div>
          <nav aria-label={t('ui.Footer navigation')}>
            <div>
              <h2>{t('landing.coaches')}</h2>
              <Link to="/#coaches">{t('landing.nav.coachTools')}</Link>
              <Link to="/for-coaches">{t('landing.guide.coach.label')}</Link>
              {!isAuthenticated && !isInitializing && <Link to="/coaches/apply">{t('landing.slides.coaching.action')}</Link>}
            </div>
            <div>
              <h2>{t('landing.athletes')}</h2>
              <Link to="/coaches">{t('landing.nav.findCoach')}</Link>
              <Link to="/for-athletes">{t('landing.guide.athlete.label')}</Link>
              {!isAuthenticated && <Link to="/register/invitation">{t('landing.invitation')}</Link>}
            </div>
            <div>
              <h2>{t('landing.nav.account')}</h2>
              {isAuthenticated ? <Link to="/dashboard">{t('landing.dashboardAction')}</Link> : !isInitializing && <>
                <Link to="/login">{t('common.signIn')}</Link>
                <Link to="/register">{t('ui.Get started')}</Link>
              </>}
              <Link to="/#faq">{t('landing.faq.title')}</Link>
            </div>
          </nav>
        </div>
        <div className="footer-base">
          <span dir="ltr">© {new Date().getFullYear()} Vigo</span>
          <button type="button" onClick={() => {
            window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
            document.querySelector<HTMLElement>('.nav-brand')?.focus({ preventScroll: true })
          }}>{t('landing.footer.top')} <ArrowIcon /></button>
        </div>
      </div>
    </footer>
  )
}
