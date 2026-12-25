import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppShell from '../../../shared/components/layout/AppShell'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { isPersianLanguage } from '../../../shared/utils/language'
import { useAuth } from '../../auth/context/auth-context'
import { coachSubscriptionService } from '../../coaches/services/subscription.service'
import type { CoachSubscription } from '../../coaches/types/coach.types'
import { isLiveSubscription } from '../../coaches/utils/subscription-access'
import { sourceLabel } from '../utils/program-draft'

/** Entry screen of the in-app builder: lists the coach's live subscriptions that can be built in the app. */
function CoachProgramsIndexPage() {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => (fa ? f : e)
  const { accessToken, isPreview } = useAuth()
  const [items, setItems] = useState<CoachSubscription[]>([])
  const [loading, setLoading] = useState(Boolean(accessToken) && !isPreview)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  // The loader only updates state after the request resolves; loading/error are reset by the retry handler.
  useEffect(() => {
    if (!accessToken || isPreview) return
    const token = accessToken
    const controller = new AbortController()
    async function load() {
      try {
        const list = await coachSubscriptionService.getAllMySubscriptions(token)
        if (!controller.signal.aborted) setItems(list)
      } catch (e) {
        if (!controller.signal.aborted) setError(getUserErrorMessage(e, t, 'errors.programUnavailable'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [accessToken, isPreview, t, attempt])

  function retry() {
    setLoading(true)
    setError('')
    setAttempt(value => value + 1)
  }

  const live = items.filter(isLiveSubscription)

  return <AppShell title={tr('برنامه‌ساز درون‌برنامه‌ای', 'In-app program builder')}>
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link to="/coach" className="text-sm font-medium text-fg-secondary hover:text-fg">{tr('→ فضای مربی', '← Coach workspace')}</Link>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight">{tr('برنامه‌ساز درون‌برنامه‌ای', 'In-app program builder')}</h2>
          <p className="mt-2 text-sm text-fg-secondary">{tr('ورزشکار را انتخاب کنید تا برنامهٔ تمرینی، تغذیه و مکمل را بدون آپلود فایل بسازید و منتشر کنید. تحویل فایلی همچنان در بخش «تحویل برنامه» در دسترس است.', 'Choose an athlete to build and publish workout, nutrition and supplement programs without uploading files. File delivery stays available in the delivery section.')}</p>
        </div>
      </section>

      {isPreview && <section className="rounded-2xl border border-border-default bg-surface-muted px-4 py-3 text-xs leading-5 text-fg-secondary">
        {tr('در حالت پیش‌نمایش فهرست اشتراک‌ها در دسترس نیست.', 'The subscription list is not available in preview.')}
      </section>}

      {!isPreview && error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger-border bg-danger-surface p-4 text-sm text-danger-fg">
        <span className="flex-1">{error}</span>
        <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg" onClick={retry}>{tr('تلاش مجدد', 'Retry')}</button>
      </div>}

      {!isPreview && loading && <p role="status" className="text-sm text-fg-muted">{tr('در حال بارگذاری اشتراک‌ها…', 'Loading subscriptions…')}</p>}

      {!isPreview && !loading && !error && live.length === 0 && <div className="rounded-2xl border border-dashed border-border-default bg-surface px-6 py-12 text-center">
        <h3 className="font-bold text-fg">{tr('اشتراک فعالی ندارید', 'No live subscription')}</h3>
        <p className="mt-2 text-sm text-fg-secondary">{tr('برای ساخت برنامهٔ درون‌برنامه‌ای، ابتدا یک ورزشکار را به پلن متصل کنید.', 'Attach an athlete to a plan before building an in-app program.')}</p>
      </div>}

      {!isPreview && !loading && !error && live.length > 0 && <ul className="space-y-3">
        {live.map(item => <li key={item.subscription_id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default bg-surface p-4">
          <div className="min-w-0">
            <p className="font-bold text-fg">{item.athlete_display_name || tr('ورزشکار بدون نام', 'Unnamed athlete')} <span className="text-xs font-normal text-fg-muted">#{item.subscription_id}</span></p>
            <p className="mt-1 text-xs text-fg-muted">{item.plan_title} · {item.delivery_status === 'DELIVERED' ? tr('تحویل شده', 'Delivered') : tr('در انتظار برنامه', 'Waiting for program')} · {tr('نسخه', 'Revision')} {(item.program_revision ?? 0).toLocaleString(fa ? 'fa' : 'en')} · {sourceLabel(item.program_source ?? null, fa)}</p>
          </div>
          <Link to={`/coach/subscriptions/${item.subscription_id}/program`} className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-xs font-bold text-on-brand">
            {tr('ساخت / ویرایش برنامه', 'Build / edit program')}
          </Link>
        </li>)}
      </ul>}
    </div>
  </AppShell>
}

export default CoachProgramsIndexPage
