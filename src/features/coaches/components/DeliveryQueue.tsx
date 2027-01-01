import PlanIcon from './plans/PlanIcon'
import ActionMenu from './ActionMenu'
import SelectionRail from '../../../shared/components/ui/SelectionRail'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import type { CoachSubscription } from '../types/coach.types'
import { coachProgramAction, coachSubscriptionState, coachDisplayStatus, isPendingProgram, isProgramDelivered, isLiveSubscription } from '../utils/subscription-access'
import CoachRecord, { AthleteShortcut, RecordHead } from './CoachRecord'
import { isPersianLanguage } from '../../../shared/utils/language'
import { asciiDigits } from '../../athlete-management/utils'

export default function DeliveryQueue({ items, disabled, onSelect, onOpenAthlete, onOpenHistory }: { onOpenHistory?: (id: number) => void; onOpenAthlete?: (id: number) => void; items: CoachSubscription[]; disabled: boolean; onSelect: (id: number) => void }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const locale=fa?'fa-IR':'en-US'
  const [params,setParams]=useSearchParams()
  const rawFilter=params.get('status')??'all'
  const filter=['pending','ready','delivered','closed'].includes(rawFilter)?rawFilter:'all'
  const search=params.get('q')??''
  const setParam=(key:string,value:string)=>setParams(old=>{const next=new URLSearchParams(old);if(value&&(key!=='status'||value!=='all'))next.set(key,value);else next.delete(key);return next},{replace:true,preventScrollReset:true})
  const pending = items.filter(isPendingProgram)
  const ready = pending.filter(s => isLiveSubscription(s) && s.can_send_program && coachDisplayStatus(s) !== 'WAITING_FOR_BASIC_INFO')
  const delivered = items.filter(s=>isLiveSubscription(s)&&isProgramDelivered(s))
  const closed=items.filter(s=>['EXPIRED','CANCELLED'].includes(coachSubscriptionState(s)))
  const shown = (filter === 'pending' ? pending : filter === 'ready' ? ready : filter === 'delivered' ? delivered : filter==='closed'?closed:items)
    .filter(s => `${s.athlete_display_name} ${s.plan_title} ${s.subscription_id}`.toLowerCase().includes(asciiDigits(search.trim()).toLowerCase()))
    .sort((a,b) => Number(isPendingProgram(b)) - Number(isPendingProgram(a)) || Number(b.can_send_program) - Number(a.can_send_program) || Date.parse(a.ends_at)-Date.parse(b.ends_at))
  return <section className="vg-program-queue vg-stack vg-page-enter">
    <div className="vg-history-heading"><h1>{t('coachWorkspace.pageNames.delivery')}</h1>
      <span className="vg-directory-count">{shown.length.toLocaleString(locale)} {t('coachUi.deliveryQueue.results')}</span>
    </div>
    <section className="cw-card vg-program-directory">

      <div className="vg-history-toolbar">
        <div className="cr-tabs" role="group" aria-label={t('coachWorkspace.pageNames.delivery')}><SelectionRail value={filter} mode="underline"/>{[['all',t('coachUi.deliveryQueue.all'),items.length],['pending',t('coachUi.deliveryQueue.pending'),pending.length],['ready',t('coachUi.deliveryQueue.readyToPrepare'),ready.length],['delivered',t('coachUi.deliveryQueue.delivered'),delivered.length],['closed',t('coachUi.deliveryQueue.closed'),closed.length]].map(([key,label,count])=><button type="button" key={key} aria-pressed={filter===key} disabled={disabled} onClick={()=>setParam('status',String(key))} data-status-tone={key}><span>{label}</span><strong>{Number(count).toLocaleString(locale)}</strong></button>)}</div>
        <label className="vg-history-search"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg><input type="search" value={search} disabled={disabled} onChange={e=>setParam('q',e.target.value)} aria-label={t('coachUi.deliveryQueue.searchAthleteOrPlan')} placeholder={t('coachUi.deliveryQueue.searchAthleteOrPlan')}/></label></div>
      <div className="vg-program-list" key={filter}>
        {!!shown.length && <RecordHead programs/>}
        {shown.map(s => {
          const athleteId = s.roster_athlete_id
          return <CoachRecord key={s.subscription_id} term={s} programs actions={<>
            <button type="button" disabled={disabled} onClick={()=>onSelect(s.subscription_id)} className="vg-sub-action is-primary">{coachProgramAction(s,t)}</button>
            {!!athleteId && onOpenAthlete && <ActionMenu label={t('coachUi.subscriptions.actions',{name:s.athlete_display_name})} disabled={disabled}>
              <AthleteShortcut athleteId={athleteId} onOpen={onOpenAthlete}/>
              {onOpenHistory && <button type="button" className="vg-sub-menu-action" onClick={()=>onOpenHistory(athleteId)}><PlanIcon name="clock" size={16}/><span>{t('coachWorkspace.copy.subscriptionsCopy069')}</span></button>}
            </ActionMenu>}
          </>}/>
        })}
        {!shown.length&&<div className="vg-empty vg-history-empty"><p>{t('coachUi.deliveryQueue.noMatchingPrograms')}</p>{search&&<button type="button" className="vg-text-link" onClick={()=>setParam('q','')}>{t('coachUi.deliveryQueue.clearSearch')}</button>}</div>}
      </div>
    </section>
  </section>
}
