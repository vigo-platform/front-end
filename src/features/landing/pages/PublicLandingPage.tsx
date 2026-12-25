import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from '../components/ArrowIcon'
import { AnimatedHeroCopy, MotionWords } from '../components/AnimatedHeroCopy'
import { FeatureArtwork, PhotoTrace, SectionTrace } from '../components/VigoGeometry'
import { HeroContours, VigoTrack } from '../../../shared/components/ui/VigoTrace'
import BrandMark from '../components/BrandMark'
import PublicNavbar from '../components/PublicNavbar'
import { athleteSteps, coachFeatures, slides } from '../data/landingContent'
import { getHeroImageSources, TRAINING_FEEDBACK_SOURCES } from '../data/heroImages'
import { useSlideRotation } from './useSlideRotation'
import { moveSlide } from './slideCountdown'
import './landing.css'

function FeatureIcon({ path }: { path: string }) {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}

function PublicLandingPage() {
  const { t, i18n } = useTranslation()
  const { hash } = useLocation()
  const { isAuthenticated, user } = useAuth()
  const dashboardLabel = t('landing.dashboardAction')
  const coachPath = isAuthenticated ? '/dashboard' : '/coaches/apply'
  const coachAction = isAuthenticated ? dashboardLabel : t('landing.coachIntro.action')
  const [index, setIndex] = useState(0)
  const advance = useCallback(() => setIndex(current => moveSlide(current, slides.length)), [])
  const { carouselRef, progressRef, setActionFocused, rotating } = useSlideRotation(index, advance)
  const mainRef = useRef<HTMLElement>(null)
  const current = slides[index]
  const primaryPath = isAuthenticated && current.primary !== '/coaches' ? '/dashboard' : current.primary
  const primaryLabel = primaryPath === '/dashboard' ? dashboardLabel : t(`landing.slides.${current.id}.action`)

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [hash])

  // Content stays available without JS or when reduced motion is enabled.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.1 })
    mainRef.current?.querySelectorAll('[data-reveal]').forEach(element => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="coach-public-design vigo-home">
      <PublicNavbar />
      <main ref={mainRef}>
        <section ref={carouselRef} className="sport-hero public-width" aria-roledescription={t('landing.carousel.role')} aria-label={t('landing.carousel.label')}
          onFocusCapture={event => setActionFocused(event.target.matches(':focus-visible'))}
          onBlurCapture={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setActionFocused(false)
          }}
        >
          <div className="hero-background" aria-hidden="true">
            <div className="hero-photos">
              {slides.map((slide, i) => {
                const sources = getHeroImageSources(slide.image)
                return <img
                  key={slide.id}
                  className="hero-art"
                  data-active={i === index}
                  src={slide.image}
                  srcSet={sources.srcSet || undefined}
                  sizes={sources.sizes}
                  width={sources.width}
                  height={sources.height}
                  style={{ objectPosition: slide.position }}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  decoding={i === 0 ? 'sync' : 'async'}
                  alt=""
                />
              })}
            </div>
            <HeroContours className="hero-track-art" />
          </div>
          <div className="hero-inner">
            <div className="hero-copy">
              <div aria-live={rotating ? 'off' : 'polite'} aria-atomic="true" className="hero-message">
                {slides.map((slide, i) => {
                  const copyKey = `landing.slides.${slide.id}`
                  return (
                    <div className="hero-panel" data-active={i === index} aria-hidden={i !== index} key={`${slide.id}-${i18n.resolvedLanguage}`}>
                      <p className="sport-kicker hero-kicker">{t(`${copyKey}.label`)}</p>
                      <AnimatedHeroCopy
                        title={t(`${copyKey}.title`)}
                        emphasis={t(`${copyKey}.emphasis`)}
                        accent={t(`${copyKey}.accent`)}
                        shape={slide.shape}
                        description={t(`${copyKey}.description`)}
                        active={i === index}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="hero-actions">
                <Link className="sport-button" to={primaryPath}>{primaryLabel}<ArrowIcon /></Link>
                <Link className="sport-button secondary" to={current.secondary}>{t(`landing.slides.${current.id}.secondaryAction`)}<ArrowIcon diagonal /></Link>
              </div>
            </div>

            <div className="hero-controls">
              <div className="hero-pager" role="group" aria-label={t('landing.carousel.select')}>
                {slides.map((item, i) => (
                  <button type="button" key={item.id} aria-label={t(`landing.slides.${item.id}.label`)} aria-pressed={i === index} onClick={() => setIndex(i)}>
                    <span className="hero-tab-label">{t(`landing.slides.${item.id}.tab`)}</span>
                    <span className="hero-progress-track" aria-hidden="true">
                      {i === index && <span ref={progressRef} className="hero-progress-fill" />}
                    </span>
                  </button>
                ))}
              </div>
              <div className="hero-arrows">
                <button type="button" className="hero-arrow" aria-label={t('landing.carousel.previous')} onClick={() => setIndex(current => moveSlide(current, slides.length, -1))}><ArrowIcon /></button>
                <button type="button" className="hero-arrow" aria-label={t('landing.carousel.next')} onClick={advance}><ArrowIcon /></button>
              </div>
            </div>
          </div>
        </section>

        <section id="coaches" className="public-width coach-features" aria-labelledby="coach-tools-title">
          <div id="product" className="section-intro" data-reveal>
            <div>
              <p className="sport-kicker">{t('landing.coachIntro.label')}</p>
              <h2 id="coach-tools-title"><span className="sr-only">{t('landing.coachIntro.title')}</span><MotionWords text={t('landing.coachIntro.title')} className="section-title-words" delay={55} step={31} /></h2>
              <p>{t('landing.coachIntro.description')}</p>
            </div>
            <Link to={coachPath} className="sport-button">{coachAction}<ArrowIcon /></Link>
            <SectionTrace className="section-intro-trace" />
          </div>
          <div className="coach-feature-grid">
            {coachFeatures.map(feature => <article key={feature.id} className="coach-feature-card" data-reveal>
              <div className="feature-card-top">
                <span className="feature-icon"><FeatureIcon path={feature.icon} /></span>
                <FeatureArtwork feature={feature.id} />
              </div>
              <h3>{t(`landing.coachFeatures.${feature.id}.title`)}</h3>
              <p>{t(`landing.coachFeatures.${feature.id}.description`)}</p>
            </article>)}
          </div>
        </section>

        <section id="how-it-works" className="public-width home-steps" aria-labelledby="athlete-title">
          <div className="athlete-visual" aria-hidden="true" data-reveal><img src="/images/landing/feature-training-feedback.webp" srcSet={TRAINING_FEEDBACK_SOURCES.srcSet} sizes={TRAINING_FEEDBACK_SOURCES.sizes} width={TRAINING_FEEDBACK_SOURCES.width} height={TRAINING_FEEDBACK_SOURCES.height} loading="lazy" decoding="async" alt="" /><PhotoTrace className="athlete-photo-trace" /></div>
          <div id="athletes" className="athlete-steps-copy" data-reveal>
            <p className="sport-kicker">{t('landing.slides.training.label')}</p>
            <h2 id="athlete-title">{t('landing.athleteTitle')}</h2>
            <div className="steps-grid">
              {athleteSteps.map(step => <article key={step.id}>
                <span className="feature-icon"><FeatureIcon path={step.icon} /></span>
                <div><h3>{t(`landing.athleteSteps.${step.id}.title`)}</h3><p>{t(`landing.athleteSteps.${step.id}.description`)}</p></div>
              </article>)}
            </div>
            <Link to="/coaches" className="sport-button secondary">{t('landing.findCoach')} <ArrowIcon /></Link>
          </div>
        </section>

        <section className="public-width coach-invite" data-reveal>
          <VigoTrack className="invite-track-art" />
          <div>
            <h2>{isAuthenticated ? t('landing.invite.signedInTitle', { name: user?.display_name?.split(' ')[0] || t('landing.invite.fallbackName') }) : t('landing.invite.guestTitle')}</h2>
            <p>{isAuthenticated ? t('landing.invite.signedInDescription') : t('landing.invite.guestDescription')}</p>
          </div>
          <Link to={coachPath} className="sport-button">{coachAction}<ArrowIcon diagonal /></Link>
        </section>
      </main>
      <footer className="public-width home-footer">
        <div className="footer-brand"><BrandMark /><SectionTrace className="footer-trace" /></div>
        <nav aria-label={t('ui.Footer navigation')}>
          <Link to="/coaches">{t('ui.Coaches')}</Link>
          <Link to="/#coaches">{t('landing.nav.coachTools')}</Link>
          <Link to="/#how-it-works">{t('landing.howItWorks')}</Link>
          {isAuthenticated ? <Link to="/dashboard">{dashboardLabel}</Link> : <>
            <Link to="/login">{t('common.signIn')}</Link>
            <Link to="/register">{t('ui.Get started')}</Link>
          </>}
        </nav>
        <span dir="ltr">© {new Date().getFullYear()} Vigo</span>
      </footer>
    </div>
  )
}

export default PublicLandingPage
