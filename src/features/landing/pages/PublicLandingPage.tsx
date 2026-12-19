import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../auth/context/auth-context'
import ArrowIcon from '../components/ArrowIcon'
import BrandMark from '../components/BrandMark'
import PublicNavbar from '../components/PublicNavbar'
import { useSlideRotation } from './useSlideRotation'
import { moveSlide } from './slideCountdown'
import './landing.css'

const slides = [
  {
    image: 'strength',
    en: ['Online fitness coaching', 'Train smarter.', 'Get stronger.', 'Find a coach, get a plan built around your goals, and track every workout with Vigo.'],
    fa: ['پلتفرم آنلاین مربیگری ویگو', 'هوشمند تمرین کن،', 'قوی‌تر شو.', 'مربی مناسب خودت رو پیدا کن، برنامه اختصاصی بگیر و پیشرفتت رو تمرین به تمرین با ویگو دنبال کن.'],
  },
  {
    image: 'coaching',
    en: ['Personal coaching', 'Your goals.', 'Your coach.', 'Compare specialties, experience and plans to find a coach who fits the way you train.'],
    fa: ['انتخاب مربی', 'هدف تو،', 'مربی تو.', 'تخصص، تجربه و برنامه‌های مربی‌ها رو مقایسه کن و کسی رو انتخاب کن که با هدفت هماهنگه.'],
  },
  {
    image: 'coach-planning',
    en: ['For coaches', 'Build plans.', 'Lead athletes.', 'Design workouts, review completed sets and help each athlete take the next step.'],
    fa: ['ویژه مربیان', 'مربیگری کن،', 'تیمت رو بساز.', 'برای هر شاگرد تمرین طراحی کن، نتیجه هر جلسه رو ببین و برای قدم بعدی بهش بازخورد بده.'],
  },
]

