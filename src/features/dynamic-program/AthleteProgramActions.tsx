import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../shared/api/client'
import { Skeleton } from '../../shared/components/feedback'
import ProgramLoading from './ProgramLoading'
import { Button } from '../../shared/components/ui'
import { isPersianLanguage } from '../../shared/utils/language'
import { subscriptionFilesService } from '../storage/services/subscription-files.service'
import PrivateFileAction from '../storage/components/PrivateFileAction'
import { phaseDescription, subscriptionPath, type SubscriptionPhase } from '../purchases/utils/subscription-workflow'
import { dynamicProgramService } from './service'
import { deliveryIssue, type DeliveryIssue } from './errors'
import DeliveryIssues from './DeliveryIssues'
import { currentDelivery } from './model'
import { ServiceTabs, type ServiceTab } from './ProgramNavigation'
import { SnapshotSectionView } from './SnapshotView'
import type { AthleteDelivery } from './types'

interface Props {
  token: string; subscriptionId: number; revision?: number; requiredServices?: string[]
  phase: SubscriptionPhase; detailed: boolean; inlineProgram: boolean
}

export default function AthleteProgramActions({ token, subscriptionId, revision, requiredServices, phase, detailed, inlineProgram }: Props) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const serviceLabelId = useId()
  const location = useLocation()
  const navigate = useNavigate()
  const published = useRef<HTMLDivElement>(null)
  const picked = new URLSearchParams(location.search).get('service')
  function pick(service: string) {
    const panel = published.current
    const tabs = panel?.querySelector('.dp-service-tabs')
    // A long workout may have been scrolled well past the start of its meal plan.
    if (panel && tabs && tabs.getBoundingClientRect().top > panel.getBoundingClientRect().top + 2) {
      panel.scrollIntoView({ block: 'start', behavior: 'instant' })
    }
    const query = new URLSearchParams(location.search)
    query.set('service', service)
    navigate({ search: query.toString(), hash: location.hash }, { replace: true, preventScrollReset: true, state: location.state })
  }
  const [attempt, retry] = useState(0)
  const scope = JSON.stringify([token, subscriptionId, revision, attempt])
  const [state, setState] = useState<{ scope: string; deliveries?: AthleteDelivery[]; revision?: number; error?: DeliveryIssue }>()
  useEffect(() => {
    const controller = new AbortController()
    dynamicProgramService.athlete(token, subscriptionId, controller.signal).then(result => {
      if (!controller.signal.aborted) setState({ scope, deliveries: result.deliveries, revision: result.program_revision })
    }).catch(error => {
      if (controller.signal.aborted) return
      if (error instanceof ApiError && error.code === 'PROGRAM_NOT_ASSIGNED') setState({ scope, deliveries: [], revision: 0 })
      else setState({ scope, error: deliveryIssue('athlete',error) })
    })
    return () => controller.abort()
  }, [token, subscriptionId, scope])

  if (!state || state.scope !== scope) return <ProgramLoading className="w-full"><Skeleton className={detailed ? 'h-24 rounded-2xl' : 'h-10 rounded-xl'}/></ProgramLoading>
  if (state.error) return <div className="rounded-xl bg-danger-surface p-3 text-sm text-danger-fg flex flex-wrap items-center justify-between gap-2" role="alert"><DeliveryIssues issues={[state.error]}/><Button size="sm" variant="outline" onClick={() => retry(n => n + 1)}>{t('dynamicProgram.retry')}</Button></div>
  const deliveries = state.deliveries ?? []
  const revisionChanged=revision != null && state.revision != null && revision !== state.revision
  const revisionNotice=revisionChanged && <p role="status" className="rounded-xl bg-surface-muted p-3 text-xs leading-5 text-fg-secondary">{t('dynamicProgram.athleteRevisionChanged')}</p>
  const services = [...new Set([...(requiredServices ?? []), ...deliveries.map(d => d.service)])]
  const label = (service: string) => t('dynamicProgram.' + service, { defaultValue: t('dynamicProgram.PROGRAM') })
  const action = (delivery: AthleteDelivery, descriptionId?: string) => delivery.source === 'FILE'
    ? <PrivateFileAction descriptionId={descriptionId} label={detailed ? t('athleteSubscriptions.getFile') : label(delivery.service)} request={async () => {
      try { return await subscriptionFilesService.getProgramDownload(token, subscriptionId, delivery.service) }
      catch (error) {
        if (error instanceof ApiError && ['PROGRAM_SOURCE_NOT_FILE', 'PROGRAM_REVISION_CONFLICT', 'PROGRAM_NOT_ASSIGNED'].includes(error.code)) retry(v => v + 1)
        throw error
      }
    }}/>
    : inlineProgram && delivery.content ? <SnapshotSectionView kind={delivery.service} section={delivery.content}/>
      : <Link to={subscriptionPath(subscriptionId) + '?service=' + encodeURIComponent(delivery.service) + '#program-files'} className="inline-flex min-h-10 items-center rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-fg hover:bg-surface-muted">{t('dynamicProgram.show')} · {label(delivery.service)}</Link>

  const tabs: ServiceTab[] = services.map(service => {
    const delivery = currentDelivery(deliveries, service)
    return {
      service, tone: delivery ? 'done' : 'pending',
      detail: !delivery ? t('athleteSubscriptions.notPublished') : delivery.source === 'FILE' ? t('dynamicProgram.FILE')
        : t('dynamicProgram.revision', {number: delivery.program_revision.toLocaleString(fa ? 'fa-IR' : 'en-US')}),
    }
  })
  const active = services.find(service => service === picked) ?? services.find(service => currentDelivery(deliveries,service)) ?? services[0]
  return detailed ? <div className="dp-published-services" ref={published}>
    {revisionNotice}
    {!deliveries.length && <div role="status" className="rounded-xl bg-surface-muted p-3 text-sm text-fg-secondary">{phaseDescription(phase, t)}</div>}
    {inlineProgram && <ServiceTabs items={tabs} value={active} select={pick}/>}
    <div className={inlineProgram ? 'dp-service-content' : 'grid gap-3 sm:grid-cols-2'}>
      {services.map((service, index) => {
        const descriptionId = serviceLabelId + '-' + index
        const delivery = currentDelivery(deliveries, service)
        return <article className="dp-service-panel" hidden={inlineProgram && active !== service} key={service} aria-labelledby={descriptionId}>
          <div className={inlineProgram && delivery?.source === 'DYNAMIC' ? 'sr-only' : 'dp-publication-line'}>
            <h3 id={descriptionId}>{label(service)}</h3>
            {delivery ? <span>{t('athleteSubscriptions.published')} · {t('dynamicProgram.revision', { number: delivery.program_revision.toLocaleString(fa ? 'fa-IR' : 'en-US') })}</span>
              : <span>{t('athleteSubscriptions.notPublished')}</span>}
          </div>
          {delivery && action(delivery, descriptionId)}
        </article>
      })}
    </div>
  </div> : <div className="dp-service-actions">
    {revisionNotice}
    {!deliveries.length && <span role="status" className="text-xs leading-5 text-fg-muted">{phaseDescription(phase, t)}</span>}
    {deliveries.map(delivery => <div key={delivery.service + ':' + delivery.program_revision}>{action(delivery)}</div>)}
  </div>
}
