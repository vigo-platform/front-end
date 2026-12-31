import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import SelectionRail from '../../../shared/components/ui/SelectionRail'
import ArrowIcon from './ArrowIcon'

const services = [
  { id: 'training', icon: 'M6 4v16M3 8v8M18 4v16M21 8v8M6 12h12' },
  { id: 'nutrition', icon: 'M12 8c-5-4-10 0-9 5 1 4 3 8 6 8l3-1 3 1c3 0 5-4 6-8 1-5-4-9-9-5Zm0 0c0-4 2-6 6-6 0 3-2 5-6 6ZM9 3l3 5' },
  { id: 'supplements', icon: 'M4 13 13 4a5 5 0 0 1 7 7l-9 9a5 5 0 1 1-7-7Zm5-5 7 7' },
] as const

export default function ProgramPreview() {
  const { t, i18n } = useTranslation()
  const [service, setService] = useState<typeof services[number]['id']>('training')
  const prefix = 'landing.preview.' + service
  return (
    <section className="program-preview public-width" aria-labelledby="sample-title">
      <div className="preview-intro" data-reveal>
        <p className="sport-kicker">{t('landing.preview.label')}</p>
        <h2 id="sample-title">{t('landing.preview.title')}</h2>
        <p>{t('landing.preview.intro')}</p>
        <div className="guide-links">
          <Link to="/for-coaches">{t('landing.guide.coach.label')}<ArrowIcon diagonal /></Link>
          <Link to="/for-athletes">{t('landing.guide.athlete.label')}<ArrowIcon diagonal /></Link>
        </div>
      </div>
      <div className="preview-stage" data-reveal>
        <div className="preview-program">
          <div className="preview-switch" role="group" aria-label={t('landing.preview.label')}>
            {services.map(({ id, icon }) =>
              <button key={id} type="button" aria-pressed={service === id} onClick={() => setService(id)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true"><path d={icon} /></svg>
                {t('landing.preview.' + id + '.name')}
              </button>)}
            <SelectionRail value={service} />
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="preview-body" key={service}>
              <h3>{t(prefix + '.title')}<small>{t('landing.preview.sample')}</small></h3>
              <ol>
                {[1, 2, 3].map(n => <li key={n}>
                  <span aria-hidden="true">{n.toLocaleString(i18n.language, { minimumIntegerDigits: 2 })}</span>
                  <strong>{t(prefix + '.item' + n)}</strong><span>{t(prefix + '.detail' + n)}</span>
                </li>)}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
