import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from './ArrowIcon'

export default function Questions() {
  const { t } = useTranslation()
  const { isAuthenticated } = useAuth()
  return (
    <section className="public-width landing-questions" id="faq" data-home-section aria-labelledby="faq-title">
      <div data-reveal>
        <p className="sport-kicker">{t('landing.faq.label')}</p>
        <h2 id="faq-title">{t('landing.faq.title')}</h2>
        {!isAuthenticated && <Link className="text-action" to="/register/invitation">{t('landing.invitation')}<ArrowIcon /></Link>}
      </div>
      <div data-reveal>
        {['plan', 'code', 'assessment', 'delivery', 'update'].map(id =>
          <details key={id} name="vigo-questions">
            <summary>{t(`landing.faq.${id}.question`)}<span aria-hidden="true" /></summary>
            <p>{t(`landing.faq.${id}.answer`)}</p>
          </details>)}
      </div>
    </section>
  )
}
