import type { AccentShape } from './heroMotion'

// Edit the public site's Persian and English copy and photo paths here.
// Keep feature claims aligned with the actual coach workspace.
export const slides = [
  {
    id: 'coaching',
    shape: 'notch' as AccentShape,
    image: '/landing-hero.webp',
    position: '62% center',
    primary: '/coaches/apply',
    secondary: '/#coaches',
    en: { label: 'Vigo for coaches', title: 'Focus on coaching.', emphasis: 'Leave the rest to Vigo.', accent: 'to Vigo.', description: 'Manage your athletes, publish your own plans and deliver personalized programs — all from one workspace.', action: 'Become a coach', secondaryAction: 'Explore coach tools', tab: 'For coaches' },
    fa: { label: 'ویگو برای مربیان', title: 'روی مربیگری تمرکز کن.', emphasis: 'مدیریت با ویگو.', accent: 'با ویگو.', description: 'شاگردانت را مدیریت کن، پلن‌های خودت را بساز و برنامه‌های اختصاصی را از یک پنل منظم به آن‌ها تحویل بده.', action: 'ثبت‌نام مربی', secondaryAction: 'امکانات مربی', tab: 'مربیگری' },
  },
  {
    id: 'training',
    shape: 'shear' as AccentShape,
    image: '/tennis.webp',
    position: '60% center',
    primary: '/register',
    secondary: '/coaches',
    en: { label: 'Vigo for athletes', title: 'Train with purpose.', emphasis: 'Find your own pace.', accent: 'own pace.', description: 'Choose a plan that suits your goals, complete your assessment when available and receive your program directly from your coach.', action: 'Get started', secondaryAction: 'Find a coach', tab: 'Training' },
    fa: { label: 'ویگو برای ورزشکاران', title: 'هدفمند تمرین کن.', emphasis: 'با ریتم خودت.', accent: 'ریتم خودت.', description: 'برنامه‌ای متناسب با هدفت انتخاب کن، در صورت فعال بودن فرم ارزیابی را تکمیل کن و برنامه‌ات را مستقیماً از مربی دریافت کن.', action: 'شروع تمرین', secondaryAction: 'انتخاب مربی', tab: 'ورزشکاران' },
  },
  {
    id: 'discovery',
    shape: 'ticket' as AccentShape,
    image: '/images/landing/feature-workout-builder.webp',
    position: '45% center',
    primary: '/coaches',
    secondary: '/#how-it-works',
    en: { label: 'Find your coach', title: 'Your goals.', emphasis: 'Your coach.', accent: 'Your coach.', description: 'Get to know coaches, compare their expertise, services and prices, and choose the plan that fits you.', action: 'Explore coaches', secondaryAction: 'How it works', tab: 'Find a coach' },
    fa: { label: 'انتخاب مربی', title: 'هدف تو،', emphasis: 'مربی تو.', accent: 'مربی تو.', description: 'با مربیان و تخصص‌هایشان آشنا شو، خدمات و هزینه پلن‌ها را مقایسه کن و انتخاب آگاهانه‌تری داشته باش.', action: 'مشاهده مربیان', secondaryAction: 'نحوه کار', tab: 'انتخاب مربی' },
  },
]

