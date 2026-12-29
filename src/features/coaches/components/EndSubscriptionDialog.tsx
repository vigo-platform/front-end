import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingButton } from '../../../shared/components/feedback'
import { formatDateValue } from '../../../shared/utils/date'
import { isPersianLanguage } from '../../../shared/utils/language'
import { Modal } from '../../athlete-management/ui'
import { coachSubscriptionService } from '../services/subscription.service'
import type { CoachSubscription } from '../types/coach.types'
import { programErrorKey } from '../utils/program'
import { canEndSubscription, previewEndSubscription } from '../utils/subscription-access'

export function SubscriptionEndDates({ term }: { term: CoachSubscription }) {
  const { t, i18n } = useTranslation()
  const date = (value: string | null | undefined) => formatDateValue(value, isPersianLanguage(i18n), { dateStyle: 'medium', timeStyle: 'short' })
  if (!term.end_reason && !term.ended_at) return null
  return <div className="vg-end-dates">
    <span>{t('coachUi.subscriptions.actualEnd')}: <b>{date(term.ended_at ?? term.ends_at)}</b></span>
    {term.scheduled_ends_at && <span>{t('coachUi.subscriptions.scheduledEnd')}: <b>{date(term.scheduled_ends_at)}</b></span>}
  </div>
}

export default function EndSubscriptionDialog({ term, token, preview, close, onEnded, onBusyChange }: {
  term: CoachSubscription
  token: string | null
  preview: boolean
  close: () => void
  onEnded: (term: CoachSubscription) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const dismiss = () => { if (!lock.current) close() }
  async function end() {
    if (lock.current || !canEndSubscription(term) || (!preview && !token)) return
    lock.current = true
    setBusy(true); setError(''); onBusyChange?.(true)
    try {
      const updated = preview ? previewEndSubscription(term) : await coachSubscriptionService.end(token!, term.subscription_id)
      onEnded(updated)
      close()
    } catch (e) {
      setError(programErrorKey(e))
    } finally {
      lock.current = false; setBusy(false); onBusyChange?.(false)
    }
  }
  return <Modal title={t('coachUi.subscriptions.end')} close={dismiss} closeDisabled={busy}>
    <div className="vg-delete-summary"><strong>{term.athlete_display_name}</strong><p>{term.plan_title} · <bdi>#{term.subscription_id}</bdi></p>
      <p>{t('coachUi.subscriptions.scheduledEnd')}: {formatDateValue(term.scheduled_ends_at ?? term.ends_at, isPersianLanguage(i18n), { dateStyle: 'medium', timeStyle: 'short' })}</p>
    </div>
    <p className="vg-delete-description">{t('coachUi.subscriptions.endConfirm')}</p>
    <p className="text-xs leading-6 text-fg-muted">{t('coachUi.subscriptions.endDownloadNotice')}</p>
    {error && <p role="alert" className="vg-error">{t(error)}</p>}
    <div className="vg-form-actions">
      <LoadingButton className="cw-btn vg-end-confirm" loading={busy} disabled={!canEndSubscription(term) || (!preview && !token)} onClick={() => void end()}>{t('coachUi.subscriptions.end')}</LoadingButton>
      <button type="button" className="cw-btn cw-btn-secondary" disabled={busy} onClick={dismiss}>{t('coachWorkspace.copy.subscriptionsCopy027')}</button>
    </div>
  </Modal>
}
