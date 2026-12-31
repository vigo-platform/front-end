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
import { moveSlide } from './slideCountdown'
import { useHeroFrameShape } from './useHeroFrameShape'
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
  const [{ index, previous, backwards }, setSlide] = useState({ index: 0, previous: -1, backwards: false })
  const goTo = useCallback((pick: (current: number) => number, back?: boolean) => setSlide(state => {
    const next = pick(state.index)
    return next === state.index ? state : { index: next, previous: state.index, backwards: back ?? next < state.index }
  }), [])
  const advance = useCallback(() => goTo(current => moveSlide(current, slides.length), false), [goTo])
  const dockRef = useRef<HTMLDivElement>(null)
  useHeroFrameShape(dockRef, index, i18n.resolvedLanguage)
  const { carouselRef, progressRef, setActionFocused, setInteracting, rotating } = useSlideRotation(index, advance)
  const touches = useRef(new Map<number, { x: number; y: number }>())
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
      <section ref={carouselRef} className="sport-hero public-width" data-rotating={rotating} data-direction={backwards ? 'back' : 'next'} data-changed={previous >= 0} aria-roledescription={t('landing.carousel.role')} aria-label={t('landing.carousel.label')}
        // Each finger is tracked on its own, so a new swipe can start before the last one ends.
        onTouchStart={event => {
          Array.from(event.changedTouches).forEach(point => touches.current.set(point.identifier, { x: point.clientX, y: point.clientY }))
          setInteracting(true)
        }}
        onTouchEnd={event => {
          Array.from(event.changedTouches).forEach(point => {
            const start = touches.current.get(point.identifier)
            touches.current.delete(point.identifier)
            if (!start) return
            const step = swipeStep(point.clientX - start.x, point.clientY - start.y, i18n.dir() === 'rtl')
            if (step) goTo(current => moveSlide(current, slides.length, step), step < 0)
          })
          setInteracting(touches.current.size > 0)
        }}
        onTouchCancel={event => {
          Array.from(event.changedTouches).forEach(point => touches.current.delete(point.identifier))
          setInteracting(touches.current.size > 0)
        }}
        onFocusCapture={event => setActionFocused(event.target.matches(':focus-visible'))}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) setActionFocused(false)
        }}
      >
        <svg className="hero-shadow-shape" width="100%" height="100%" aria-hidden="true"><path /></svg>
        <div className="hero-frame" aria-hidden="true">
          <div className="hero-background">
            <div className="hero-photos">
              {slides.map((slide, i) => (
                <LandingImage
                  key={slide.id}
                  className="hero-art"
                  data-active={i === index ? 'true' : i === previous ? 'previous' : 'false'}
                  src={slide.image}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'low'}
                  decoding={i === 0 ? 'sync' : 'async'}
                />
              ))}
              {previous >= 0 && <span key={`reveal-${current.id}`} className="hero-reveal-front" />}
            </div>
            <div className="hero-soften" />
            <HeroContours key={current.id} className="hero-track-art" />
          </div>
        </div>
        {/* Paint the outline outside the photo clip so the complete stroke
            stays visible, including the inward curve of the dock recess. */}
        <svg className="hero-frame-line" width="100%" height="100%" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="vigo-outline" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" className="hero-stroke-sheen" />
              <stop offset="31%" className="hero-stroke-base" />
              <stop offset="63%" className="hero-stroke-low" />
              <stop offset="100%" className="hero-stroke-sheen" />
            </linearGradient>
            <linearGradient id="vigo-crest" gradientUnits="userSpaceOnUse" y1="0" y2="0">
              <stop offset="0" stopOpacity="0" /><stop offset=".5" /><stop offset="1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="hero-frame-outline" />
          <path className="hero-frame-crest" />
        </svg>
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
              <Link className="sport-button" to={primaryPath}><i className="hero-cta-light" aria-hidden="true" /><span key={current.id}>{primaryLabel}</span><ArrowIcon /></Link>
              <Link className="sport-button secondary" to={current.secondary}><i className="hero-cta-light" aria-hidden="true" /><span key={current.id}>{t(`landing.slides.${current.id}.secondaryAction`)}</span><ArrowIcon diagonal /></Link>
            </div>
          </div>

          <div className="hero-controls">
            <div ref={dockRef} className="hero-dock" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true) }}
              onPointerLeave={event => { if (event.pointerType === 'mouse') setInteracting(false) }}>
              <div className="hero-pager" role="group" aria-label={t('landing.carousel.select')}
                onKeyDown={event => {
                  const arrow = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
                  if (!arrow) return
                  event.preventDefault()
                  const step = i18n.dir() === 'rtl' ? -arrow : arrow
                  const next = moveSlide(index, slides.length, step)
                  goTo(() => next, step < 0)
                  event.currentTarget.querySelectorAll('button')[next]?.focus()
                }}>
                <div ref={progressRef} className="hero-pager-track" data-active-index={index} data-move={index >= previous ? 'forward' : 'back'}>
                  <span className="hero-pager-indicator" aria-hidden="true">
                    <span className="hero-progress-track">
                      <span className="hero-progress-fill" />
                    </span>
                    <span className="hero-pager-ink">
                      {slides.map(item => <span key={item.id}>{t(`landing.slides.${item.id}.tab`)}</span>)}
                    </span>
                  </span>
                  {slides.map((item, i) => (
                    <button
                      type="button"
                      key={item.id}
                      aria-label={t(`landing.slides.${item.id}.label`)}
                      aria-pressed={i === index}
                      onClick={() => goTo(() => i)}
                    >
                      <span className="hero-tab-label">{t(`landing.slides.${item.id}.tab`)}</span>
                      <span className="hero-mobile-mark" aria-hidden="true"><span className="hero-progress-fill" /></span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="hero-arrows" onPointerEnter={event => { if (event.pointerType === 'mouse') setInteracting(true) }}
              onPointerLeave={event => { if (event.pointerType === 'mouse') setInteracting(false) }}>
              <button type="button" className="hero-arrow" aria-label={t('landing.carousel.previous')} onClick={() => goTo(current => moveSlide(current, slides.length, -1), true)}><ArrowIcon /></button>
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
