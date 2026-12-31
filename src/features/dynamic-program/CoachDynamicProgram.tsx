import SelectionRail from '../../shared/components/ui/SelectionRail'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../shared/api/client'
import { Button } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import ProgramLoading from './ProgramLoading'
import { isPersianLanguage } from '../../shared/utils/language'
import { dynamicProgramService as api } from './service'
import { deliveryIssue, dynamicError, needsReload, writeOutcomeUncertain, type DeliveryIssue } from './errors'
import DeliveryIssues from './DeliveryIssues'
import { assessmentForDraft, publicationKinds, draftMatchesOverview, emptyDraft, programNumber, sameProgramKinds, sameProgramOverview, savePayload, sectionKey, structuredPublishScope, validationIssues, type DeliveryMethod } from './model'
import { IssueContext } from './issue-context'
import { identifyDraft } from './editor-identity'
import { issueKind, issueLocation, mergeIssues, reconcileServerIssues, validateEditableDraft } from './editor-validation'
import { editorLocation, type EditorLocation } from './editor-navigation'
import { recoveryMatches, type DraftRecoveryStore, type RecoverableDraft } from './draft-recovery'
import { NutritionEditor, SupplementEditor, WorkoutEditor } from './Editors'
import { DraftSummaryView } from './SnapshotView'
import DraftPreview from './DraftPreview'
import type { DraftDocument, DraftSummary, DraftView, ProgramIssue, ProgramKind, ProgramOverview } from './types'

interface Model { overview: ProgramOverview; draft: DraftView }
type Props = {
  token: string; subscriptionId: number; deliveryRevision: number; editable: boolean; deliveryReady: boolean; deliveryOverview?: ProgramOverview; externalBusy: boolean; recovery?: DraftRecoveryStore
  methods: Partial<Record<ProgramKind,DeliveryMethod>>; selectedKinds: ProgramKind[]; activeKind?: ProgramKind
  onSelectKind: (kind:ProgramKind) => void; onRequestKind: (kind:ProgramKind) => void
  onBegin: () => boolean; onEnd: () => void; onDirtyChange: (dirty: boolean) => void; onRefresh: (overview?: ProgramOverview) => Promise<ProgramOverview>
}

