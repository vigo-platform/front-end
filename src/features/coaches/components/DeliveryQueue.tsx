import SelectionRail from '../../../shared/components/ui/SelectionRail'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import type { CoachSubscription } from '../types/coach.types'
import { coachProgramAction, coachSubscriptionState, coachDisplayStatus, coachStatusTone, isPendingProgram, isProgramDelivered, isLiveSubscription } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'
import { isPersianLanguage } from '../../../shared/utils/language'
import { dateText } from '../../athlete-management/utils'

export default function DeliveryQueue({ items, disabled, onSelect }: { items: CoachSubscription[]; disabled: boolean; onSelect: (id: number) => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const locale=fa?'fa-IR':'en-US'
  const [params,setParams]=useSearchParams()
  const rawFilter=params.get('status')??'all'
  const filter=['pending','delivered','closed'].includes(rawFilter)?rawFilter:'all'
  const search=params.get('q')??''
  const setParam=(key:string,value:string)=>setParams(old=>{const next=new URLSearchParams(old);if(value&&(key!=='status'||value!=='all'))next.set(key,value);else next.delete(key);return next},{replace:true,preventScrollReset:true})
  const pending = items.filter(isPendingProgram)
  const ready = pending.filter(s => s.can_send_program)
  const delivered = items.filter(s=>isLiveSubscription(s)&&isProgramDelivered(s))
  const closed=items.filter(s=>['EXPIRED','CANCELLED'].includes(coachSubscriptionState(s)))
  const shown = (filter === 'pending' ? pending : filter === 'delivered' ? delivered : filter==='closed'?closed:items)
    .filter(s => `${s.athlete_display_name} ${s.plan_title} ${s.subscription_id}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => Number(isPendingProgram(b)) - Number(isPendingProgram(a)) || Number(b.can_send_program) - Number(a.can_send_program) || Date.parse(a.ends_at)-Date.parse(b.ends_at))
  return <section className="vg-program-queue vg-stack vg-page-enter">
    <div className="vg-program-summary">
      {[[t('coachUi.deliveryQueue.awaitingProgram'),pending.length,'pending'],[t('coachUi.deliveryQueue.readyToPrepare'),ready.length,'ready'],[t('coachUi.deliveryQueue.deliveredPrograms'),delivered.length,'delivered']].map(([label,count,tone])=><div key={String(tone)} data-status-tone={tone}><span>{label}</span><strong>{Number(count).toLocaleString(locale)}</strong><i aria-hidden="true"/></div>)}
    </div>
    <section className="cw-card vg-program-directory">
      <div className="vg-history-heading"><div><h2>{t('coachUi.deliveryQueue.athletesAndPrograms')}</h2><p>{t('coachUi.deliveryQueue.selectAnAthleteAndSubscription')}</p></div><span className="vg-directory-count">{shown.length.toLocaleString(locale)} {t('coachUi.deliveryQueue.results')}</span></div>
      <div className="vg-history-toolbar"><div className="vg-pills vg-filter-tabs" role="group" aria-label={t('coachWorkspace.pageNames.delivery')}><SelectionRail value={filter}/>{[['all',t('coachUi.deliveryQueue.all'),items.length],['pending',t('coachUi.deliveryQueue.pending'),pending.length],['delivered',t('coachUi.deliveryQueue.delivered'),delivered.length],['closed',t('coachUi.deliveryQueue.closed'),closed.length]].map(([key,label,count])=><button type="button" key={key} aria-pressed={filter===key} disabled={disabled} onClick={()=>setParam('status',String(key))}>{label} <small>{Number(count).toLocaleString(locale)}</small></button>)}</div><label className="vg-history-search"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg><input type="search" value={search} disabled={disabled} onChange={e=>setParam('q',e.target.value)} aria-label={t('coachUi.deliveryQueue.searchAthleteOrPlan')} placeholder={t('coachUi.deliveryQueue.searchAthleteOrPlan')}/></label></div>
      <div className="vg-program-list" key={filter}>
        {shown.map(s=>{
          const status=coachDisplayStatus(s)
          return <button type="button" key={s.subscription_id} disabled={disabled} onClick={()=>onSelect(s.subscription_id)} className="vg-program-row" data-status-tone={coachStatusTone(status)}>
            <span className="vg-athlete-avatar">{s.athlete_display_name?.[0]??'–'}</span>
            <span className="vg-program-person"><strong>{s.athlete_display_name}</strong><small>{s.plan_title} · <bdi>#{s.subscription_id}</bdi></small></span>
            <span className="vg-program-state"><CoachStatus status={status} endReason={s.end_reason}/>{s.program_revision>0&&<small>{t('coachUi.deliveryQueue.v')}{s.program_revision.toLocaleString(locale)}</small>}</span>
            <span className="vg-program-date"><small>{t('coachUi.deliveryQueue.subscriptionEnds')}</small><strong>{dateText(s.ends_at,locale)}</strong></span>
            <span className="vg-program-open">{coachProgramAction(s,t)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={fa?'m14 7-5 5 5 5':'m10 7 5 5-5 5'}/></svg></span>
          </button>
        })}
        {!shown.length&&<div className="vg-empty vg-history-empty"><p>{t('coachUi.deliveryQueue.noMatchingPrograms')}</p>{search&&<button type="button" className="vg-text-link" onClick={()=>setParam('q','')}>{t('coachUi.deliveryQueue.clearSearch')}</button>}</div>}
      </div>
    </section>
  </section>
}
