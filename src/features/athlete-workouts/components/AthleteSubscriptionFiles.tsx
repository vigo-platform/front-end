import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import SubscriptionFileActions from '../../purchases/components/SubscriptionFileActions'
import type { Subscription } from '../../purchases/types/purchase.types'
import Skeleton from '../../../shared/components/feedback/Skeleton'
import LoadingButton from '../../../shared/components/feedback/LoadingButton'

export default function AthleteSubscriptionFiles({ subscriptions, page, totalPages, loading, error, onPageChange, onRefresh }: {
  subscriptions: Subscription[]
  page: number
  totalPages: number
  loading: boolean
  error: string
  onPageChange: (page: number) => void
  onRefresh: () => Promise<void>
}) {
  const { i18n } = useTranslation()
  const fa = i18n.resolvedLanguage?.startsWith('fa')
  const tr = (f: string, e: string) => fa ? f : e
  return <section className="space-y-5 rounded-[26px] border border-border-default bg-surface p-5 sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-bold text-fg">{tr('برنامه‌ها و اسناد اشتراک', 'Subscription programs & documents')}</h2><p className="mt-1 text-sm leading-6 text-fg-muted">{tr('برنامه اختصاصی یا سند پلنی که خریده‌اید را با لینک موقت و امن دریافت کنید.', 'Request a secure, temporary link to your personal program or purchased plan document.')}</p></div>
      <LoadingButton onAction={onRefresh} disabled={loading} className="min-h-10 rounded-xl border border-border-default px-4 text-sm font-bold text-fg hover:bg-surface-muted">{tr('تازه‌سازی', 'Refresh')}</LoadingButton>
    </div>
    {loading ? <div className="space-y-3" role="status" aria-label={tr('در حال بارگذاری', 'Loading')}>{[1,2,3].map(n => <Skeleton key={n} className="h-24 rounded-2xl"/>)}</div> : error ? <p role="alert" className="rounded-xl bg-danger-surface p-4 text-sm text-danger-fg">{error}</p> : subscriptions.length ? <div className="grid gap-3 lg:grid-cols-2">
      {subscriptions.map(sub => <article key={sub.subscriptionId} className="min-w-0 space-y-4 rounded-2xl border border-border-default bg-surface-subtle p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-success-surface text-success-fg"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H5v20h14V7ZM14 2v5h5M8 13h8M8 17h6"/></svg></span>
          <div className="min-w-0 flex-1"><h3 className="break-words font-bold text-fg">{sub.planTitle}</h3><p className="mt-1 text-xs text-fg-muted">{tr('اشتراک', 'Subscription')} <bdi>#{sub.subscriptionId}</bdi></p></div>
          <span className="rounded-full bg-success-surface px-2.5 py-1 text-xs font-bold text-success-fg">{tr('فعال', 'Active')}</span>
        </div>
        {sub.endsAt && <p className="text-xs text-fg-muted">{tr('اعتبار تا', 'Valid until')} {new Date(sub.endsAt).toLocaleDateString(fa ? 'fa-IR' : 'en-US')}</p>}
        <SubscriptionFileActions subscription={sub}/>
      </article>)}
    </div> : <div className="rounded-2xl border border-dashed border-border-default p-8 text-center"><h3 className="font-bold">{tr('هنوز اشتراک فعالی ندارید', 'No active subscription yet')}</h3><p className="mt-2 text-sm text-fg-muted">{tr('بعد از خرید پلن، فایل‌های مربوط به آن را از اینجا دریافت کنید.', 'After buying a plan, its files will be available here.')}</p><Link to="/coaches" className="mt-4 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-bold text-on-brand">{tr('مشاهده مربیان', 'Explore coaches')}</Link></div>}
    {!loading && !error && totalPages > 1 && <div className="flex items-center justify-between border-t border-border-default pt-4"><span className="text-sm text-fg-muted">{page + 1} / {totalPages}</span><div className="flex gap-2"><button type="button" disabled={page === 0} onClick={() => onPageChange(page - 1)} className="rounded-lg border border-border-default px-3 py-2 text-xs font-bold disabled:opacity-40">{tr('قبلی', 'Previous')}</button><button type="button" disabled={page + 1 >= totalPages} onClick={() => onPageChange(page + 1)} className="rounded-lg border border-border-default px-3 py-2 text-xs font-bold disabled:opacity-40">{tr('بعدی', 'Next')}</button></div></div>}
  </section>
}