const highlights = [
  { icon: 'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 4 5v1', en: ['Expert coaches', 'Find your match'], fa: ['مربیان متخصص', 'انتخاب بر اساس هدف'] },
  { icon: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6', en: ['Personal plans', 'Built around you'], fa: ['برنامه اختصاصی', 'متناسب با سطح تمرین'] },
  { icon: 'M3 17v4M9 13v8M15 14v7M21 9v12M3 11l6-6 6 3 6-6m-5 0h5v5', en: ['Progress tracking', 'Log every session'], fa: ['پیگیری پیشرفت', 'ثبت نتایج هر جلسه'] },
  { icon: 'M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L3 21l1.5-5A9 9 0 1 1 21 11ZM7 11h2l2-4 2 8 2-4h2', en: ['Coach feedback', 'Review your results'], fa: ['بازخورد مربی', 'بررسی عملکرد تمرینی'] },
]

const steps = [
  { image: 'coaching', en: ['Choose your coach', 'Explore profiles and compare coaching plans by specialty, price and duration.'], fa: ['مربی‌ات رو انتخاب کن', 'پروفایل‌ها رو ببین و برنامه‌ها رو بر اساس تخصص، هزینه و مدت مقایسه کن.'] },
  { image: 'feature-workout-builder', en: ['Follow your plan', 'See the exercises, sets and reps your coach has lined up for each session.'], fa: ['با برنامه تمرین کن', 'برای هر جلسه، حرکت‌ها، ست‌ها و تعداد تکرارهایی که مربی برات در نظر گرفته رو ببین.'] },
  { image: 'feature-training-feedback', en: ['Review every session', 'Record what you completed so your coach can review your progress.'], fa: ['نتیجه رو ثبت کن', 'وزنه‌ها و تکرارهای هر جلسه رو ثبت کن تا مربی‌ات بتونه روند پیشرفتت رو بررسی کنه.'] },
]

function PublicLandingPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage === 'fa' ? 'fa' : 'en'
  const fa = lang === 'fa'
  const { hash } = useLocation()
  const { isAuthenticated, user } = useAuth()
  const dashboardAction = ['/dashboard', fa ? 'ورود به داشبورد' : 'My dashboard']
  const [index, setIndex] = useState(0)
  const advance = useCallback(() => setIndex(current => moveSlide(current, slides.length)), [])
  const { carouselRef, progressRef, setActionFocused, rotating } = useSlideRotation(index, advance)
  const actions = isAuthenticated ? [
    dashboardAction,
    ['/coaches', fa ? 'مشاهده مربیان' : 'Explore coaches'],
    dashboardAction,
  ] : [
    ['/register', fa ? 'شروع تمرین' : 'Get started'],
    ['/coaches', fa ? 'پیدا کردن مربی' : 'Find a coach'],
    ['/coaches/apply', fa ? 'ثبت‌نام مربی' : 'Join as coach'],
  ]
  const [path, action] = actions[index]
  const [otherPath, otherAction] = actions[path === '/coaches' ? 0 : 1]
  const slideLabels = fa ? [isAuthenticated ? 'تمرین' : 'شروع تمرین', 'انتخاب مربی', isAuthenticated ? 'مربیگری' : 'همکاری با ویگو'] : ['Training', 'Find a coach', 'For coaches']

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash])

  return (
    <div className="coach-public-design vigo-home">
      <PublicNavbar />
      <main>
        <section
          ref={carouselRef}
          className="sport-hero public-width"
          aria-roledescription={fa ? 'اسلایدر' : 'carousel'}
          aria-label={fa ? 'معرفی ویگو' : 'Explore Vigo'}
        >
          <div className="hero-background" aria-hidden="true">
            {slides.map((slide, i) => <img
              key={slide.image}
              className="hero-art"
              data-active={i === index}
              src={`/images/landing/${slide.image}.webp`}
              fetchPriority={i === 0 ? 'high' : 'low'}
              alt=""
            />)}
          </div>
          <div className="hero-inner">
            <div className="hero-copy">
              <div aria-live={rotating ? 'off' : 'polite'} aria-atomic="true" className="hero-message">
                {slides.map((slide, i) => {
                  const [label, title, emphasis, description] = slide[lang]
                  const Heading = i === index ? 'h1' : 'div'
                  return (
                    <div className="hero-panel" data-active={i === index} aria-hidden={i !== index} key={slide.image}>
                      <p className="sport-kicker">{label}</p>
                      <Heading className="hero-heading">{title} <span>{emphasis}</span></Heading>
                      <p className="hero-description">{description}</p>
                    </div>
                  )
                })}
              </div>
              <div
                className="hero-actions"
                onFocusCapture={event => setActionFocused(event.target.matches(':focus-visible'))}
                onBlurCapture={event => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setActionFocused(false)
                }}
              >
                <Link className="sport-button" to={path}>{action}<ArrowIcon /></Link>
                <Link className="sport-button secondary" to={otherPath}>{otherAction}<ArrowIcon diagonal /></Link>
              </div>
            </div>

            <div className="hero-controls">
              <div className="hero-pager" role="group" aria-label={fa ? 'انتخاب اسلاید' : 'Select slide'}>
                {slides.map((item, i) => (
                  <button type="button" key={item.image} aria-label={item[lang][0]} aria-pressed={i === index} onClick={() => setIndex(i)}>
                    <span className="hero-tab-label">{slideLabels[i]}</span>
                    <span className="hero-progress-track" aria-hidden="true">
                      {i === index && <span ref={progressRef} className="hero-progress-fill" />}
                    </span>
                  </button>
                ))}
              </div>
              <div className="hero-arrows">
                <button type="button" className="hero-arrow" aria-label={fa ? 'اسلاید قبلی' : 'Previous slide'} onClick={() => setIndex(current => moveSlide(current, slides.length, -1))}><ArrowIcon /></button>
                <button type="button" className="hero-arrow" aria-label={fa ? 'اسلاید بعدی' : 'Next slide'} onClick={advance}><ArrowIcon /></button>
              </div>
            </div>
          </div>
        </section>

        <section id="product" className="home-highlights">
          <div className="public-width">
            {highlights.map(item => <div key={item.icon}>
              <span className="home-highlight-icon"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.icon} /></svg></span>
              <div><h2>{item[lang][0]}</h2><p>{item[lang][1]}</p></div>
            </div>)}
          </div>
        </section>

        <section id="how-it-works" className="public-width home-steps">
          <p className="sport-kicker">{t('ui.How it works')}</p>
          <div id="athletes" className="steps-title">
            <h2>{fa ? 'از انتخاب مربی تا اولین تمرین' : 'From coach to first rep'}</h2>
            <Link to="/coaches">{t('ui.Find a coach')} <ArrowIcon /></Link>
          </div>
          <div className="steps-grid">
            {steps.map(step => <article key={step.image}>
              <div><img src={`/images/landing/${step.image}.webp`} loading="lazy" alt="" /></div>
              <h3>{step[lang][0]}</h3>
              <p>{step[lang][1]}</p>
            </article>)}
          </div>
        </section>

        <section id="coaches" className="public-width coach-invite">
          <div>
            <p className="sport-kicker">{t('ui.For coaches')}</p>
            <h2>{isAuthenticated ? (fa ? `${user?.display_name?.split(' ')[0] || 'ورزشکار'}، مسیرت رو ادامه بده.` : 'Keep moving forward.') : fa ? 'مربی هستی؟ به ویگو بپیوند.' : 'Bring your coaching to Vigo.'}</h2>
            <p>{isAuthenticated ? (fa ? 'برنامه‌ها و فعالیت‌هایت در داشبورد ویگو در دسترس هستند.' : 'Your plans and activities are waiting in your dashboard.') : slides[2][lang][3]}</p>
            <Link to={isAuthenticated ? '/dashboard' : '/coaches/apply'} className="sport-button">{isAuthenticated ? dashboardAction[1] : t('ui.Apply to become a coach')} <ArrowIcon diagonal /></Link>
          </div>
        </section>
      </main>
      <footer className="public-width home-footer">
        <BrandMark />
        <nav aria-label={t('ui.Footer navigation')}>
          <Link to="/coaches">{t('ui.Coaches')}</Link>
          <a href="#how-it-works">{t('ui.How it works')}</a>
          {isAuthenticated ? <Link to="/dashboard">{dashboardAction[1]}</Link> : <>
            <Link to="/login">{t('ui.Log in')}</Link>
            <Link to="/register">{t('ui.Get started')}</Link>
          </>}
        </nav>
        <span dir="ltr">© {new Date().getFullYear()} Vigo</span>
      </footer>
    </div>
  )
}

export default PublicLandingPage
