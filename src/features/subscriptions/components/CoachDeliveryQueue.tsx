import { useTranslation } from 'react-i18next'
import { Badge, Button } from '../../../shared/components/ui'
import SectionState from '../../../shared/components/feedback/SectionState'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useCoachSubscriptions } from '../hooks/useCoachSubscriptions'

export default function CoachDeliveryQueue({ accessToken }: { accessToken: string }) {
  const { t, i18n } = useTranslation()
  const { state, page, previous, next, retry } = useCoachSubscriptions(accessToken)
  const locale = i18n.resolvedLanguage === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US'
  const number = new Intl.NumberFormat(locale)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const missing = t('subscriptions.missing')
  const forbidden = state.kind === 'error' && state.error instanceof ApiError && [401, 403].includes(state.error.status)
  const data = state.kind === 'success' ? state.data : null

  return (
    <section className="vigo-phase03 min-w-0 rounded-xl border border-border-default bg-surface" aria-labelledby="coach-delivery-title">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border-default px-4 py-2 sm:px-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="coach-delivery-title" className="text-lg font-semibold">{t('subscriptions.title')}</h2>
          {data && (
            <span role="status" className="text-sm text-fg-muted">
              {t('subscriptions.count', { count: number.format(data.totalElements) })}
            </span>
          )}
        </div>
        <Button type="button" variant="ghost" disabled={state.kind === 'loading' || forbidden} onClick={retry}>
          {t('subscriptions.refresh')}
        </Button>
      </header>

      {state.kind === 'loading' && (
        <div className="p-4 sm:px-5"><SectionState kind="loading" title={t('subscriptions.loading')} /></div>
      )}
      {state.kind === 'error' && (
        <div className="p-4 sm:px-5">
          <SectionState kind="error" title={t('subscriptions.loadError')}
            description={getUserErrorMessage(state.error, t, 'subscriptions.loadError')}
            retryLabel={forbidden ? undefined : t('subscriptions.retry')}
            onRetry={forbidden ? undefined : retry} />
        </div>
      )}

      {data && (data.content.length ? (
        <ul className="divide-y divide-border-default px-4 sm:px-5" aria-label={t('subscriptions.title')}>
          {data.content.map((row) => (
            <li key={row.subscription_id} className="grid gap-3 py-4 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr]">
              <div className="min-w-0 break-words">
                <p className="font-medium"><bdi>{row.athlete_display_name || missing}</bdi></p>
                <p className="mt-0.5 text-sm text-fg-muted"><bdi>{row.plan_title || missing}</bdi></p>
              </div>
              <div className="text-sm">
                <Badge variant={row.subscription_status === 'ACTIVE' ? 'success' : row.subscription_status === 'PENDING_PAYMENT' ? 'warning' : 'neutral'}>
                  <span className="sr-only">{t('subscriptions.subscription')} </span>
                  {t('subscriptions.' + row.subscription_status)}
                </Badge>
                <p className="mt-1 text-fg-muted">{t('subscriptions.endsAt')}: <bdi>{row.ends_at ? date.format(new Date(row.ends_at)) : missing}</bdi></p>
              </div>
              <div className="text-sm">
                <Badge variant={row.delivery_status === 'DELIVERED' ? 'success' : 'warning'}>{t('subscriptions.' + row.delivery_status)}</Badge>
                <p className="mt-1 text-fg-muted">{t('subscriptions.revision')}: <bdi>{number.format(row.program_revision)}</bdi></p>
                {row.program_assigned_at && <p className="text-fg-muted">{t('subscriptions.assignedAt')}: <bdi>{date.format(new Date(row.program_assigned_at))}</bdi></p>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-fg-muted sm:px-5">{t('subscriptions.empty')}</p>
      ))}

      {(page > 0 || (data && data.totalPages > 1)) && (
        <nav aria-label={t('subscriptions.title')} className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default px-4 py-1.5 sm:px-5">
          <Button type="button" variant="ghost" disabled={page === 0 || state.kind === 'loading' || forbidden} onClick={previous}>{t('subscriptions.previous')}</Button>
          {data && data.totalPages > 0 && <span className="text-sm text-fg-muted">{t('subscriptions.page', { current: number.format(page + 1), total: number.format(data.totalPages) })}</span>}
          <Button type="button" variant="ghost" disabled={!data || page + 1 >= data.totalPages} onClick={next}>{t('subscriptions.next')}</Button>
        </nav>
      )}
    </section>
  )
}
