import { isPersianLanguage } from '../utils/language'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Seo from './Seo'
import {
  getRoutePolicy,
  HOME_HERO_PRELOAD,
  metaDescription,
  ROBOTS_INDEX,
  ROBOTS_NOINDEX,
  ROBOTS_NOINDEX_FOLLOW,
} from './site'
import { organizationJsonLd, webPageJsonLd, websiteJsonLd } from './structured-data'

const AUTH_TITLES: Record<string, { fa: string; en: string }> = {
  '/login': { fa: 'ورود به حساب | ویگو', en: 'Log in | Vigo' },
  '/register': { fa: 'ثبت‌نام در ویگو | ایجاد حساب ورزشکار یا مربی', en: 'Sign up | Vigo' },
  '/forgot-password': { fa: 'بازیابی رمز عبور | ویگو', en: 'Reset password | Vigo' },
  '/register/invitation': { fa: 'پذیرش دعوت‌نامه ورزشکار | ویگو', en: 'Accept athlete invitation | Vigo' },
  '/accept-invitation': { fa: 'پذیرش دعوت‌نامه ورزشکار | ویگو', en: 'Accept athlete invitation | Vigo' },
  '/account-suspended': { fa: 'حساب تعلیق‌شده | ویگو', en: 'Account suspended | Vigo' },
}

export default function RouteSeoDefaults() {
  const { pathname } = useLocation()
  const { i18n, t } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const policy = getRoutePolicy(pathname)

  // Public coach pages and the athlete coach workspace render their own dynamic
  // <Seo> inside PublicCoachingExperience, including JSON-LD and loading/404 states.
  // Skipping here prevents two effects from racing over the same head tags.
  if (
    policy.kind === 'directory'
    || policy.kind === 'coach'
    || policy.kind === 'plan'
    || pathname.startsWith('/athlete/coaches')
    || pathname.startsWith('/_preview/athlete/coaches')
  ) {
    return null
  }

  if (policy.kind === 'home') {
    return (
      <Seo
        title={fa ? 'ویگو | پلتفرم مربیگری، پلن تمرینی و مدیریت ورزشکاران' : 'Vigo | Coaching plans and athlete management'}
        description={fa
          ? 'ویگو فضای مشترک مربی و ورزشکار است؛ پروفایل مربیان را ببینید، پلن مناسب را انتخاب کنید و برنامه تمرینی خود را مستقیم از مربی دریافت کنید.'
          : 'Vigo is a shared space for athletes and coaches: explore coach profiles, compare training plans and receive your program from your coach.'}
        path="/"
        robots={ROBOTS_INDEX}
        preloadImage={HOME_HERO_PRELOAD}
        jsonLd={[organizationJsonLd(), websiteJsonLd()]}
      />
    )
  }

  if (policy.kind === 'guide' && policy.canonicalPath) {
    const prefix = policy.canonicalPath === '/for-coaches' ? 'landing.guide.coach' : 'landing.guide.athlete'
    const title = t(`${prefix}.meta`)
    const description = t(`${prefix}.intro`)
    return <Seo title={title} description={description} path={policy.canonicalPath} robots={ROBOTS_INDEX}
      jsonLd={webPageJsonLd(title, description, policy.canonicalPath, fa)} />
  }

  if (policy.kind === 'coach-apply') {
    const description = fa
      ? 'پروفایل مربیگری خود را در ویگو بسازید، پلن‌های اختصاصی‌تان را تعریف کنید و شاگردان و برنامه‌هایتان را در یک پنل منظم مدیریت کنید.'
      : 'Create your coach profile on Vigo, publish your own training plans and manage athletes and program delivery in one workspace.'
    const title = fa ? 'ثبت‌نام و همکاری به‌عنوان مربی | ویگو' : 'Become a coach on Vigo'
    return (
      <Seo
        title={title}
        description={description}
        path="/coaches/apply"
        robots={ROBOTS_INDEX}
        jsonLd={webPageJsonLd(title, description, '/coaches/apply', fa)}
      />
    )
  }

  if (policy.kind === 'auth') {
    const copy = AUTH_TITLES[policy.canonicalPath ?? '/login'] ?? { fa: 'ورود و ثبت‌نام | ویگو', en: 'Account access | Vigo' }
    return (
      <Seo
        title={fa ? copy.fa : copy.en}
        description={metaDescription(fa ? 'مدیریت حساب کاربری و دسترسی به فضای شخصی ویگو.' : 'Manage your Vigo account and workspace access.')}
        path={policy.canonicalPath ?? pathname}
        canonical={null}
        robots={ROBOTS_NOINDEX_FOLLOW}
      />
    )
  }

  if (policy.kind === 'private') {
    return (
      <Seo
        title={fa ? 'پنل کاربری | ویگو' : 'Dashboard | Vigo'}
        description={fa ? 'فضای شخصی کاربران ویگو.' : 'Private Vigo user workspace.'}
        path={policy.canonicalPath ?? pathname}
        canonical={null}
        robots={ROBOTS_NOINDEX}
      />
    )
  }

  return (
    <Seo
      title={fa ? 'صفحه پیدا نشد (۴۰۴) | ویگو' : 'Page not found (404) | Vigo'}
      description={fa
        ? 'نشانی موردنظر در ویگو پیدا نشد. از صفحه اصلی یا فهرست مربیان ادامه دهید.'
        : 'The page you requested could not be found on Vigo. Continue from the homepage or coach directory.'}
      path={pathname}
      canonical={null}
      robots={ROBOTS_NOINDEX}
    />
  )
}
