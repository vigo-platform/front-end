import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from '../components/ArrowIcon'
import LandingImage from '../components/LandingImage'
import './guide.css'

type Audience = 'coach' | 'athlete'

function GuideChecklist({ prefix }: { prefix: string }) {
  const { t, i18n } = useTranslation()
  const [checked, setChecked] = useState<number[]>([])
  const options = [1, 2, 3]
  return (
    <aside className="guide-checklist" aria-labelledby="checklist-title">
      <h2 id="checklist-title">{t(prefix + '.checklist')}</h2>
      <div className="guide-progress">
        <progress value={checked.length} max={options.length} aria-labelledby="checklist-title" />
        <span dir="ltr" role="status">{checked.length.toLocaleString(i18n.language)} / {options.length.toLocaleString(i18n.language)}</span>
      </div>
      {options.map(id => (
        <label key={id}>
          <input type="checkbox" checked={checked.includes(id)} onChange={event => {
            const selected = event.currentTarget.checked
            setChecked(values => selected ? [...values, id] : values.filter(item => item !== id))
          }} />
          <span>{t(prefix + '.check' + id)}</span>
        </label>
      ))}
    </aside>
  )
}

export default function GuidePage({ audience }: { audience: Audience }) {
  const { t, i18n } = useTranslation()
  const { isAuthenticated } = useAuth()
  const coach = audience === 'coach'
  const prefix = 'landing.guide.' + audience
  const destination = coach ? (isAuthenticated ? '/dashboard' : '/coaches/apply') : '/coaches'
  return (
    <main className="public-width vigo-guide" key={audience}>
      <section className="guide-cover">
        <div>
          <p className="sport-kicker">{t(prefix + '.label')}</p>
          <h1>{t(prefix + '.title')}</h1>
          <p>{t(prefix + '.intro')}</p>
          <div className="guide-actions">
            <Link className="sport-button" to={destination}>
              {destination === '/dashboard' ? t('landing.dashboardAction') : t(prefix + '.action')}<ArrowIcon />
            </Link>
            {!coach && !isAuthenticated && <Link className="text-action" to="/register/invitation">{t('landing.invitation')}<ArrowIcon diagonal /></Link>}
          </div>
        </div>
        <LandingImage src={coach ? '/landing-hero.webp' : '/images/findingCoach.webp'} fetchPriority="high"
          sizes="(max-width: 860px) 94vw, min(50vw, 660px)" />
      </section>
      <div className="guide-layout">
        <ol className="guide-steps">
          {[1, 2, 3, 4].map(id => (
            <li key={id}>
              <span aria-hidden="true">{id.toLocaleString(i18n.language, { minimumIntegerDigits: 2 })}</span>
              <div>
                <h2>{t(prefix + '.step' + id + '.title')}</h2>
                <p>{t(prefix + '.step' + id + '.description')}</p>
              </div>
            </li>
          ))}
        </ol>
        <GuideChecklist prefix={prefix} />
      </div>
      <div className="guide-bottom">
        <Link className="text-action" to="/">{t('landing.nav.home')}<ArrowIcon /></Link>
        <Link className="sport-button secondary" to={coach ? '/for-athletes' : '/for-coaches'}>
          {t(coach ? 'landing.guide.athlete.label' : 'landing.guide.coach.label')}<ArrowIcon diagonal />
        </Link>
      </div>
    </main>
  )
}
