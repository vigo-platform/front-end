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
  go:(target:'athletes'|'subscriptions'|'create-plan'|'delivery')=>void
}) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const tr = (f:string,e:string)=>fa?f:e
  const queue = items.filter(s=>!isProgramDelivered(s))
  const locale = fa?'fa-IR':'en-US'
  return <Overview role="coach" sample={{
    statistics:{totalAthletes:12,connectedAthletes:5,activeSubscriptions:items.length,pendingPrograms:queue.length,deliveredPrograms:items.length-queue.length,expiringSubscriptions:1},
    actionRequired:{lastFivePendingPrograms:queue.map(p=>({subscriptionId:p.subscription_id,athleteDisplayName:p.athlete_display_name,planTitle:p.plan_title,missingServices:p.missing_services,workflowStatus:p.workflow_status,canPublish:p.can_publish,endsAt:p.ends_at}))},
    recentActivity:{lastFiveAthletes:items.map(p=>({athleteId:p.roster_athlete_id!,displayName:p.athlete_display_name,userId:p.athlete_id,createdAt:p.starts_at}))},
  }}>{({statistics:s,actionRequired:a,recentActivity:r})=>{
    const progress = s.activeSubscriptions ? Math.round(100*s.deliveredPrograms/s.activeSubscriptions) : 0
    return <>
      <Brief title={tr('سلام، ','Welcome, ')+name} subtitle={s.pendingPrograms ? tr(`${s.pendingPrograms.toLocaleString(locale)} برنامه در انتظار تحویل است. از صف تحویل ادامه بده.`,`${s.pendingPrograms} programs pending. Continue from your queue.`) : tr('صف تحویل خالی است. می‌توانی پلن جدیدی بسازی.','Your queue is clear. Create your next plan.')}
        focus={[tr('تحویل برنامه','Delivered'),progress]} progress={progress}
        actions={<><button onClick={()=>a.lastFivePendingPrograms.length ? open(a.lastFivePendingPrograms[0].subscriptionId) : go('athletes')}>{a.lastFivePendingPrograms.length ? tr('ادامه تحویل','Continue delivery') : tr('مدیریت شاگردان','Manage athletes')}</button>
          <button onClick={()=>go('create-plan')}>{tr('ساخت پلن جدید','Create plan')}</button></>}
        metrics={[[tr('کل شاگردان','Athletes'),s.totalAthletes],[tr('متصل به حساب','Linked accounts'),s.connectedAthletes],[tr('اشتراک فعال','Active terms'),s.activeSubscriptions],[tr('در انتظار تحویل','Pending'),s.pendingPrograms],[tr('تحویل شده','Delivered'),s.deliveredPrograms],[tr('پایان در ۷ روز','Expiring in 7 days'),s.expiringSubscriptions]]}/>
      <div className="vg-columns">
        <section className="vg-panel"><header><h2>{tr('صف تحویل برنامه','Delivery queue')}</h2><button onClick={()=>go('subscriptions')}>{tr('همه اشتراک‌ها','All subscriptions')}</button></header>
          {a.lastFivePendingPrograms.map(p=><button type="button" className="vg-row" key={p.subscriptionId} onClick={()=>open(p.subscriptionId)}>
            <i>{p.athleteDisplayName?.[0]}</i><span><b>{p.athleteDisplayName}</b><small>{p.planTitle} · {tr('تا ','Until ')}{formatDateValue(p.endsAt, fa, { dateStyle: 'medium' })}</small>
              {!!p.missingServices.length && <small>{tr('باقی‌مانده — ','Missing — ')}{p.missingServices.map(c=>programLabel(c,fa)).join(fa?'، ':', ')}</small>}</span>
            <CoachStatus status={p.canPublish?'READY_TO_PUBLISH':p.workflowStatus} fa={fa}/>
          </button>)}
          {!a.lastFivePendingPrograms.length && <p className="vg-empty">{tr('برنامه‌ای در صف تحویل نیست.','No pending programs.')}</p>}
        </section>
        <section className="vg-panel"><header><h2>{tr('شاگردان جدید','Recent athletes')}</h2><button onClick={()=>go('athletes')}>{tr('همه شاگردان','All athletes')}</button></header>
          {r.lastFiveAthletes.map(p=><button type="button" className="vg-row" key={p.athleteId} onClick={()=>roster(p.athleteId)}>
            <i>{p.displayName?.[0]}</i><span><b>{p.displayName}</b><small>{formatDateValue(p.createdAt, fa, { dateStyle: 'medium' })}</small></span><em>{tr('برنامه‌ها','Programs')}</em>
          </button>)}
          {!r.lastFiveAthletes.length && <p className="vg-empty">{tr('اولین شاگرد را از بخش شاگردان اضافه کن.','Add your first athlete to get started.')}</p>}
        </section>
      </div>
    </>
  }}</Overview>
}
