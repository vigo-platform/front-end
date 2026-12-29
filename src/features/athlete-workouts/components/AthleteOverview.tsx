import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Overview } from '../../dashboard/components/Overview'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import type { AthleteNotification } from '../services/notification.service'
import { useAuth } from '../../auth/context/auth-context'
import { isCurrentSubscription, subscriptionPath, subscriptionPhase, subscriptionRoot } from '../../purchases/utils/subscription-workflow'
import PlanIcon from '../../coaches/components/plans/PlanIcon'
import { VigoTrack } from '../../../shared/components/ui/VigoTrace'
import SubscriptionFileActions from '../../purchases/components/SubscriptionFileActions'

export default function AthleteOverview({name, notifications, unread}: {name?: string | null; notifications: AthleteNotification[]; unread: number}) {
  const { t, i18n } = useTranslation()
  const { isPreview } = useAuth()
  const fa = isPersianLanguage(i18n)
  const locale = fa ? 'fa-IR' : 'en-US'
  const root = subscriptionRoot(isPreview)
  return <Overview role="athlete" sample={{
    statistics:{activeSubscriptions:3,expiringSubscriptions:1}, actionRequired:{pendingAssessments:1,pendingBasicInfo:1,pendingPrograms:1},
    recentActivity:{lastFivePrograms:[{subscriptionId:8401,coachDisplayName:t('athleteDashboard.previewCoach'),planId:401,planTitle:t('athleteDashboard.previewStrength'),programRevision:3,programAssignedAt:new Date().toISOString(),endsAt:'2099-01-01',publishedServices:['WORKOUT','NUTRITION','SUPPLEMENT'],sharedFileAvailable:true}]},
  }}>{({statistics:s,actionRequired:a,recentActivity}) => {
    const programs = (recentActivity?.lastFivePrograms ?? []).filter(p => isCurrentSubscription(subscriptionPhase({status:'ACTIVE',workflowStatus:'DELIVERED',...p})))
    const pendingBasic=a.pendingBasicInfo??0
    const metrics = [
      {label:t('basicInfo.dashboard'), value:pendingBasic, path:'/subscriptions', icon:'details', attention:pendingBasic > 0},
      {label:t('athleteDashboard.assessmentsDue'), value:a.pendingAssessments, path:'/subscriptions', icon:'details', attention:a.pendingAssessments > 0},
      {label:t('athleteDashboard.awaitingProgram'), value:a.pendingPrograms, path:'/subscriptions', icon:'clock', attention:a.pendingPrograms > 0},
      {label:t('athleteDashboard.expiringSoon'), value:s.expiringSubscriptions, path:'/subscriptions', icon:'clock', attention:s.expiringSubscriptions > 0},
      {label:t('athleteDashboard.unread'), value:unread, path:'/notifications', icon:'info', attention:false},
    ] as const
    return <div className="athlete-overview">
      <section className="athlete-welcome">
        <VigoTrack className="athlete-welcome-track"/>
        <div className="athlete-welcome-copy">
          <time>{new Date().toLocaleDateString(fa ? 'fa-IR-u-ca-persian' : 'en-US',{weekday:'long',month:'long',day:'numeric'})}</time>
          <h1>{t('athleteDashboard.greeting', { name: name?.split(' ')[0] || t('athleteDashboard.athlete') })}</h1>
          <p>{pendingBasic ? t('basicInfo.dashboardHint') : a.pendingAssessments ? t('athleteDashboard.assessmentHint') : s.activeSubscriptions ? t('athleteDashboard.programsHint') : t('athleteDashboard.findCoachHint')}</p>
          <div className="vg-actions">
            <Link to={root + (pendingBasic || a.pendingAssessments ? '/subscriptions' : s.activeSubscriptions ? '/files' : '/coaches')}>{pendingBasic ? t('basicInfo.open') : a.pendingAssessments ? t('athleteDashboard.assessments') : s.activeSubscriptions ? t('athleteDashboard.myFiles') : t('athleteDashboard.findCoach')}</Link>
            <Link to={root + (pendingBasic || a.pendingAssessments ? '/files' : '/subscriptions')}>{pendingBasic || a.pendingAssessments ? t('athleteDashboard.myFiles') : t('athleteDashboard.subscriptions')}</Link>
          </div>
        </div>
        <Link to={root + '/subscriptions'} className="athlete-welcome-count">
          <PlanIcon name="stack" size={24}/><strong>{s.activeSubscriptions.toLocaleString(locale)}</strong><span>{t('athleteDashboard.activeSubscriptions')}</span>
        </Link>
      </section>
      <div className="athlete-metrics">{metrics.map(metric => <Link key={metric.label} to={root + metric.path} className="athlete-metric" data-attention={metric.attention}>
        <div><span className="athlete-metric-icon"><PlanIcon name={metric.icon} size={19}/></span><span className={fa ? 'rotate-180' : ''}><PlanIcon name="arrow" size={15}/></span></div>
        <b>{metric.value.toLocaleString(locale)}</b><span>{metric.label}</span>
      </Link>)}</div>
      <div className="vg-columns">
        <section className="vg-panel athlete-latest">
          <header><h2>{t('athleteDashboard.latestPrograms')}</h2><Link to={root + '/files'}>{t('athleteDashboard.allPrograms')}</Link></header>
          {programs.map(p => <article className="athlete-latest-item" key={p.subscriptionId}>
            <div className="athlete-latest-title"><span className="athlete-sub-icon"><PlanIcon name="stack" size={20}/></span>
              <div className="min-w-0 flex-1"><Link to={subscriptionPath(p.subscriptionId, isPreview)} className="font-bold text-fg hover:text-brand hover:underline">{p.planTitle}</Link><small>{p.coachDisplayName} · {t('athleteDashboard.revision', { number: p.programRevision.toLocaleString(locale) })} · {formatDateValue(p.programAssignedAt, fa, { dateStyle: 'medium' })}</small></div>
              <Link aria-label={t('athleteDashboard.subscriptionDetails')} to={subscriptionPath(p.subscriptionId, isPreview)} className="athlete-latest-link"><span className={fa ? 'rotate-180' : ''}><PlanIcon name="arrow" size={18}/></span></Link>
            </div>
            <SubscriptionFileActions subscription={{status:'ACTIVE',workflowStatus:'DELIVERED',...p}}/>
          </article>)}
          {!programs.length && <p className="vg-empty">{t('athleteDashboard.noPrograms')}</p>}
        </section>
        <section className="vg-panel"><header><h2>{t('athleteDashboard.recentNotifications')}</h2><Link to={root + '/notifications'}>{t('athleteDashboard.viewAll')}</Link></header>
          {notifications.slice(0,3).map(n => <article className="vg-row athlete-notification-row" key={n.id}><span className="athlete-note-dot" data-unread={!n.read_at}/><span><b>{n.title}</b><small>{n.body}</small><small>{formatDateValue(n.created_at,fa,{dateStyle:'medium'})}</small></span></article>)}
          {!notifications.length && <p className="vg-empty">{t('athleteDashboard.noRecentNotifications')}</p>}
        </section>
      </div>
    </div>
  }}</Overview>
}
