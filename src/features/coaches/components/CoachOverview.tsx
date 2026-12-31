import { useTranslation } from 'react-i18next'
import { Brief, Overview } from '../../dashboard/components/Overview'
import { isPersianLanguage } from '../../../shared/utils/language'
import { formatDateValue } from '../../../shared/utils/date'
import type { CoachSubscription } from '../types/coach.types'
import { programLabel } from '../utils/program'
import { isProgramDelivered } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'

export default function CoachOverview({name, items, open, roster, go}: {
  name:string; items:CoachSubscription[]; open:(id:number)=>void; roster:(id:number)=>void
  go:(target:'athletes'|'subscriptions'|'create-plan'|'delivery', query?: string)=>void
}) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const queue = items.filter(s=>!isProgramDelivered(s))
  const locale = fa?'fa-IR':'en-US'
  return <Overview role="coach" sample={{
    statistics:{totalAthletes:12,connectedAthletes:5,activeSubscriptions:items.length,pendingPrograms:queue.length,waitingForBasicInfo:queue.filter(p=>p.basic_info_status==='REQUIRED').length,deliveredPrograms:items.length-queue.length,expiringSubscriptions:1},
    actionRequired:{lastFivePendingPrograms:queue.map(p=>({subscriptionId:p.subscription_id,athleteDisplayName:p.athlete_display_name,planTitle:p.plan_title,missingServices:p.missing_services,workflowStatus:p.workflow_status,canPublish:p.can_publish,endsAt:p.ends_at}))},
    recentActivity:{lastFiveAthletes:items.map(p=>({athleteId:p.roster_athlete_id!,displayName:p.athlete_display_name,userId:p.athlete_id,createdAt:p.starts_at}))},
  }}>{({statistics:s,actionRequired:a,recentActivity:r})=>{
    const progress = s.activeSubscriptions ? Math.round(100*s.deliveredPrograms/s.activeSubscriptions) : 0
    return <>
      <Brief title={t('coachUi.coachOverview.welcome', { name })} subtitle={s.pendingPrograms ? t('coachUi.coachOverview.pendingPrograms', { count: s.pendingPrograms.toLocaleString(locale) }) : t('coachUi.coachOverview.yourQueueIsClearCreateYourNext')}
        focus={[t('coachUi.coachOverview.delivered'),progress]} progress={progress}
        actions={<><button onClick={()=>a.lastFivePendingPrograms.length ? open(a.lastFivePendingPrograms[0].subscriptionId) : go('athletes')}>{a.lastFivePendingPrograms.length ? t('coachUi.coachOverview.continueDelivery') : t('coachUi.coachOverview.manageAthletes')}</button>
          <button onClick={()=>go('create-plan')}>{t('coachUi.coachOverview.createPlan')}</button></>}
        metrics={[
          [t('coachUi.coachOverview.athletes'), s.totalAthletes, () => go('athletes')],
          [t('coachUi.coachOverview.linkedAccounts'), s.connectedAthletes],
          [t('coachUi.coachOverview.activeTerms'), s.activeSubscriptions, () => go('subscriptions', '?status=active')],
          [t('coachUi.coachOverview.pending'), s.pendingPrograms, () => go('delivery', '?status=pending')],
          [t('coachUi.coachOverview.delivered2'), s.deliveredPrograms, () => go('delivery', '?status=delivered')],
          [t('coachUi.coachOverview.expiringIn7Days'), s.expiringSubscriptions],
        ]}/>
      {typeof s.waitingForBasicInfo==='number'&&<section className="vg-panel mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2>{t('basicInfo.dashboard')}</h2><p className="mt-1 text-sm text-fg-muted">{t('basicInfo.blocked')}</p></div><div className="flex items-center gap-4"><strong className="text-2xl font-extrabold tabular-nums text-fg">{s.waitingForBasicInfo.toLocaleString(locale)}</strong><button className="cw-btn cw-btn-secondary" onClick={()=>go('subscriptions')}>{t('coachUi.coachOverview.allSubscriptions')}</button></div></section>}
      <div className="vg-columns">
        <section className="vg-panel"><header><h2>{t('coachUi.coachOverview.deliveryQueue')}</h2><button onClick={()=>go('subscriptions')}>{t('coachUi.coachOverview.allSubscriptions')}</button></header>
          {a.lastFivePendingPrograms.map(p=><button type="button" className="vg-row" key={p.subscriptionId} onClick={()=>open(p.subscriptionId)}>
            <i>{p.athleteDisplayName?.[0]}</i><span><b>{p.athleteDisplayName}</b><small>{p.planTitle} · {t('coachUi.coachOverview.until')}{formatDateValue(p.endsAt, fa, { dateStyle: 'medium' })}</small>
              {!!p.missingServices.length && <small>{t('coachUi.coachOverview.missing')}{p.missingServices.map(c=>programLabel(c,t)).join(fa?'، ':', ')}</small>}</span>
            <CoachStatus status={p.canPublish?'READY_TO_PUBLISH':p.workflowStatus}/>
          </button>)}
          {!a.lastFivePendingPrograms.length && <p className="vg-empty">{t('coachUi.coachOverview.noPendingPrograms')}</p>}
        </section>
        <section className="vg-panel"><header><h2>{t('coachUi.coachOverview.recentAthletes')}</h2><button onClick={()=>go('athletes')}>{t('coachUi.coachOverview.allAthletes')}</button></header>
          {r.lastFiveAthletes.map(p=><button type="button" className="vg-row" key={p.athleteId} onClick={()=>roster(p.athleteId)}>
            <i>{p.displayName?.[0]}</i><span><b>{p.displayName}</b><small>{formatDateValue(p.createdAt, fa, { dateStyle: 'medium' })}</small></span><em>{t('coachUi.coachOverview.programs')}</em>
          </button>)}
          {!r.lastFiveAthletes.length && <p className="vg-empty">{t('coachUi.coachOverview.addYourFirstAthleteToGetStarted')}</p>}
        </section>
      </div>
    </>
  }}</Overview>
}
