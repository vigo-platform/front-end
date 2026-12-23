import PaginatedContent from '../../../shared/pagination/PaginatedContent'
import Pagination, { type PaginationProps } from '../../../shared/pagination/Pagination'
import { useTranslation } from 'react-i18next'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import { Link } from 'react-router-dom'
import SubscriptionFileActions from '../../purchases/components/SubscriptionFileActions'
import { useAuth } from '../../auth/context/auth-context'
import { SubscriptionStatus } from '../../purchases/components/SubscriptionCard'
import { subscriptionPath, subscriptionRoot } from '../../purchases/utils/subscription-workflow'
import type { Subscription } from '../../purchases/types/purchase.types'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'

export default function AthleteSubscriptionFiles({ subscriptions, page, totalPages, range, loading, pendingPage, hasData, error, onPageChange, onRefresh, onRetry }: {
  subscriptions: Subscription[]
  page: number
  totalPages: number
  range?: PaginationProps['range']
  loading: boolean
  pendingPage: number | null
  hasData: boolean
  onRetry: () => void
  error: string
  onPageChange: (page: number) => void
  onRefresh: () => Promise<void>
}) {
  const { i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const tr = (f: string, e: string) => fa ? f : e
  return <section className="space-y-5 rounded-[26px] border border-border-default bg-surface p-5 sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-bold text-fg">{tr('برنامه‌های اشتراک‌های جاری', 'Programs in current subscriptions')}</h2><p className="mt-1 text-sm leading-6 text-fg-muted">{tr('فایل‌ها برای هر اشتراک جدا نمایش داده می‌شوند؛ برای مشاهده مراحل و جزئیات روی اشتراک کلیک کنید.', 'Files are grouped by subscription; open the subscription to view its steps and details.')}</p></div>
      <LoadingButton onAction={onRefresh} disabled={loading} className="min-h-10 rounded-xl border border-border-default px-4 text-sm font-bold text-fg hover:bg-surface-muted">{tr('تازه‌سازی', 'Refresh')}</LoadingButton>
    </div>
    <PaginatedContent page={page} pendingPage={pendingPage} hasData={hasData}>
    {loading && !hasData ? <div className="space-y-3" role="status" aria-label={tr('در حال بارگذاری', 'Loading')}>{[1,2,3].map(n => <Skeleton key={n} className="h-24 rounded-2xl"/>)}</div> : error && !hasData ? <div role="alert" className="rounded-xl bg-danger-surface p-4 text-sm text-danger-fg">{error}<button type="button" onClick={onRetry} className="ms-3 font-bold underline">{tr('تلاش مجدد', 'Retry')}</button></div> : subscriptions.length ? <div className="grid gap-4 xl:grid-cols-2">
      {subscriptions.map(sub => <article key={sub.subscriptionId} className="min-w-0 space-y-4 rounded-2xl border border-border-default bg-surface-subtle p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-success-surface text-success-fg"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H5v20h14V7ZM14 2v5h5M8 13h8M8 17h6"/></svg></span>
          <div className="min-w-0 flex-1"><Link to={subscriptionPath(sub.subscriptionId, isPreview)} className="break-words font-bold text-fg hover:text-brand hover:underline">{sub.planTitle}</Link><p className="mt-1 text-xs text-fg-muted">{tr('اشتراک', 'Subscription')} <bdi>#{sub.subscriptionId}</bdi></p></div>
          
        </div>
        <SubscriptionStatus subscription={sub} fa={fa}/>
        {sub.endsAt && <p className="text-xs text-fg-muted">{tr('اعتبار تا', 'Valid until')} {formatDateValue(sub.endsAt, fa, { dateStyle: 'medium' })}</p>}
        <SubscriptionFileActions subscription={sub} detailed showAssessment={false}/>
        <Link to={subscriptionPath(sub.subscriptionId, isPreview)} className="inline-flex text-sm font-bold text-brand hover:underline">{tr('جزئیات و وضعیت اشتراک', 'Subscription details & status')} <span aria-hidden="true">{fa ? '←' : '→'}</span></Link>
      </article>)}
    </div> : <div className="rounded-2xl border border-dashed border-border-default p-8 text-center"><h3 className="font-bold">{tr('هنوز اشتراک فعالی ندارید', 'No active subscription yet')}</h3><p className="mt-2 text-sm text-fg-muted">{tr('پس از خرید پلن یا اختصاص آن توسط مربی، فایل‌های برنامه اینجا نمایش داده می‌شوند.', 'After buying a plan or receiving one from your coach, its files will appear here.')}</p><Link to={subscriptionRoot(isPreview) + "/coaches"} className="mt-4 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-bold text-on-brand">{tr('مشاهده مربیان', 'Explore coaches')}</Link></div>}
    </PaginatedContent>
    {hasData && <Pagination className="border-t border-border-default" page={page} totalPages={totalPages} range={range} pendingPage={pendingPage} onPageChange={onPageChange} error={error} onRetry={onRetry}/>}
  </section>
}
