import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Brief, Overview } from '../../dashboard/components/Overview'
import type { AthleteNotification } from '../services/notification.service'
import SubscriptionFileActions from '../../purchases/components/SubscriptionFileActions'

export default function AthleteOverview({name, notifications, unread}: {name?: string | null; notifications: AthleteNotification[]; unread: number}) {
  const { i18n } = useTranslation()
  const fa = i18n.dir() === 'rtl'
  const tr = (f:string,e:string) => fa ? f : e
  const locale = fa ? 'fa-IR' : 'en-US'
  return <Overview role="athlete" sample={{
    statistics:{activeSubscriptions:2,expiringSubscriptions:1}, actionRequired:{pendingAssessments:0,pendingPrograms:1},
    recentActivity:{lastFivePrograms:[{subscriptionId:8401,coachDisplayName:tr('آرمان صالحی','Arman'),planId:401,planTitle:tr('برنامه استقامت و قدرت','Strength & conditioning'),programRevision:3,programAssignedAt:new Date().toISOString(),endsAt:'2099-01-01',publishedServices:['WORKOUT','NUTRITION'],sharedFileAvailable:true}]},
  }}>{({statistics:s,actionRequired:a,recentActivity}) => <>
    <Brief title={tr('سلام، ','Welcome, ') + (name?.split(' ')[0] || tr('ورزشکار','Athlete'))}
      subtitle={a.pendingAssessments ? tr('برای شروع برنامه، ارزیابی اشتراکت را تکمیل کن.','Complete your assessment to start your program.') : s.activeSubscriptions ? tr('برنامه‌ها و فایل‌های هر مربی را اینجا دنبال کن.','Keep track of programs from your coaches.') : tr('برای شروع، مربی و پلن مناسب خودت را پیدا کن.','Find your coach to get started.')}
      focus={[tr('اشتراک فعال','Active plans'),s.activeSubscriptions]}
      actions={<><Link to={a.pendingAssessments ? 'subscriptions' : s.activeSubscriptions ? 'files' : 'coaches'}>{a.pendingAssessments ? tr('تکمیل ارزیابی','Assessments') : s.activeSubscriptions ? tr('فایل‌های من','My files') : tr('انتخاب مربی','Find a coach')}</Link>
        <Link to={a.pendingAssessments ? 'files' : 'subscriptions'}>{a.pendingAssessments ? tr('فایل‌های من','My files') : tr('اشتراک‌ها','Subscriptions')}</Link></>}
      metrics={[[tr('ارزیابی باقی‌مانده','Assessments due'),a.pendingAssessments],[tr('در انتظار برنامه','Awaiting program'),a.pendingPrograms],[tr('پایان در ۷ روز آینده','Expiring in 7 days'),s.expiringSubscriptions],[tr('اعلان خوانده‌نشده','Unread notifications'),unread]]}/>
    <div className="vg-columns">
      <section className="vg-panel">
        <header><h2>{tr('آخرین برنامه‌ها','Latest programs')}</h2><Link to="files">{tr('همه فایل‌ها','All files')}</Link></header>
        {recentActivity.lastFivePrograms.map(p => <article className="vg-row" key={p.subscriptionId}>
          <div className="min-w-0 space-y-3">
            <div><b>{p.planTitle}</b><small>{p.coachDisplayName} · {tr('نسخه ','Revision ')}{p.programRevision.toLocaleString(locale)} · {new Date(p.programAssignedAt).toLocaleDateString(locale)}</small></div>
            <SubscriptionFileActions subscription={{...p,status:'ACTIVE'}}/>
          </div>
        </article>)}
        {!recentActivity.lastFivePrograms.length && <p className="vg-empty">{tr('بعد از تحویل مربی، فایل‌های هر برنامه اینجا نمایش داده می‌شوند.','Programs will appear here after delivery.')}</p>}
      </section>
      <section className="vg-panel"><header><h2>{tr('اعلان‌های اخیر','Notifications')}</h2><Link to="notifications">{tr('مشاهده همه','View all')}</Link></header>
        {notifications.slice(0,3).map(n => <article className="vg-row" key={n.id}><span><b>{n.title}</b><small>{n.body}</small></span></article>)}
        {!notifications.length && <p className="vg-empty">{tr('اعلانی ندارید.','No notifications.')}</p>}
      </section>
    </div>
  </>}</Overview>
}