export default function CoachDynamicProgram({ token, subscriptionId, deliveryRevision, editable, deliveryReady, deliveryOverview, externalBusy, recovery, methods, selectedKinds, activeKind, onSelectKind, onRequestKind, onBegin, onEnd, onDirtyChange, onRefresh }: Props) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [model, setModel] = useState<Model>()
  const [content, setContent] = useState<DraftDocument>(emptyDraft)
  const [assessment, setAssessment] = useState<number | null>(null)
  const [summary, setSummary] = useState<DraftSummary>()
  const [busy, setBusy] = useState<'save' | 'publish' | 'assessment' | 'delivery' | 'reload' | ''>('')
  const [dirty, setDirty] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [diagnostic,setDiagnostic] = useState<DeliveryIssue>()
  const [notice, setNotice] = useState('')
  const [serverIssues, setServerIssues] = useState<ProgramIssue[]>([])
  const [validated, setValidated] = useState(false)
  const [focusRequest, setFocusRequest] = useState<{ path: string; target?: EditorLocation }>()
  const focused = useRef<typeof focusRequest>(undefined)
  const [workoutDay,setWorkoutDay] = useState<number>()
  const [nutritionDay,setNutritionDay] = useState<number>()
  const [mealIndex,setMealIndex] = useState(0)
  const errorSummary = useRef<HTMLDivElement>(null)
  const noticeRef = useRef<HTMLElement>(null)
  const mutationOpener = useRef<HTMLElement | null>(null)
  const tabErrorId = useId()
  const publishHintId = useId()
  const [recoveryCandidate, setRecoveryCandidate] = useState<RecoverableDraft>()
  const mounted = useRef(false)
  const lock = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const changeDirty = (value: boolean) => { setDirty(value); onDirtyChange(value) }

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([api.overview(token, subscriptionId, controller.signal), api.draft(token, subscriptionId, controller.signal)]).then(([overview, draft]) => {
      if (controller.signal.aborted) return
      setModel({ overview, draft }); setRecoveryCandidate(recovery?.get(subscriptionId)); setContent(identifyDraft(draft.content ?? emptyDraft())); setAssessment(draft.draft_version === 0 ? assessmentForDraft(overview, null) : draft.assessment_revision)
      const consistent = draftMatchesOverview(draft, overview)
      setStale(!consistent); setError(consistent ? '' : 'dynamicProgram.conflict'); setDiagnostic(undefined); setServerIssues([]); setValidated(false); setSummary(undefined)
    }).catch(e => { if (!controller.signal.aborted) { setError(dynamicError(e, 'loadError')); setDiagnostic(deliveryIssue('programAction',e)) } })
    return () => controller.abort()
  }, [token, subscriptionId, recovery])

  const allowed = model?.draft.allowed_kinds ?? []
  const visibleKinds = selectedKinds.filter(kind=>allowed.includes(kind))
  const active = activeKind && visibleKinds.includes(activeKind) ? activeKind : visibleKinds[0]
  const localIssues = validated ? validateEditableDraft(content, allowed) : []
  const issues = mergeIssues(localIssues, serverIssues)
  const canEdit = !recoveryCandidate && editable && model?.overview.subscription_status === 'ACTIVE' && !stale && !busy && !externalBusy && deliveryReady
  const revisionMismatch=!!model && model.overview.delivery.program_revision !== deliveryRevision
  const deliveryMismatch = revisionMismatch || !!model && !!deliveryOverview && !sameProgramOverview(model.overview,deliveryOverview)
  const canWrite = canEdit && !deliveryMismatch
  const {publishable,fileDraftKinds} = structuredPublishScope(content,allowed,methods)
  const version = model?.draft.draft_version ?? 0
  const currentAssessment = model?.overview.assessment.available ? model.overview.assessment.revision : null
  const assessmentMismatch = assessment != null && assessment !== currentAssessment
  const selectedForPublish = model ? publicationKinds(model.overview,publishable.filter(kind=>selectedKinds.includes(kind))) : []
  const canPublish = !!model && !assessmentMismatch && !deliveryMismatch && !dirty && !issues.length && selectedForPublish.length > 0

  function jumpToIssue(path: string) {
    const kind = issueKind(path)
    if (kind && allowed.includes(kind)) onRequestKind(kind)
    const target = editorLocation(content,path)
    if(target?.kind==='WORKOUT' && target.dayNumber!=null) setWorkoutDay(target.dayNumber)
    if(target?.kind==='NUTRITION' && target.dayNumber!=null) setNutritionDay(target.dayNumber)
    if(target?.mealIndex!=null) setMealIndex(target.mealIndex)
    setFocusRequest({ path,target })
  }
  useEffect(() => {
    if (!focusRequest || focused.current === focusRequest || busy) return
    focused.current = focusRequest
    if (focusRequest.target && canEdit && active === focusRequest.target.kind) return
    errorSummary.current?.focus()
  }, [focusRequest, active, busy, canEdit])

  // Loading buttons disable themselves during a mutation. If that takes focus
  // away, return it to the result message (never steal it from a new target).
  useEffect(() => {
    if (busy || !mutationOpener.current || !error && !notice) return
    const opener = mutationOpener.current
    mutationOpener.current = null
    if (document.activeElement !== opener && document.activeElement !== document.body) return
    if (error) errorSummary.current?.focus()
    else noticeRef.current?.focus()
  }, [busy, error, notice])

  function trackLocal(next: DraftDocument, revision: number | null) {
    if (!model) return
    const baseAssessment = version === 0 ? assessmentForDraft(model.overview, null) : model.draft.assessment_revision
    const changed = JSON.stringify(savePayload(next, allowed, version, revision)) !== JSON.stringify(savePayload(model.draft.content ?? emptyDraft(), allowed, version, baseAssessment))
    changeDirty(changed)
    if (changed) recovery?.keep(subscriptionId, { draftVersion: version, allowed: [...allowed], assessment: revision, content: next })
    else recovery?.discard(subscriptionId)
  }

  function restoreLocal() {
    if (!recoveryCandidate || !model || stale || !editable || externalBusy || !deliveryReady || model.overview.subscription_status !== 'ACTIVE' || !recoveryMatches(recoveryCandidate, version, allowed)) return
    setContent(identifyDraft(recoveryCandidate.content)); setAssessment(recoveryCandidate.assessment)
    trackLocal(recoveryCandidate.content, recoveryCandidate.assessment)
    setRecoveryCandidate(undefined); setNotice('recoveryRestored')
  }
  function discardLocal() {
    if (window.confirm(t('dynamicProgram.discardRecoveryConfirm'))) { recovery?.discard(subscriptionId); setRecoveryCandidate(undefined) }
  }

  function update(patch: Partial<DraftDocument>, kind: ProgramKind) {
    const next = identifyDraft({ ...content, ...patch })
    setContent(next); trackLocal(next, assessment); setSummary(undefined); setNotice('')
    // Retain errors from other sections and remap unavailable catalog IDs to their row.
    setServerIssues(old => reconcileServerIssues(old, content, next, kind))
    if (!stale) {setError('');setDiagnostic(undefined)}
  }

  async function reload() {
    if (busy || externalBusy || lock.current || (dirty && !window.confirm(t('dynamicProgram.confirmReload'))) || !onBegin()) return
    lock.current=true;setBusy('reload');setError('');setDiagnostic(undefined);setNotice('')
    try {
      const [overview,draft]=await Promise.all([api.overview(token,subscriptionId),api.draft(token,subscriptionId)])
      if(!mounted.current)return
      if(!draftMatchesOverview(draft,overview)){setStale(true);setError('dynamicProgram.conflict');return}
      // Only discard local edits after both reads and the parent refresh succeed.
      await onRefresh(overview)
      if(!mounted.current)return
      if(dirty)recovery?.discard(subscriptionId)
      changeDirty(false);setModel({overview,draft});setContent(identifyDraft(draft.content??emptyDraft()))
      setAssessment(draft.draft_version===0?assessmentForDraft(overview,null):draft.assessment_revision)
      setRecoveryCandidate(recovery?.get(subscriptionId));setSummary(undefined);setServerIssues([]);setValidated(false);setStale(false);setFocusRequest(undefined)
    } catch(e) {if(mounted.current){setStale(true);setError(dynamicError(e,'loadError'));setDiagnostic(deliveryIssue('programAction',e))}}
    finally {lock.current=false;if(mounted.current)setBusy('');onEnd()}
  }

  function fail(e: unknown, fallback: 'saveError' | 'publishError') {
    setDiagnostic(deliveryIssue('programAction',e))
    const uncertain = writeOutcomeUncertain(e)
    setError(uncertain ? 'dynamicProgram.writeUnverified' : dynamicError(e, fallback))
    if (uncertain || needsReload(e)) setStale(true)
    if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') {
      const found = validationIssues(e.data); setServerIssues(found); setValidated(true)
      if (found[0]) jumpToIssue(found[0].path)
    }
  }

  async function refreshAssessment() {
    if (!model || lock.current || externalBusy || !onBegin()) return
    mutationOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    lock.current = true; setBusy('assessment'); setDiagnostic(undefined)
    try {
      const [overview, draft] = await Promise.all([api.overview(token, subscriptionId), api.draft(token, subscriptionId)])
      if (!mounted.current) return
      const sameDraft = draftMatchesOverview(draft, overview) && draft.draft_version === version && sameProgramKinds(draft.allowed_kinds, allowed)
      if (!sameDraft) { setStale(true); setError('dynamicProgram.conflict'); return }
      // Never replace edits or change the linked evaluation automatically.
      await onRefresh(overview)
      if(!mounted.current)return
      setModel({ overview, draft }); setStale(false)
      setError('dynamicProgram.assessmentNeedsReview')
    } catch(e) { if (mounted.current) { setStale(true); setError('dynamicProgram.assessmentRefreshError'); setDiagnostic(deliveryIssue('programAction',e)) } }
    finally { lock.current = false; if (mounted.current) setBusy(''); onEnd() }
  }

  async function refreshDelivery() {
    if (!model || lock.current || externalBusy || stale || !onBegin()) return
    mutationOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    lock.current=true;setBusy('delivery');setError('');setDiagnostic(undefined);setNotice('')
    try {
      const [overview,draft]=await Promise.all([api.overview(token,subscriptionId),api.draft(token,subscriptionId)])
      if(!mounted.current)return
      const sameDraft=draftMatchesOverview(draft,overview) && draft.draft_version===version && sameProgramKinds(draft.allowed_kinds,allowed)
      if(!sameDraft){setStale(true);setError('dynamicProgram.conflict');return}
      // A file publication changes the shared delivery revision, not this draft.
      // Keep local edits and the explicitly selected assessment untouched.
      await onRefresh(overview)
      if(!mounted.current)return
      setModel({overview,draft});setStale(false);setNotice('deliveryRefreshed')
    } catch(e) {if(mounted.current){setError('dynamicProgram.deliveryRefreshError');setDiagnostic(deliveryIssue('programAction',e))}}
    finally {lock.current=false;if(mounted.current)setBusy('');onEnd()}
  }

  function clearStructuredSection(kind:ProgramKind) {
    if (!canEdit || !window.confirm(t('dynamicProgram.confirmRemoveStructured',{service:t('dynamicProgram.'+kind)}))) return
    if (kind==='WORKOUT') update({workout:null},kind)
    else if (kind==='NUTRITION') update({nutrition:null},kind)
    else update({supplement:null},kind)
  }

  async function mutate(action: 'save' | 'publish') {
    if (lock.current || !model || !canWrite) return
    if (action === 'publish' && (!canPublish || !window.confirm(t('dynamicProgram.confirmPublish', { services: selectedForPublish.map(kind => t('dynamicProgram.' + kind)).join(fa ? '، ' : ', ') })))) return
    if (action === 'save') {
      if (assessmentMismatch) { setError('dynamicProgram.assessmentNeedsReview'); return }
      const found = validateEditableDraft(content, allowed)
      setValidated(true)
      if (found.length) { setError('dynamicProgram.validation'); jumpToIssue(found[0].path); return }
    }
    mutationOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if(!onBegin()) return
    lock.current = true; setBusy(action); setError(''); setDiagnostic(undefined); setNotice(''); setServerIssues([])
    try {
      let confirmedDraft = model.draft
      if (action === 'save') {
        const saved = await api.save(token, subscriptionId, savePayload(content, allowed, version, assessment))
        recovery?.discard(subscriptionId)
        if (!mounted.current) return
        confirmedDraft = saved
        setContent(identifyDraft(saved.content ?? emptyDraft(), content)); setValidated(false); setAssessment(saved.assessment_revision); setSummary(saved.summary); changeDirty(false)
        setModel(old => old ? { ...old, draft: saved, overview: { ...old.overview, draft: { exists: true, draft_version: saved.draft_version, updated_at: saved.updated_at, has_unpublished_changes: true } } } : old)
        setNotice('saved')
      } else {
        const published = await api.publish(token, subscriptionId, model.overview.delivery.program_revision, version, { kinds: selectedForPublish, assessment_revision: model.draft.assessment_revision })
        if (!mounted.current) return
        setNotice('published')
        setModel(old => old ? { ...old, overview: { ...old.overview, delivery: { ...old.overview.delivery, program_revision: published.program_revision, source: 'DYNAMIC',
          services: [...old.overview.delivery.services.filter(d => !published.kinds.some(kind => kind === d.service)), ...published.kinds.map(service => ({ service, source: 'DYNAMIC' as const, program_revision: published.program_revision, published_at: published.published_at }))] }, draft: { ...old.overview.draft, unpublished_kinds: old.overview.draft.unpublished_kinds?.filter(kind=>!published.kinds.includes(kind)), has_unpublished_changes: old.overview.draft.unpublished_kinds?.some(kind=>!published.kinds.includes(kind)) ?? false } } } : old)
      }
      // A committed write must never be reported as failed solely because refetch failed.
      try {
        const overview = await onRefresh()
        if (!mounted.current) return
        setModel(old => old ? { ...old, overview } : old)
        if (!draftMatchesOverview(confirmedDraft, overview)) { setStale(true); setError('dynamicProgram.conflict') }
      } catch (e) { if (mounted.current) { setStale(true); setError(dynamicError(e, 'loadError')); setDiagnostic(deliveryIssue('programAction',e)) } }
    } catch (e) { if (mounted.current) fail(e, action === 'save' ? 'saveError' : 'publishError') }
    finally { lock.current = false; if (mounted.current) setBusy(''); onEnd() }
  }

  if (!model) return <section className="cw-card vg-stack">{error ? <div className="vg-line vg-error" role="alert">{t(error)}{diagnostic && <DeliveryIssues issues={[diagnostic]} includeSummary={false}/>}<Button variant="outline" disabled={externalBusy||!!busy} loading={busy==='reload'} onAction={reload}>{t('dynamicProgram.retry')}</Button></div> : <ProgramLoading><Skeleton className="h-12 rounded-xl"/><Skeleton className="h-44 rounded-2xl"/></ProgramLoading>}</section>
  const overview = model.overview
  const assessmentChanged = assessment !== (overview.assessment.available ? overview.assessment.revision : null)
  const n = (value: number) => programNumber(value, fa)
  const draftStatus = busy === 'save' ? 'savingDraft' : busy === 'publish' ? 'publishingDraft' : dirty ? 'unsaved' : version ? (overview.draft.has_unpublished_changes ? 'unpublished' : 'saved') : 'noDraft'
  // Describe the same service scope and readiness used by the existing publish guard.
  // This is presentation only: no additional validation, mutation, or API request.
  const publishHint = busy || externalBusy ? '' : issues.length ? t('dynamicProgram.resolveIssuesBeforePublish')
    : assessmentMismatch ? t('dynamicProgram.publishAssessmentHint')
    : dirty ? t('dynamicProgram.saveBeforePublish')
    : canWrite && canPublish ? t('dynamicProgram.publishReadyServices', { services: selectedForPublish.map(kind => t('dynamicProgram.' + kind)).join(fa ? '، ' : ', ') })
    : canWrite && version > 0 && !selectedForPublish.length ? t('dynamicProgram.noPendingSelectedServices') : ''
  const hasPreview = visibleKinds.some(kind => kind === 'WORKOUT' ? !!content.workout?.days.length : kind === 'NUTRITION' ? !!content.nutrition?.days.length : !!content.supplement?.items.length)
  const tabCount = (kind: ProgramKind) => {
    const count = kind === 'WORKOUT' ? content.workout?.days.length ?? 0 : kind === 'NUTRITION' ? content.nutrition?.days.length ?? 0 : content.supplement?.items.length ?? 0
    return t(kind === 'SUPPLEMENT' ? 'dynamicProgram.supplementCount' : 'dynamicProgram.dayCount', { count, number: n(count) })
  }
  return <div className="cw-create-layout vg-page-enter dp-editor">
    <section className="cw-card vg-stack dp-editor-main">
      <div className="vg-line dp-builder-heading"><div><h2>{t('dynamicProgram.title')}</h2><p>{t('dynamicProgram.description')}</p></div><span className={'vg-status ' + (dirty || overview.draft.has_unpublished_changes ? 'is-missing' : version ? 'is-ready' : '')}>{t('dynamicProgram.' + draftStatus)}</span></div>
      {recoveryCandidate && <div className="vg-inset vg-stack">
        <div role="status"><b>{t('dynamicProgram.recoveryTitle')}</b>
        <p>{t(recoveryMatches(recoveryCandidate, version, allowed) ? 'dynamicProgram.recoveryHint' : 'dynamicProgram.recoveryConflict')}</p></div>
        <div className="vg-line">
          <Button variant="outline" disabled={!editable || stale || externalBusy || !deliveryReady || overview.subscription_status !== 'ACTIVE' || !recoveryMatches(recoveryCandidate, version, allowed)} onClick={restoreLocal}>{t('dynamicProgram.restoreLocalEdits')}</Button>
          <Button variant="ghost" disabled={externalBusy||!!busy} onClick={discardLocal}>{t('dynamicProgram.discardLocalEdits')}</Button>
        </div>
        {!recoveryMatches(recoveryCandidate, version, allowed) && recoveryCandidate.allowed.some(kind => allowed.includes(kind)) &&
          <DraftPreview unsaved content={recoveryCandidate.content} allowed={allowed.filter(kind => recoveryCandidate.allowed.includes(kind))}/>}
      </div>}
      {!allowed.length ? <p className="vg-inset">{t('dynamicProgram.noKinds')}</p> : !visibleKinds.length ? <p className="vg-inset">{t('dynamicProgram.noStructuredSelection')}</p> : <>
        <div className="vg-pills dp-editor-tabs" role="group" aria-label={t('dynamicProgram.selectService')}><SelectionRail value={active ?? ''}/>{visibleKinds.map(kind => <button key={kind} aria-label={t('dynamicProgram.' + kind)} type="button" aria-pressed={kind === active} aria-describedby={issues.some(i => i.path.startsWith(sectionKey[kind])) ? tabErrorId : undefined} disabled={!!busy||externalBusy} onClick={() => onSelectKind(kind)}><span><b>{t('dynamicProgram.' + kind)}</b><small>{tabCount(kind)}</small></span>{issues.some(i => i.path.startsWith(sectionKey[kind])) && <span className="text-danger-fg" aria-hidden="true"> !</span>}</button>)}</div>
        {issues.length > 0 && <span id={tabErrorId} className="sr-only">{t('dynamicProgram.hasErrors')}</span>}
        <IssueContext.Provider value={issues}><fieldset className="dp-fieldset" aria-label={active ? t('dynamicProgram.' + active) : undefined}>
          {active === 'WORKOUT' && <WorkoutEditor dayNumber={workoutDay ?? content.workout?.days[0]?.day_number ?? 1} onDayChange={setWorkoutDay} request={focusRequest?.target?.kind==='WORKOUT'?focusRequest.target:undefined} onDismissRequest={()=>setFocusRequest(undefined)} token={token} section={content.workout} onChange={workout => update({ workout }, 'WORKOUT')} disabled={!canEdit}/>}
          {active === 'NUTRITION' && <NutritionEditor dayNumber={nutritionDay ?? content.nutrition?.days[0]?.day_number ?? 1} onDayChange={setNutritionDay} mealIndex={mealIndex} onMealChange={setMealIndex} request={focusRequest?.target?.kind==='NUTRITION'?focusRequest.target:undefined} onDismissRequest={()=>setFocusRequest(undefined)} token={token} section={content.nutrition} onChange={nutrition => update({ nutrition }, 'NUTRITION')} disabled={!canEdit}/>}
          {active === 'SUPPLEMENT' && <SupplementEditor request={focusRequest?.target?.kind==='SUPPLEMENT'?focusRequest.target:undefined} onDismissRequest={()=>setFocusRequest(undefined)} token={token} section={content.supplement} onChange={supplement => update({ supplement }, 'SUPPLEMENT')} disabled={!canEdit}/>}
        </fieldset></IssueContext.Provider>
        {hasPreview && <DraftPreview content={content} allowed={visibleKinds} editing={dirty || version === 0}/>}
      </>}
    </section>
    <aside className="vg-stack vg-side">
      <section className="cw-card vg-stack">
        <h2>{t('dynamicProgram.draft')}</h2>
        <div className="vg-line"><span>{t('dynamicProgram.draftVersion', { number: n(version) })}</span><span>{t('dynamicProgram.revision', { number: n(overview.delivery.program_revision) })}</span></div>
        <div className="vg-inset vg-stack">
          <b>{t('dynamicProgram.assessment')}</b>
          <p>{assessment != null ? t('dynamicProgram.assessmentLinked', { number: n(assessment) }) : t('dynamicProgram.assessmentNone')}</p>
          {assessmentMismatch && error !== 'dynamicProgram.assessmentNeedsReview' && <p className="dp-unknown">{t('dynamicProgram.assessmentNeedsReview')}</p>}
          {assessmentChanged && <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => { const revision = overview.assessment.available ? overview.assessment.revision : null; setAssessment(revision); trackLocal(content, revision); setSummary(undefined); setNotice(''); if(!stale) setError('') }}>{t(overview.assessment.available ? 'dynamicProgram.assessmentUpdate' : 'dynamicProgram.assessmentUnlink')}</Button>}
        </div>
        <p className="vg-inset">{t('dynamicProgram.draftScope')}</p>
        <div className="vg-checklist">{allowed.map(kind => {
          const delivery = overview.delivery.services.find(d => d.service === kind)
          return <div key={kind} className={delivery || publishable.includes(kind) ? 'is-ready' : ''}><span aria-hidden="true">{delivery || publishable.includes(kind) ? '✓' : '○'}</span><div><b>{t('dynamicProgram.' + kind)}</b><small>{delivery ? t('dynamicProgram.current') + ' · ' + t('dynamicProgram.' + delivery.source) + ' · ' + t('dynamicProgram.revision', { number: n(delivery.program_revision) }) : publishable.includes(kind) ? t('dynamicProgram.draft') : t('dynamicProgram.emptySection')}</small></div></div>
        })}</div>
        {fileDraftKinds.length>0 && <div className="vg-inset vg-stack dp-unknown"><p>{t('dynamicProgram.fileDraftPresent',{services:fileDraftKinds.map(kind=>t('dynamicProgram.'+kind)).join(fa?'، ':', ')})}</p>{fileDraftKinds.map(kind=><Button key={kind} variant="outline" size="sm" disabled={!canEdit} onClick={()=>clearStructuredSection(kind)}>{t('dynamicProgram.removeStructuredService',{service:t('dynamicProgram.'+kind)})}</Button>)}</div>}
        {(deliveryMismatch || !deliveryReady) && <div className="vg-inset vg-stack dp-unknown" role="alert"><p>{t(revisionMismatch?'dynamicProgram.deliveryChanged':'dynamicProgram.deliveryUnverified')}</p><Button variant="outline" loading={busy==='delivery'} disabled={!!busy||externalBusy||stale} onAction={refreshDelivery}>{t('dynamicProgram.refreshDelivery')}</Button></div>}
        {(!editable || overview.subscription_status !== 'ACTIVE') && <p>{t('dynamicProgram.readOnly')}</p>}
        {(error || issues.length > 0) && <div ref={errorSummary} tabIndex={-1} className="vg-error vg-stack dp-error-summary" role="alert"><p>{t(error || 'dynamicProgram.validation')}</p>{error && diagnostic && <DeliveryIssues issues={[diagnostic]} includeSummary={false}/>}{['dynamicProgram.assessmentConflict','dynamicProgram.assessmentRefreshError'].includes(error) && <Button variant="outline" loading={busy === 'assessment'} disabled={!!busy||externalBusy} onAction={refreshAssessment}>{t('dynamicProgram.refreshAssessment')}</Button>}{issues.length > 0 && <ul className="dp-issue-list">{issues.map(issue => <li key={issue.path + ':' + issue.code}>
          <button type="button" className="dp-issue-link" onClick={() => jumpToIssue(issue.path)} disabled={!!busy||externalBusy}>
            {issueLocation(issue.path, content).map(part => t('dynamicProgram.' + part.key, { number: part.number == null ? undefined : n(part.number) })).join(' · ')}: {t('dynamicProgram.' + issue.code, { defaultValue: t('dynamicProgram.unknownIssue') })}
          </button>
        </li>)}</ul>}</div>}
        {notice && <strong ref={noticeRef} tabIndex={-1} role="status" className="text-success-fg dp-result-notice">{t('dynamicProgram.' + notice)}</strong>}
        <Button variant="outline" onAction={reload} loading={busy==='reload'} disabled={!!busy||externalBusy}>{t('dynamicProgram.reload')}</Button>
      </section>
      {summary && !dirty && <section className="cw-card"><DraftSummaryView summary={summary}/></section>}
    </aside>
    <div className="dp-draft-actions" role="group" aria-label={t('dynamicProgram.draftActions')}>
      <div className="dp-draft-action-status" role="status"><b>{t('dynamicProgram.' + draftStatus)}</b>{publishHint && <small id={publishHintId}>{publishHint}</small>}</div>
      <div className="dp-draft-action-buttons">
        <Button variant={dirty ? 'primary' : 'secondary'} disabled={!canWrite || !allowed.length || !dirty || assessmentMismatch} loading={busy === 'save'} onAction={() => mutate('save')}>{t('dynamicProgram.save')}</Button>
        <Button variant={dirty ? 'secondary' : 'primary'} aria-describedby={publishHint ? publishHintId : undefined} disabled={!canWrite || !canPublish} loading={busy === 'publish'} onAction={() => mutate('publish')}>{t('dynamicProgram.publish')}</Button>
      </div>
    </div>
  </div>
}
