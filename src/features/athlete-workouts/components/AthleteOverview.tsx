import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Brief, Overview } from '../../dashboard/components/Overview'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import type { AthleteNotification } from '../services/notification.service'
import { useAuth } from '../../auth/context/auth-context'
import { subscriptionPath } from '../../purchases/utils/subscription-workflow'
import SubscriptionFileActions from '../../purchases/components/SubscriptionFileActions'

export default function AthleteOverview({name, notifications, unread}: {name?: string | null; notifications: AthleteNotification[]; unread: number}) {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const locale = fa ? 'fa-IR' : 'en-US'
  return <Overview role="athlete" sample={{
    statistics:{activeSubscriptions:3,expiringSubscriptions:1}, actionRequired:{pendingAssessments:1,pendingPrograms:1},
    recentActivity:{lastFivePrograms:[{subscriptionId:8401,coachDisplayName:t('athleteDashboard.previewCoach'),planId:401,planTitle:t('athleteDashboard.previewStrength'),programRevision:3,programAssignedAt:new Date().toISOString(),endsAt:'2099-01-01',publishedServices:['WORKOUT','NUTRITION','SUPPLEMENT'],sharedFileAvailable:true}]},
  }}>{({statistics:s,actionRequired:a,recentActivity}) => <>
    <Brief title={t('athleteDashboard.greeting', { name: name?.split(' ')[0] || t('athleteDashboard.athlete') })}
      subtitle={a.pendingAssessments ? t('athleteDashboard.assessmentHint') : s.activeSubscriptions ? t('athleteDashboard.programsHint') : t('athleteDashboard.findCoachHint')}
      focus={[t('athleteDashboard.activeSubscriptions'),s.activeSubscriptions]}
      actions={<><Link to={a.pendingAssessments ? 'subscriptions' : s.activeSubscriptions ? 'files' : 'coaches'}>{a.pendingAssessments ? t('athleteDashboard.assessments') : s.activeSubscriptions ? t('athleteDashboard.myFiles') : t('athleteDashboard.findCoach')}</Link>
        <Link to={a.pendingAssessments ? 'files' : 'subscriptions'}>{a.pendingAssessments ? t('athleteDashboard.myFiles') : t('athleteDashboard.subscriptions')}</Link></>}
      metrics={[[t('athleteDashboard.assessmentsDue'),a.pendingAssessments],[t('athleteDashboard.awaitingProgram'),a.pendingPrograms],[t('athleteDashboard.expiringSoon'),s.expiringSubscriptions],[t('athleteDashboard.unread'),unread]]}/>
    <div className="vg-columns">
      <section className="vg-panel">
        <header><h2>{t('athleteDashboard.latestPrograms')}</h2><Link to="files">{t('athleteDashboard.allPrograms')}</Link></header>
        {recentActivity.lastFivePrograms.map(p => <article className="vg-row" key={p.subscriptionId}>
          <div className="min-w-0 space-y-3">
            <div><Link to={subscriptionPath(p.subscriptionId, isPreview)} className="font-bold text-fg hover:text-brand hover:underline">{p.planTitle}</Link><small>{p.coachDisplayName} · {t('athleteDashboard.revision', { number: p.programRevision.toLocaleString(locale) })} · {formatDateValue(p.programAssignedAt, fa, { dateStyle: 'medium' })}</small></div>
            <SubscriptionFileActions subscription={{...p,status:'ACTIVE',workflowStatus:'DELIVERED'}}/>
            <Link to={subscriptionPath(p.subscriptionId, isPreview)} className="inline-flex text-xs font-bold text-brand hover:underline">{t('athleteDashboard.subscriptionDetails')}</Link>
          </div>
        </article>)}
        {!recentActivity.lastFivePrograms.length && <p className="vg-empty">{t('athleteDashboard.noPrograms')}</p>}
      </section>
      <section className="vg-panel"><header><h2>{t('athleteDashboard.recentNotifications')}</h2><Link to="notifications">{t('athleteDashboard.viewAll')}</Link></header>
        {notifications.slice(0,3).map(n => <article className="vg-row" key={n.id}><span><b>{n.title}</b><small>{n.body}</small></span></article>)}
        {!notifications.length && <p className="vg-empty">{t('athleteDashboard.noRecentNotifications')}</p>}
      </section>
    </div>
  </>}</Overview>
}