export const coachFeatures = [
  {
    id: 'athletes',
    icon: 'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 4 5v1',
    en: { title: 'Athlete management', description: 'Add athletes manually or invite them with a coach code. Search your list, edit details and manage invitations in one place.' },
    fa: { title: 'مدیریت شاگردان', description: 'شاگرد جدید اضافه کن یا کد دعوت بفرست؛ اطلاعات، وضعیت دعوت‌نامه و لیست شاگردانت را یکجا مدیریت کن.' },
  },
  {
    id: 'plans',
    icon: 'M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8 14l3 3 5-6',
    en: { title: 'Your plans, your pricing', description: 'Create and edit coaching packages with your own price, duration, delivery time and included services. Publish or archive them whenever needed.' },
    fa: { title: 'ساخت و فروش پلن', description: 'پلن‌های اختصاصی با قیمت، مدت، زمان تحویل و خدمات دلخواه بساز؛ هر زمان خواستی آن‌ها را ویرایش یا بایگانی کن.' },
  },
  {
    id: 'assessment',
    icon: 'M4 5h16v16H4zM8 9h8M8 13h8M8 17h4M9 3v4m6-4v4',
    en: { title: 'Athlete assessment', description: 'Review the athlete’s submitted assessment for eligible subscriptions to understand their needs before preparing a personalized program.' },
    fa: { title: 'ارزیابی شاگرد', description: 'در اشتراک‌هایی که ارزیابی فعال است، اطلاعات ثبت‌شده شاگرد را پیش از طراحی برنامه بررسی کن و شناخت بهتری از نیازهایش داشته باش.' },
  },
  {
    id: 'delivery',
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M12 18v-7m-3 3 3-3 3 3',
    en: { title: 'Program delivery', description: 'Upload a program for an active subscription, manage its files and replace it with an updated version when needed.' },
    fa: { title: 'تحویل و به‌روزرسانی برنامه', description: 'فایل برنامه را برای اشتراک فعال ارسال کن و در صورت نیاز نسخه جدید آن را جایگزین کن؛ وضعیت تحویل هم در پنل مشخص است.' },
  },
  {
    id: 'subscriptions',
    icon: 'M3 7h18v14H3zM3 11h18M8 3v5m8-5v5M8 16h3m3 0h3',
    en: { title: 'Subscription overview', description: 'See active subscriptions, start and end dates, purchased plans and programs waiting for delivery.' },
    fa: { title: 'مدیریت اشتراک‌ها', description: 'اشتراک‌های فعال، تاریخ شروع و پایان، پلن خریداری‌شده و برنامه‌های در انتظار تحویل را در یک نگاه ببین.' },
  },
  {
    id: 'profile',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-2a8 7 0 0 1 16 0v2M18 5h3m-1.5-1.5v3',
    en: { title: 'Professional coach profile', description: 'Present your specialties, experience, credentials and plans to prospective athletes. Keep your public profile up to date from your workspace.' },
    fa: { title: 'پروفایل حرفه‌ای مربی', description: 'تخصص، تجربه، مدارک و پلن‌های خودت را معرفی کن و پروفایل عمومی‌ات را از پنل مربی به‌روز نگه دار.' },
  },
]

export const coachIntro = {
  en: { label: 'Coach workspace', title: 'Everything you need to run your coaching.', description: 'From inviting an athlete to delivering their next program, Vigo brings your daily work together in a simple workspace.', action: 'Start coaching with Vigo' },
  fa: { label: 'پنل اختصاصی مربیان', title: 'همه چیز برای مدیریت حرفه‌ای مربیگری.', description: 'از اولین دعوت‌نامه شاگرد تا تحویل برنامه بعدی، تمام کارهای روزمره‌ات را در یک محیط ساده و منظم انجام بده.', action: 'شروع مربیگری با ویگو' },
}

export const athleteSteps = [
  { icon: coachFeatures[0].icon, en: { title: 'Find the right coach', description: 'Explore coach profiles and compare available plans by specialty, price and duration.' }, fa: { title: 'مربی مناسب را پیدا کن', description: 'پروفایل مربیان، تخصص‌ها و پلن‌های موجود را از نظر هزینه و مدت مقایسه کن.' } },
  { icon: coachFeatures[1].icon, en: { title: 'Choose your plan', description: 'Purchase your chosen plan and complete the assessment if it is available for your subscription.' }, fa: { title: 'پلن خودت را انتخاب کن', description: 'پلن موردنظرت را تهیه کن و در صورت فعال بودن، فرم ارزیابی اشتراکت را تکمیل کن.' } },
  { icon: coachFeatures[3].icon, en: { title: 'Receive your program', description: 'Access your coach’s latest program and subscription files from your athlete dashboard.' }, fa: { title: 'برنامه‌ات را دریافت کن', description: 'آخرین نسخه برنامه مربی و فایل‌های اشتراکت را از داشبورد ورزشکار دریافت کن.' } },
]
