import { useTranslation } from 'react-i18next'
import { Badge, Button, Card } from '../../../shared/components/ui'
import SectionState from '../../../shared/components/feedback/SectionState'
import { ApiError } from '../../../shared/api/client'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { useCoachSubscriptions } from '../hooks/useCoachSubscriptions'
import '../../../shared/theme/phase03-pilot.css'

function formatDate(value: string | null, locale: string, fallback: string) {
  if (!value) return fallback
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value))
}

export default function CoachDeliveryQueue({ accessToken }: { accessToken: string }) {
  const { t, i18n } = useTranslation()
  const { state, page, previous, next, retry } = useCoachSubscriptions(accessToken)
  const locale = i18n.resolvedLanguage?.startsWith('fa') ? 'fa-IR-u-ca-persian' : 'en-US'
  const number = (value: number) => new Intl.NumberFormat(locale).format(value)
  const missing = t('subscriptions.missing')
  const forbidden = state.kind === 'error' && state.error instanceof ApiError && [401, 403].includes(state.error.status)
  const data = state.kind === 'success' ? state.data : null

  return (
    <section className="vigo-phase03 min-w-0" aria-labelledby="coach-delivery-title">
      <Card className="space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Badge variant="neutral">{t('subscriptions.pilot')}</Badge>
            <h2 id="coach-delivery-title" className="mt-2 text-xl font-bold text-fg">{t('subscriptions.title')}</h2>
            <p className="mt-1 text-sm leading-relaxed text-fg-secondary">{t('subscriptions.description')}</p>
          </div>
          <Button type="button" size="lg" variant="outline" disabled={state.kind === 'loading' || forbidden} onClick={retry}>
            {t('subscriptions.refresh')}
          </Button>
        </header>

        {state.kind === 'loading' && <SectionState kind="loading" title={t('subscriptions.loading')} />}
        {state.kind === 'error' && (
          <SectionState kind="error" title={t('subscriptions.loadError')}
            description={getUserErrorMessage(state.error, t, 'subscriptions.loadError')}
            retryLabel={forbidden ? undefined : t('subscriptions.retry')}
            onRetry={forbidden ? undefined : retry} />
        )}
        {data && (
          <>
            <p role="status" className="text-sm text-fg-secondary">{t('subscriptions.count', { count: data.totalElements })}</p>
            {data.content.length === 0 ? <SectionState kind="empty" title={t('subscriptions.empty')} /> : (
              <ul className="space-y-3" aria-label={t('subscriptions.title')}>
                {data.content.map(row => (
                  <li key={row.subscription_id} className="vigo-delivery-row text-sm">
                    <div className="min-w-0">
                      <p className="text-xs text-fg-muted">{t('subscriptions.athlete')}</p>
                      <p className="mt-1 font-semibold"><bdi>{row.athlete_display_name || missing}</bdi></p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-fg-muted">{t('subscriptions.plan')}</p>
                      <p className="mt-1 font-semibold"><bdi>{row.plan_title || missing}</bdi></p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs text-fg-muted">{t('subscriptions.subscription')}</p>
                      <Badge variant={row.subscription_status === 'ACTIVE' ? 'success' : row.subscription_status === 'PENDING_PAYMENT' ? 'warning' : 'neutral'}>
                        {t('subscriptions.' + row.subscription_status)}
                      </Badge>
                      <p className="text-xs text-fg-secondary">{t('subscriptions.endsAt')}: <bdi>{formatDate(row.ends_at, locale, missing)}</bdi></p>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs text-fg-muted">{t('subscriptions.delivery')}</p>
                      <Badge variant={row.delivery_status === 'DELIVERED' ? 'success' : 'warning'}>{t('subscriptions.' + row.delivery_status)}</Badge>
                      <p className="text-xs text-fg-secondary">{t('subscriptions.revision')}: <bdi>{number(row.program_revision)}</bdi></p>
                      {row.program_assigned_at && <p className="text-xs text-fg-secondary">{t('subscriptions.assignedAt')}: <bdi>{formatDate(row.program_assigned_at, locale, missing)}</bdi></p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {(page > 0 || (data && data.totalPages > 1)) && (
          <nav aria-label={t('subscriptions.title')} className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" size="lg" variant="outline" disabled={page === 0 || state.kind === 'loading' || forbidden} onClick={previous}>{t('subscriptions.previous')}</Button>
            {data && data.totalPages > 0 && <span className="text-sm text-fg-secondary">{t('subscriptions.page', { current: number(page + 1), total: number(data.totalPages) })}</span>}
            <Button type="button" size="lg" variant="outline" disabled={!data || page + 1 >= data.totalPages} onClick={next}>{t('subscriptions.next')}</Button>
          </nav>
        )}

        <p className="text-sm leading-relaxed text-fg-secondary">{t('subscriptions.readOnly')}</p>
      </Card>
    </section>
  )
}
