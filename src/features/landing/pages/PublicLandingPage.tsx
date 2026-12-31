import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useOutlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from '../components/ArrowIcon'
import { AnimatedHeroCopy, MotionWords } from '../components/AnimatedHeroCopy'
import { FeatureArtwork, PhotoTrace, SectionTrace } from '../components/VigoGeometry'
import { HeroContours, VigoTrack } from '../../../shared/components/ui/VigoTrace'
import ProgramPreview from '../components/ProgramPreview'
import Questions from '../components/Questions'
import PublicFooter from '../components/PublicFooter'
import { swipeStep } from '../data/publicNavigation'
import PublicNavbar from '../components/PublicNavbar'
import { athleteSteps, coachFeatures, slides } from '../data/landingContent'
import LandingImage from '../components/LandingImage'
import { useSlideRotation } from './useSlideRotation'
import { useHeroPagerMotion } from './useHeroPagerMotion'
import { moveSlide } from './slideCountdown'
import './landing.css'

function FeatureIcon({ path }: { path: string }) {
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}

// Keep the public navigation mounted while the route content changes.
function PublicLandingPage() {
  const outlet = useOutlet()
  return (
    <div className="coach-public-design public-site">
      <PublicNavbar />
      {outlet ?? <Home />}
      <PublicFooter />
    </div>
  )
}

