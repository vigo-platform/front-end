import { formatPrice } from '../../../shared/utils/money'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { dateText } from '../../athlete-management/utils'
import { Icon } from '../../athlete-management/ui'
import type { CoachSubscription } from '../types/coach.types'
import { programLabel } from '../utils/program'
import { coachDisplayStatus, coachSubscriptionState, coachStatusTone } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'
import { SubscriptionEndDates } from './EndSubscriptionDialog'
import PlanIcon from './plans/PlanIcon'

export function AthleteShortcut({ athleteId, onOpen }: { athleteId?: number | null; onOpen?: (id:number)=>void }) {
  const { t } = useTranslation('athleteManagement')
  return athleteId && onOpen ? <button type="button" className="vg-sub-menu-action" onClick={() => onOpen(athleteId)}>
    <Icon name="user" size={16}/>{t('athleteProfile')}
  </button> : null
}

export function RecordHead({ programs = false }: { programs?: boolean }) {
  const { t } = useTranslation()
  return <div className="cr-grid cr-head" aria-hidden="true">
    <span>{t('athleteManagement:name')}</span>
    <span>{t(programs ? 'athleteManagement:delivery' : 'athleteManagement:subscriptionType')}</span>
    <span>{t('coachUi.deliveryQueue.subscriptionEnds')}</span>
    <span>{t('athleteManagement:status')}</span>
    <span>{t('athleteManagement:actions')}</span>
  </div>
}

export default function CoachRecord({ term: s, programs = false, actions, children }: {
  term: CoachSubscription; programs?: boolean; actions: ReactNode; children?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const [expanded, setExpanded] = useState(false)
  const detailId = useId()
  const locale = i18n.language
  const state = coachSubscriptionState(s)
  const status = state === 'ACTIVE' ? coachDisplayStatus(s) : state
  const early = state === 'EXPIRED' && s.end_reason === 'COACH_ENDED'
  const source = s.source === 'COACH_ASSIGNED' ? t('coachWorkspace.copy.subscriptionsCopy061')
    : s.source === 'SITE_PURCHASE' ? t('coachWorkspace.copy.subscriptionsCopy062') : '—'
  const amount = s.amount == null ? null : formatPrice(s.amount, s.currency || 'IRR', locale)
  const services = s.required_services ?? []
  const sent = services.filter(code => s.published_services?.includes(code)).length
  const revision = s.program_revision > 0 && <small>{t('coachWorkspace.copy.subscriptionsCopy066')}{s.program_revision.toLocaleString(locale)}</small>
  const end = dateText(s.ended_at ?? s.ends_at, locale)
  return <article className={programs ? 'vg-program-row' : 'vg-subscription-card'} data-state={state} data-status-tone={coachStatusTone(status)}>
    <div className="cr-grid cr-body">
      <div className="cr-person">
        <span className="cr-avatar" aria-hidden="true">{s.athlete_display_name?.[0] ?? '–'}</span>
        <div><h3><button type="button" aria-expanded={expanded} aria-controls={detailId} onClick={() => setExpanded(!expanded)}>
          <bdi>{s.athlete_display_name || t('athleteManagement:noName')}</bdi><PlanIcon name="down" size={14}/>
        </button></h3><span dir="auto" title={s.plan_title}>{s.plan_title}</span></div>
      </div>
      <div className="cr-type">
        {programs ? <>
          {services.length ? <span>{t('dynamicProgram.progress', { sent: sent.toLocaleString(locale), total: services.length.toLocaleString(locale) })}</span> : '—'}
          {revision}
        </> : <><span><Icon name={s.source === 'SITE_PURCHASE' ? 'globe' : 'user'} size={15}/>{source}</span>{amount && <small>{amount}</small>}</>}
      </div>
      <div className="cr-end"><small>{t('coachUi.deliveryQueue.subscriptionEnds')}</small>{end}</div>
      <div className="cr-state" title={state === 'ACTIVE' ? t('coachWorkspace.copy.subscriptionsCopy063') : undefined}>
        <CoachStatus status={status} endReason={s.end_reason} label={early ? t('athleteManagement:earlyEnd') : undefined}/>
      </div>
      <div className="cr-actions">{actions}</div>
    </div>
    <div className="cr-details" id={detailId} hidden={!expanded}>
      <div className="cr-meta">
        <strong dir="auto">{s.plan_title}</strong><bdi>#{s.subscription_id}</bdi>
        {state === 'ACTIVE' && status !== state && <CoachStatus status={state} label={t('coachWorkspace.copy.subscriptionsCopy063')}/>}
        {early && <CoachStatus status={state} endReason={s.end_reason}/>}
        <span>{dateText(s.starts_at, locale)} {t('coachWorkspace.copy.subscriptionsCopy064')} {end}</span>
        <span className={programs ? '' : 'cr-compact'}>{source}{amount && ' · ' + amount}</span>
        {programs ? <span className="cr-compact">{revision}</span> : revision}
      </div>
      <SubscriptionEndDates term={s}/>
      {services.length > 0 && <div className="cr-services">{services.map(code => {
        const ready = s.published_services?.includes(code)
        return <span key={code} data-ready={!!ready}>{ready && <PlanIcon name="check" size={14}/>}{programLabel(code,t)}</span>
      })}</div>}
    </div>
    {children}
  </article>
}
