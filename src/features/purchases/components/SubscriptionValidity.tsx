import { useTranslation } from 'react-i18next'
import { isPersianLanguage } from '../../../shared/utils/language'
import { subscriptionValidity, type SubscriptionAccess } from '../utils/subscription-workflow'

export default function SubscriptionValidity({ subscription }: { subscription: SubscriptionAccess }) {
  const { t, i18n } = useTranslation()
  const validity = subscriptionValidity(subscription)
  if (!validity) return null
  const locale = isPersianLanguage(i18n) ? 'fa-IR' : 'en-US'
  return <div className="athlete-validity" data-expiring={validity.remainingDays <= 7}>
    <div><span>{t('athleteSubscriptions.validityPeriod')}</span><strong>
      {t('athleteSubscriptions.remainingDays', { count: validity.remainingDays, formattedCount: validity.remainingDays.toLocaleString(locale) })}
    </strong></div>
    <progress max={100} value={validity.elapsed} aria-label={t('athleteSubscriptions.validityElapsed')}/>
  </div>
}
