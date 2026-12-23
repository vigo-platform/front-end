import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import type { CoachSubscription } from '../types/coach.types'
import { coachProgramAction, coachSubscriptionState, coachDisplayStatus, coachStatusTone, isPendingProgram, isProgramDelivered } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'
import { isPersianLanguage } from '../../../shared/utils/language'
import { dateText } from '../../athlete-management/utils'

export default function DeliveryQueue({ items, disabled, onSelect }: { items: CoachSubscription[]; disabled: boolean; onSelect: (id: number) => void }) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const locale=fa?'fa-IR':'en-US'
  const tr = (f: string, e: string) => fa ? f : e
  const [params,setParams]=useSearchParams()
  const rawFilter=params.get('status')??'all'
  const filter=['pending','delivered','closed'].includes(rawFilter)?rawFilter:'all'
  const search=params.get('q')??''
  const setParam=(key:string,value:string)=>setParams(old=>{const next=new URLSearchParams(old);if(value&&(key!=='status'||value!=='all'))next.set(key,value);else next.delete(key);return next},{replace:true,preventScrollReset:true})
  const pending = items.filter(isPendingProgram)
  const ready = pending.filter(s => s.can_send_program)
  const delivered = items.filter(isProgramDelivered)
  const closed=items.filter(s=>['EXPIRED','CANCELLED'].includes(coachSubscriptionState(s)))
  const shown = (filter === 'pending' ? pending : filter === 'delivered' ? delivered : filter==='closed'?closed:items)
    .filter(s => `${s.athlete_display_name} ${s.plan_title} ${s.subscription_id}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => Number(isPendingProgram(b)) - Number(isPendingProgram(a)) || Number(b.can_send_program) - Number(a.can_send_program) || Date.parse(a.ends_at)-Date.parse(b.ends_at))
  return <section className="vg-program-queue vg-stack vg-page-enter">
    <div className="vg-program-summary">
      {[[tr('در انتظار برنامه','Awaiting program'),pending.length,'pending'],[tr('قابل آماده‌سازی','Ready to prepare'),ready.length,'ready'],[tr('برنامه تحویل‌شده','Delivered programs'),delivered.length,'delivered']].map(([label,count,tone])=><div key={String(tone)} data-status-tone={tone}><span>{label}</span><strong>{Number(count).toLocaleString(locale)}</strong><i aria-hidden="true"/></div>)}
    </div>
    <section className="cw-card vg-program-directory">
      <div className="vg-history-heading"><div><h2>{tr('فهرست ورزشکاران و برنامه‌ها','Athletes and programs')}</h2><p>{tr('ورزشکار و اشتراک موردنظر را انتخاب کنید.','Select an athlete and subscription.')}</p></div><span className="vg-directory-count">{shown.length.toLocaleString(locale)} {tr('مورد','results')}</span></div>
      <div className="vg-history-toolbar"><div className="vg-pills vg-filter-tabs">{[['all',tr('همه','All'),items.length],['pending',tr('در انتظار','Pending'),pending.length],['delivered',tr('تحویل‌شده','Delivered'),delivered.length],['closed',tr('پایان‌یافته','Closed'),closed.length]].map(([key,label,count])=><button type="button" key={key} aria-pressed={filter===key} disabled={disabled} onClick={()=>setParam('status',String(key))}>{label} <small>{Number(count).toLocaleString(locale)}</small></button>)}</div><label className="vg-history-search"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg><input type="search" value={search} disabled={disabled} onChange={e=>setParam('q',e.target.value)} aria-label={tr('جستجوی ورزشکار یا پلن','Search athlete or plan')} placeholder={tr('جستجوی ورزشکار یا پلن','Search athlete or plan')}/></label></div>
      <div className="vg-program-list" key={filter}>
        {shown.map(s=>{
          const status=coachDisplayStatus(s)
          return <button type="button" key={s.subscription_id} disabled={disabled} onClick={()=>onSelect(s.subscription_id)} className="vg-program-row" data-status-tone={coachStatusTone(status)}>
            <span className="vg-athlete-avatar">{s.athlete_display_name?.[0]??'–'}</span>
            <span className="vg-program-person"><strong>{s.athlete_display_name}</strong><small>{s.plan_title} · <bdi>#{s.subscription_id}</bdi></small></span>
            <span className="vg-program-state"><CoachStatus status={status} fa={fa}/>{s.program_revision>0&&<small>{tr('نسخه ','v')}{s.program_revision.toLocaleString(locale)}</small>}</span>
            <span className="vg-program-date"><small>{tr('پایان اشتراک','Subscription ends')}</small><strong>{dateText(s.ends_at,locale)}</strong></span>
            <span className="vg-program-open">{coachProgramAction(s,fa)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={fa?'m14 7-5 5 5 5':'m10 7 5 5-5 5'}/></svg></span>
          </button>
        })}
        {!shown.length&&<div className="vg-empty vg-history-empty"><p>{tr('برنامه‌ای در این فهرست نیست.','No matching programs.')}</p>{search&&<button type="button" className="vg-text-link" onClick={()=>setParam('q','')}>{tr('پاک کردن جستجو','Clear search')}</button>}</div>}
      </div>
    </section>
  </section>
}
