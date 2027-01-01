import { formatPrice } from '../../../shared/utils/money'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { dateText } from '../../athlete-management/utils'
import { Icon } from '../../athlete-management/ui'
import { ActionMenuIcon } from './ActionMenu'
import { subscriptionValidity } from '../../purchases/utils/subscription-workflow'
import type { CoachSubscription } from '../types/coach.types'
import { programLabel } from '../utils/program'
import { coachDisplayStatus, coachSubscriptionState, coachStatusTone } from '../utils/subscription-access'
import CoachStatus from './CoachStatus'
import { SubscriptionEndDates } from './EndSubscriptionDialog'
import PlanIcon from './plans/PlanIcon'

export function AthleteShortcut({ athleteId, onOpen }: { athleteId?: number | null; onOpen?: (id:number)=>void }) {
  const { t } = useTranslation('athleteManagement')
  return athleteId && onOpen ? <button type="button" className="vg-sub-menu-action" onClick={() => onOpen(athleteId)}>
    <ActionMenuIcon name="athlete"/><span>{t('athleteProfile')}</span>
  </button> : null
}

export function RecordHead({ programs = false }: { programs?: boolean }) {
  const { t } = useTranslation()
  return <div className="cr-grid cr-head" aria-hidden="true">
    <span>{t(programs ? 'athleteManagement:name' : 'coachUi.subscriptions.athleteAndPlan')}</span>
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
    : s.source === 'SITE_PURCHASE' ? t(programs ? 'coachWorkspace.copy.subscriptionsCopy062' : 'coachUi.subscriptions.onlinePurchase')
    : s.source === 'LEGACY' && !programs ? t('coachUi.subscriptions.legacySource') : '—'
  const amount = s.amount == null ? null : formatPrice(s.amount, s.currency || 'IRR', locale)
  const services = s.required_services ?? []
  const sent = services.filter(code => s.published_services?.includes(code)).length
  const revision = s.program_revision > 0 && <small>{t('coachWorkspace.copy.subscriptionsCopy066')}{s.program_revision.toLocaleString(locale)}</small>
  const end = dateText(s.ended_at ?? s.ends_at, locale)
  const validity = !programs && state === 'ACTIVE' ? subscriptionValidity({
    status: state,
    startsAt: s.starts_at, endsAt: s.ends_at, endReason: s.end_reason, endedAt: s.ended_at,
  }) : null
  const initials = s.athlete_display_name?.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('') || '–'
  return <article className={programs ? 'vg-program-row' : 'vg-subscription-card'} data-state={state} data-status-tone={coachStatusTone(status)}>
    <div className="cr-grid cr-body">
      <div className="cr-person">
        <span className="cr-avatar" aria-hidden="true">{programs ? s.athlete_display_name?.[0] ?? '–' : initials}</span>
        <div><h3><button type="button" aria-expanded={expanded} aria-controls={detailId} onClick={() => setExpanded(!expanded)}>
          <bdi>{s.athlete_display_name || t('athleteManagement:noName')}</bdi><PlanIcon name="down" size={14}/>
        </button></h3><span dir="auto" title={s.plan_title}>{s.plan_title}</span></div>
      </div>
      <div className="cr-type">
        {programs ? <>
          {services.length ? <span>{t('dynamicProgram.progress', { sent: sent.toLocaleString(locale), total: services.length.toLocaleString(locale) })}</span> : '—'}
          {revision}
        </> : <>
          <span className="cr-source" data-source={s.source}>
            <span className="cr-source-icon"><Icon name={s.source === 'SITE_PURCHASE' ? 'globe' : s.source === 'COACH_ASSIGNED' ? 'user' : 'clock'} size={16}/></span>
            <span>{source}</span>
          </span>
          {amount !== null && <small className="cr-amount">{amount}</small>}
        </>}
      </div>
      <div className="cr-end">
        <small>{t('coachUi.deliveryQueue.subscriptionEnds')}</small>
        <span className="cr-end-date">{end}</span>
        {validity && <div className="cr-validity" data-expiring={validity.remainingDays <= 7}>
          <span>{t('athleteSubscriptions.remainingDays', { count: validity.remainingDays, formattedCount: validity.remainingDays.toLocaleString(locale) })}</span>
          <progress max={100} value={validity.elapsed} aria-label={t('athleteSubscriptions.validityElapsed')}/>
        </div>}
      </div>
      <div className="cr-state" title={programs && state === 'ACTIVE' ? t('coachWorkspace.copy.subscriptionsCopy063') : undefined}>
        <CoachStatus status={status} endReason={s.end_reason} label={early ? t('athleteManagement:earlyEnd') : undefined} appearance={programs ? undefined : 'record'}/>
        {!programs && state === 'ACTIVE' && status !== state && <CoachStatus status={state} label={t('coachWorkspace.copy.subscriptionsCopy063')} appearance="secondary"/>}
      </div>
      <div className="cr-actions">{actions}</div>
    </div>
    <div className="cr-details" id={detailId} hidden={!expanded}>
      <div className="cr-meta">
        <strong dir="auto">{s.plan_title}</strong><bdi>#{s.subscription_id}</bdi>
        {programs && state === 'ACTIVE' && status !== state && <CoachStatus status={state} label={t('coachWorkspace.copy.subscriptionsCopy063')}/>}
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
