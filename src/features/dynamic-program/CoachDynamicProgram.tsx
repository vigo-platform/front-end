import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../shared/api/client'
import { Button } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/feedback'
import { isPersianLanguage } from '../../shared/utils/language'
import { dynamicProgramService as api } from './service'
import { dynamicError, needsReload } from './errors'
import { assessmentForDraft, canPublishDraft, emptyDraft, publishableKinds, savePayload, sectionKey, validationIssues } from './model'
import { IssueContext } from './issue-context'
import { NutritionEditor, SupplementEditor, WorkoutEditor } from './Editors'
import { DraftSummaryView } from './SnapshotView'
import DraftPreview from './DraftPreview'
import type { DraftDocument, DraftSummary, DraftView, ProgramIssue, ProgramKind, ProgramOverview } from './types'

interface Model { overview: ProgramOverview; draft: DraftView }
type Props = {
  token: string; subscriptionId: number; editable: boolean
  onBusyChange: (busy: boolean) => void; onDirtyChange: (dirty: boolean) => void; onRefresh: () => Promise<void>
}

export default function CoachDynamicProgram({ token, subscriptionId, editable, onBusyChange, onDirtyChange, onRefresh }: Props) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [attempt, retry] = useState(0)
  const [model, setModel] = useState<Model>()
  const [content, setContent] = useState<DraftDocument>(emptyDraft)
  const [assessment, setAssessment] = useState<number | null>(null)
  const [selected, setSelected] = useState<ProgramKind>()
  const [summary, setSummary] = useState<DraftSummary>()
  const [busy, setBusy] = useState<'save' | 'publish' | ''>('')
  const [dirty, setDirty] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [issues, setIssues] = useState<ProgramIssue[]>([])
  const lock = useRef(false)
  const changeDirty = (value: boolean) => { setDirty(value); onDirtyChange(value) }

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([api.overview(token, subscriptionId, controller.signal), api.draft(token, subscriptionId, controller.signal)]).then(([overview, draft]) => {
      if (controller.signal.aborted) return
      setModel({ overview, draft }); setContent(draft.content ?? emptyDraft()); setAssessment(draft.draft_version === 0 ? assessmentForDraft(overview, null) : draft.assessment_revision)
      setSelected(old => old && draft.allowed_kinds.includes(old) ? old : draft.allowed_kinds[0])
      setStale(overview.draft.draft_version !== draft.draft_version); setError(overview.draft.draft_version !== draft.draft_version ? 'dynamicProgram.conflict' : ''); setIssues([]); setSummary(undefined)
    }).catch(e => { if (!controller.signal.aborted) setError(dynamicError(e, 'loadError')) })
    return () => controller.abort()
  }, [token, subscriptionId, attempt])

  const allowed = model?.draft.allowed_kinds ?? []
  const active = selected && allowed.includes(selected) ? selected : allowed[0]
  const canEdit = editable && model?.overview.subscription_status === 'ACTIVE' && !stale && !busy
  const publishable = publishableKinds(content, allowed)
  const version = model?.draft.draft_version ?? 0
  const canPublish = !!model && !dirty && canPublishDraft(model.overview, publishable)

  function update(patch: Partial<DraftDocument>) {
    setContent(old => ({ ...old, ...patch })); changeDirty(true); setSummary(undefined); setIssues([]); setNotice('')
    if (!stale) setError('')
  }

  function reload() {
    if (busy || (dirty && !window.confirm(t('dynamicProgram.confirmReload')))) return
    changeDirty(false); setModel(undefined); setError(''); setNotice(''); setIssues([]); retry(n => n + 1)
  }

  function fail(e: unknown, fallback: 'saveError' | 'publishError') {
    setError(dynamicError(e, fallback))
    if (needsReload(e) || e instanceof ApiError && e.code === 'INVALID_PROGRAM_RESPONSE') setStale(true)
    if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') {
      const found = validationIssues(e.data); setIssues(found)
      const first = allowed.find(kind => found.some(issue => issue.path.startsWith(sectionKey[kind])))
      if (first) setSelected(first)
    }
  }

  async function mutate(action: 'save' | 'publish') {
    if (lock.current || !model || !canEdit) return
    if (action === 'publish' && (!canPublish || !window.confirm(t('dynamicProgram.confirmPublish', { services: publishable.map(kind => t('dynamicProgram.' + kind)).join(fa ? '، ' : ', ') })))) return
    lock.current = true; setBusy(action); onBusyChange(true); setError(''); setNotice(''); setIssues([])
    try {
      if (action === 'save') {
        const saved = await api.save(token, subscriptionId, savePayload(content, allowed, version, assessment))
        setContent(saved.content ?? emptyDraft()); setAssessment(saved.assessment_revision); setSummary(saved.summary); changeDirty(false)
        setModel(old => old ? { ...old, draft: saved, overview: { ...old.overview, draft: { exists: true, draft_version: saved.draft_version, updated_at: saved.updated_at, has_unpublished_changes: true } } } : old)
        setNotice('saved')
      } else {
        const published = await api.publish(token, subscriptionId, model.overview.delivery.program_revision, version)
        setNotice('published')
        setModel(old => old ? { ...old, overview: { ...old.overview, delivery: { ...old.overview.delivery, program_revision: published.program_revision, source: 'DYNAMIC',
          services: [...old.overview.delivery.services.filter(d => !published.kinds.some(kind => kind === d.service)), ...published.kinds.map(service => ({ service, source: 'DYNAMIC' as const, program_revision: published.program_revision, published_at: published.published_at }))] }, draft: { ...old.overview.draft, has_unpublished_changes: false } } } : old)
      }
      // A committed write must never be reported as failed solely because refetch failed.
      try {
        const overview = await api.overview(token, subscriptionId)
        setModel(old => old ? { ...old, overview } : old)
        if (overview.draft.draft_version !== (action === 'save' ? version + 1 : version)) { setStale(true); setError('dynamicProgram.conflict') }
        await onRefresh()
      } catch (e) { setStale(true); setError(dynamicError(e, 'loadError')) }
    } catch (e) { fail(e, action === 'save' ? 'saveError' : 'publishError') }
    finally { lock.current = false; setBusy(''); onBusyChange(false) }
  }

  if (!model) return <section className="cw-card vg-stack">{error ? <div className="vg-line vg-error" role="alert">{t(error)}<Button variant="outline" onClick={reload}>{t('dynamicProgram.retry')}</Button></div> : <><Skeleton className="h-12 rounded-xl"/><Skeleton className="h-44 rounded-2xl"/></>}</section>
  const overview = model.overview
  const assessmentChanged = overview.assessment.available && assessment !== overview.assessment.revision
  const n = (value: number) => value.toLocaleString(fa ? 'fa-IR' : 'en-US')
  return <div className="cw-create-layout vg-page-enter">
    <section className="cw-card vg-stack">
      <div className="vg-line"><div><h2>{t('dynamicProgram.title')}</h2><p>{t('dynamicProgram.description')}</p></div><span className={'vg-status ' + (dirty || overview.draft.has_unpublished_changes ? 'is-missing' : version ? 'is-ready' : '')}>{t(dirty ? 'dynamicProgram.unsaved' : version ? (overview.draft.has_unpublished_changes ? 'dynamicProgram.unpublished' : 'dynamicProgram.saved') : 'dynamicProgram.noDraft')}</span></div>
      {!allowed.length ? <p className="vg-inset">{t('dynamicProgram.noKinds')}</p> : <>
        <div className="vg-pills dp-editor-tabs" role="group" aria-label={t('dynamicProgram.selectService')}>{allowed.map(kind => <button key={kind} type="button" aria-pressed={kind === active} disabled={!!busy} onClick={() => setSelected(kind)}>{t('dynamicProgram.' + kind)}{issues.some(i => i.path.startsWith(sectionKey[kind])) && <span className="text-danger-fg"> !</span>}</button>)}</div>
        <IssueContext.Provider value={issues}><fieldset disabled={!canEdit} className="dp-fieldset">
          {active === 'WORKOUT' && <WorkoutEditor token={token} section={content.workout} onChange={workout => update({ workout })} disabled={!canEdit}/>}
          {active === 'NUTRITION' && <NutritionEditor token={token} section={content.nutrition} onChange={nutrition => update({ nutrition })} disabled={!canEdit}/>}
          {active === 'SUPPLEMENT' && <SupplementEditor token={token} section={content.supplement} onChange={supplement => update({ supplement })} disabled={!canEdit}/>}
        </fieldset></IssueContext.Provider>
        {version > 0 && !dirty && !!publishable.length && <DraftPreview content={content} allowed={allowed}/>}
      </>}
    </section>
    <aside className="vg-stack vg-side">
      <section className="cw-card vg-stack">
        <h2>{t('dynamicProgram.draft')}</h2>
        <div className="vg-line"><span>{t('dynamicProgram.draftVersion', { number: n(version) })}</span><span>{t('dynamicProgram.revision', { number: n(overview.delivery.program_revision) })}</span></div>
        <div className="vg-inset vg-stack">
          <b>{t('dynamicProgram.assessment')}</b>
          <p>{assessment != null ? t('dynamicProgram.assessmentLinked', { number: n(assessment) }) : t('dynamicProgram.assessmentNone')}</p>
          {assessmentChanged && <Button variant="outline" size="sm" disabled={!canEdit} onClick={() => { setAssessment(overview.assessment.revision); changeDirty(true); setSummary(undefined); setNotice('') }}>{t('dynamicProgram.assessmentUpdate')}</Button>}
        </div>
        <div className="vg-checklist">{allowed.map(kind => {
          const delivery = overview.delivery.services.find(d => d.service === kind)
          return <div key={kind} className={delivery || publishable.includes(kind) ? 'is-ready' : ''}><span aria-hidden="true">{delivery || publishable.includes(kind) ? '✓' : '○'}</span><div><b>{t('dynamicProgram.' + kind)}</b><small>{delivery ? t('dynamicProgram.current') + ' · ' + t('dynamicProgram.' + delivery.source) + ' · ' + t('dynamicProgram.revision', { number: n(delivery.program_revision) }) : publishable.includes(kind) ? t('dynamicProgram.draft') : t('dynamicProgram.emptySection')}</small></div></div>
        })}</div>
        {!editable && <p>{t('dynamicProgram.readOnly')}</p>}
        {error && <div className="vg-error vg-stack" role="alert"><p>{t(error)}</p>{issues.length > 0 && <ul className="dp-issue-list">{issues.map((issue, i) => <li key={i}><bdi>{issue.path}</bdi> · {t('dynamicProgram.' + issue.code, { defaultValue: t('dynamicProgram.unknownIssue') })}</li>)}</ul>}</div>}
        {notice && <strong role="status" className="text-success-fg">{t('dynamicProgram.' + notice)}</strong>}
        <Button variant="outline" onClick={reload} disabled={!!busy}>{t('dynamicProgram.reload')}</Button>
        <Button variant="secondary" disabled={!canEdit || !allowed.length || !dirty} loading={busy === 'save'} onAction={() => mutate('save')}>{t('dynamicProgram.save')}</Button>
        <Button disabled={!canEdit || !canPublish} loading={busy === 'publish'} onAction={() => mutate('publish')}>{t('dynamicProgram.publish')}</Button>
      </section>
      {summary && !dirty && <section className="cw-card"><DraftSummaryView summary={summary}/></section>}
    </aside>
  </div>
}