function Home() {
  const { t, i18n } = useTranslation()
  const { isAuthenticated, user } = useAuth()
  const dashboardLabel = t('landing.dashboardAction')
  const coachPath = isAuthenticated ? '/dashboard' : '/coaches/apply'
  const coachAction = isAuthenticated ? dashboardLabel : t('landing.coachIntro.action')
  const [index, setIndex] = useState(0)
  const advance = useCallback(() => setIndex(current => moveSlide(current, slides.length)), [])
  const { carouselRef, progressRef, setActionFocused, setInteracting, rotating } = useSlideRotation(index, advance)
  const pagerIndicatorRef = useHeroPagerMotion(index, i18n.resolvedLanguage)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const current = slides[index]
  const primaryPath = isAuthenticated && current.primary !== '/coaches' ? '/dashboard' : current.primary
  const primaryLabel = primaryPath === '/dashboard' ? dashboardLabel : t(`landing.slides.${current.id}.action`)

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
    <main ref={mainRef} className="vigo-home">
      <section ref={carouselRef} className="sport-hero public-width" data-rotating={rotating} aria-roledescription={t('landing.carousel.role')} aria-label={t('landing.carousel.label')}
        onTouchStart={event => {
          const point = event.touches[0]
          touch.current = event.touches.length === 1 && !(event.target as Element).closest('a,button')
            ? { x: point.clientX, y: point.clientY } : null
          setInteracting(true)
        }}
        onTouchEnd={event => {
          const start = touch.current
          touch.current = null
          setInteracting(false)
          if (!start) return
          const point = event.changedTouches[0]
          const step = swipeStep(point.clientX - start.x, point.clientY - start.y, i18n.dir() === 'rtl')
          if (step) setIndex(current => moveSlide(current, slides.length, step))
        }}
        onTouchCancel={() => { touch.current = null; setInteracting(false) }}
        onFocusCapture={event => setActionFocused(event.target.matches(':focus-visible'))}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setActionFocused(false)
        }}
      >
        <div className="hero-frame" aria-hidden="true">
          <div className="hero-background">
            <div className="hero-photos">
              {slides.map((slide, i) => (
                <LandingImage
                  key={slide.id}
                  className="hero-art"
                  data-active={i === index}
                  src={slide.image}
                  style={{ objectPosition: slide.position }}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  decoding={i === 0 ? 'sync' : 'async'}
                />
              ))}
            </div>
            <div className="hero-soften hero-soften--near" />
            <div className="hero-soften hero-soften--far" />
            <HeroContours key={current.id} className="hero-track-art" />
          </div>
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
            <div className="hero-actions" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true) }}
              onPointerLeave={event => { if (event.pointerType === 'mouse') setInteracting(false) }}>
              <Link className="sport-button" to={primaryPath}><span key={current.id}>{primaryLabel}</span><ArrowIcon /></Link>
              <Link className="sport-button secondary" to={current.secondary}><span key={current.id}>{t(`landing.slides.${current.id}.secondaryAction`)}</span><ArrowIcon diagonal /></Link>
            </div>
          </div>

          <div className="hero-controls">
            <div className="hero-dock" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true) }}
              onPointerLeave={event => { if (event.pointerType === 'mouse') setInteracting(false) }}>
              <div className="hero-pager" role="group" aria-label={t('landing.carousel.select')}>
                <div className="hero-pager-track" data-active-index={index}>
                  <span ref={pagerIndicatorRef} className="hero-pager-indicator" aria-hidden="true">
                    <span className="hero-progress-track">
                      <span ref={progressRef} className="hero-progress-fill" />
                    </span>
                  </span>
                  {slides.map((item, i) => (
                    <button
                      type="button"
                      key={item.id}
                      aria-label={t(`landing.slides.${item.id}.label`)}
                      aria-pressed={i === index}
                      onClick={() => setIndex(i)}
                    >
                      <span className="hero-tab-label">{t(`landing.slides.${item.id}.tab`)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="hero-arrows" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true) }}
              onPointerLeave={event => { if (event.pointerType === 'mouse') setInteracting(false) }}>
              <button type="button" className="hero-arrow" aria-label={t('landing.carousel.previous')} onClick={() => setIndex(current => moveSlide(current, slides.length, -1))}><ArrowIcon /></button>
              <button type="button" className="hero-arrow" aria-label={t('landing.carousel.next')} onClick={advance}><ArrowIcon /></button>
            </div>
          </div>
        </div>
      </section>

      <ProgramPreview />

      <section id="coaches" data-home-section className="public-width coach-features" aria-labelledby="coach-tools-title">
        <div id="product" className="section-intro" data-reveal>
          <div>
            <p className="sport-kicker">{t('landing.coachIntro.label')}</p>
            <h2 id="coach-tools-title"><span className="sr-only">{t('landing.coachIntro.title')}</span><MotionWords text={t('landing.coachIntro.title')} className="section-title-words" delay={55} step={31} /></h2>
            <p>{t('landing.coachIntro.description')}</p>
          </div>
          <Link to="/for-coaches" className="sport-button secondary">{t('landing.guide.coach.label')}<ArrowIcon /></Link>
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

      <section id="how-it-works" data-home-section className="public-width home-steps" aria-labelledby="athlete-title">
        <div className="athlete-visual" aria-hidden="true" data-reveal>
          <LandingImage src="/images/landing/feature-workout-execution.webp" sizes="(max-width: 760px) 94vw, min(44vw, 600px)" loading="lazy" decoding="async" />
          <PhotoTrace className="athlete-photo-trace" />
        </div>
        <div id="athletes" className="athlete-steps-copy" data-reveal>
          <p className="sport-kicker">{t('landing.slides.training.label')}</p>
          <h2 id="athlete-title">{t('landing.athleteTitle')}</h2>
          <div className="steps-grid">
            {athleteSteps.map(step => <article key={step.id}>
              <span className="feature-icon"><FeatureIcon path={step.icon} /></span>
              <div><h3>{t(`landing.athleteSteps.${step.id}.title`)}</h3><p>{t(`landing.athleteSteps.${step.id}.description`)}</p></div>
            </article>)}
          </div>
          <div className="athlete-actions">
            <Link to="/coaches" className="sport-button">{t('landing.findCoach')} <ArrowIcon /></Link>
            <Link to="/for-athletes" className="text-action">{t('landing.guide.athlete.label')} <ArrowIcon diagonal /></Link>
          </div>
        </div>
      </section>

      <Questions />

      <section className="public-width coach-invite" data-reveal>
        <VigoTrack className="invite-track-art" />
        <div>
          <h2>{isAuthenticated ? t('landing.invite.signedInTitle', { name: user?.display_name?.split(' ')[0] || t('landing.invite.fallbackName') }) : t('landing.invite.guestTitle')}</h2>
          <p>{isAuthenticated ? t('landing.invite.signedInDescription') : t('landing.invite.guestDescription')}</p>
        </div>
        <Link to={coachPath} className="sport-button">{coachAction}<ArrowIcon diagonal /></Link>
      </section>
    </main>
  )
}

export default PublicLandingPage
