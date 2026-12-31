import SelectionRail from '../../shared/components/ui/SelectionRail'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import AnimatedDisclosure from '../coaches/components/AnimatedDisclosure'
import PrivateFileAction from '../storage/components/PrivateFileAction'
import { subscriptionFilesService } from '../storage/services/subscription-files.service'
import { Button } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import ProgramLoading from './ProgramLoading'
import { isPersianLanguage } from '../../shared/utils/language'
import { formatDateValue } from '../../shared/utils/date'
import { dynamicProgramService } from './service'
import { deliveryIssue, type DeliveryIssue } from './errors'
import DeliveryIssues from './DeliveryIssues'
import { SnapshotSectionView, SnapshotView } from './SnapshotView'
import type { RevisionDetail, RevisionList, ServiceDelivery } from './types'

function RevisionContent({ token, subscriptionId, revision, canDownload, service }: { token: string; subscriptionId: number; revision: number; canDownload: boolean; service?: string }) {
  const { t } = useTranslation()
  const fileLabelId = useId()
  const [attempt, retry] = useState(0)
  const scope = JSON.stringify([token, subscriptionId, revision, attempt])
  const [state, setState] = useState<{ scope: string; data?: RevisionDetail; error?: DeliveryIssue }>()
  useEffect(() => {
    const controller = new AbortController()
    dynamicProgramService.revision(token, subscriptionId, revision, controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ scope, data })
    }).catch(error => { if (!controller.signal.aborted) setState({ scope, error: deliveryIssue('history',error) }) })
    return () => controller.abort()
  }, [token, subscriptionId, revision, scope])
  if (!state || state.scope !== scope) return <ProgramLoading label="loadingRevision"><Skeleton className="h-24 rounded-xl"/></ProgramLoading>
  if (state.error) return <div className="vg-error vg-line" role="alert"><DeliveryIssues issues={[state.error]}/><Button size="sm" variant="outline" onClick={() => retry(n => n + 1)}>{t('dynamicProgram.retry')}</Button></div>
  const data = state.data!
  if(service){
    const section=data.source==='DYNAMIC'&&(service==='WORKOUT'?data.content?.workout:service==='NUTRITION'?data.content?.nutrition:service==='SUPPLEMENT'?data.content?.supplement:undefined)
    return section ? <SnapshotSectionView kind={service} section={section}/> : <div className="vg-error vg-line" role="alert">{t('dynamicProgram.loadError')}<Button size="sm" variant="outline" onClick={()=>retry(n=>n+1)}>{t('dynamicProgram.retry')}</Button></div>
  }
  return data.source === 'DYNAMIC' && data.content ? <SnapshotView snapshot={data.content}/> : <div className="vg-stack">{data.files.map((file, index) => <div className="vg-line" key={file.service + ':' + file.file_id}><b id={fileLabelId + '-' + index}>{t('dynamicProgram.' + file.service, { defaultValue: t('dynamicProgram.PROGRAM') })}</b>{canDownload && <PrivateFileAction descriptionId={fileLabelId + '-' + index} label={t('dynamicProgram.download')} request={()=>subscriptionFilesService.preview(token, subscriptionId, file.file_id)}/>}</div>)}</div>
}
function HistoryContent({ token, subscriptionId, revision, canDownload }: { token: string; subscriptionId: number; revision: number; canDownload: boolean }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [attempt, retry] = useState(0)
  const scope = JSON.stringify([token, subscriptionId, revision, attempt])
  const [state, setState] = useState<{ scope: string; data?: RevisionList; error?: DeliveryIssue }>()
  const [selected, setSelected] = useState<number>()
  const id = useId()
  useEffect(() => {
    const controller = new AbortController()
    dynamicProgramService.revisions(token, subscriptionId, controller.signal).then(data => { if (!controller.signal.aborted) setState({ scope, data }) })
      .catch(error => { if (!controller.signal.aborted) setState({ scope, error: deliveryIssue('history',error) }) })
    return () => controller.abort()
  }, [token, subscriptionId, revision, scope])
  if (!state || state.scope !== scope) return <ProgramLoading label="loadingHistory"><Skeleton className="h-20 rounded-xl"/></ProgramLoading>
  if (state.error) return <div className="vg-error vg-line" role="alert"><DeliveryIssues issues={[state.error]}/><Button size="sm" variant="outline" onClick={() => retry(n => n + 1)}>{t('dynamicProgram.retry')}</Button></div>
  return <div className="vg-stack">{state.data?.items.length ? state.data.items.map(item => <article key={item.revision} className="vg-inset vg-stack">
    <div className="vg-line"><div><b id={id + '-revision-' + item.revision}>{t('dynamicProgram.revision', { number: item.revision.toLocaleString(fa ? 'fa-IR' : 'en-US') })} · {t('dynamicProgram.' + item.source)}</b><p>{formatDateValue(item.published_at, fa, { dateStyle: 'medium', timeStyle: 'short' })} · {item.kinds.map(kind => t('dynamicProgram.' + kind, { defaultValue: t('dynamicProgram.PROGRAM') })).join(fa ? '، ' : ', ')}</p></div>
      <Button variant="outline" size="sm" aria-expanded={selected === item.revision} aria-controls={id + item.revision} aria-describedby={id + '-revision-' + item.revision} onClick={() => setSelected(value => value === item.revision ? undefined : item.revision)}>{t('dynamicProgram.viewRevision')}</Button></div>
    <AnimatedDisclosure id={id + item.revision} open={selected === item.revision}><RevisionContent token={token} subscriptionId={subscriptionId} revision={item.revision} canDownload={canDownload}/></AnimatedDisclosure>
  </article>) : <p role="status">{t('dynamicProgram.noHistory')}</p>}</div>
}
export default function RevisionHistory({ token, subscriptionId, revision, canDownload }: { token: string; subscriptionId: number; revision: number; canDownload: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const id = useId()
  return <section className="cw-card vg-program-version-history">
    <button type="button" className="vg-version-history-trigger" aria-expanded={open} aria-controls={id} onClick={() => setOpen(v => !v)}><b>{t('dynamicProgram.history')}</b><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    <AnimatedDisclosure open={open} id={id}><div className="pt-3"><HistoryContent token={token} subscriptionId={subscriptionId} revision={revision} canDownload={canDownload}/></div></AnimatedDisclosure>
  </section>
}

/** A service can remain on an older revision after another service is updated. */
export function CurrentStructuredProgram({ token, subscriptionId, deliveries }: {token:string; subscriptionId:number; deliveries:ServiceDelivery[]}) {
  const {t,i18n}=useTranslation()
  const fa=isPersianLanguage(i18n)
  const [selected,setSelected]=useState<string>()
  const rows=deliveries.filter(row=>row.source==='DYNAMIC'&&['WORKOUT','NUTRITION','SUPPLEMENT'].includes(row.service))
  const active=rows.find(row=>row.service===selected)??rows[0]
  if(!active)return null
  return <section className="cw-card vg-stack dp-current-program">
    <div className="vg-line"><h2>{t('dynamicProgram.current')}</h2><span className="vg-status is-ready">{t('dynamicProgram.revision',{number:active.program_revision.toLocaleString(fa?'fa-IR':'en-US')})}</span></div>
    <div className="vg-pills dp-editor-tabs" role="group" aria-label={t('dynamicProgram.selectService')}><SelectionRail value={active.service}/>{rows.map(row=><button type="button" key={row.service} aria-pressed={row.service===active.service} onClick={()=>setSelected(row.service)}>{t('dynamicProgram.'+row.service)}</button>)}</div>
    <RevisionContent token={token} subscriptionId={subscriptionId} revision={active.program_revision} service={active.service} canDownload={false}/>
  </section>
}
