import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { relationshipService } from '../services/relationship.service'
import type { RelationPage, RelationStatus } from '../types/relationship.types'
import { previewCoachRelations } from '../../auth/data/dashboard-preview'

interface CoachAthletesPanelProps {
  accessToken: string | null
  preview: boolean
}

function formatDate(value: string, locale: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase()
}

function CoachAthletesPanel({ accessToken, preview: showPreview }: CoachAthletesPanelProps) {
  const preview = import.meta.env.DEV && showPreview
  const { t, i18n } = useTranslation()
  const locale = i18n.resolvedLanguage === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US'
  const numbers = new Intl.NumberFormat(locale)
  const [page, setPage] = useState<RelationPage | null>(null)
  const [status, setStatus] = useState<'ALL' | RelationStatus>('ALL')
  const [pageNumber, setPageNumber] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(!preview)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (preview || !accessToken) return

    let active = true
    void Promise.resolve()
      .then(async () => {
        if (!active) return
        setLoading(true)
        setFailed(false)
        try {
          const result = await relationshipService.getMyAthletes(accessToken, {
            page: pageNumber,
            size: 5,
            ...(status === 'ALL' ? {} : { status }),
          })
          if (active) setPage(result)
        } catch {
          if (active) {
            setPage(null)
            setFailed(true)
          }
        } finally {
          if (active) setLoading(false)
        }
      })

    return () => { active = false }
  }, [accessToken, pageNumber, preview, reloadKey, status])

  const source = import.meta.env.DEV && preview ? previewCoachRelations : page?.content ?? []
  const relations = status === 'ALL' ? source : source.filter((relation) => relation.status === status)
  const total = preview ? relations.length : page?.total_elements
  const totalPages = preview ? 1 : page?.total_pages ?? 0

  return (
    <section aria-labelledby="coach-athletes-title" className="min-w-0 rounded-xl border border-border-default bg-surface">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border-default px-4 py-2 sm:px-5">
        <div className="flex items-center gap-2.5">
          <h2 id="coach-athletes-title" className="text-lg font-semibold">{t('ui.Your athletes')}</h2>
          {!loading && total !== undefined && (
            <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-fg-secondary">{numbers.format(total)}</span>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <select
            aria-label={t('relationships.filter')}
            value={status}
            onChange={(event) => { setStatus(event.target.value as 'ALL' | RelationStatus); setPageNumber(0) }}
            className="min-h-10 max-w-full rounded-md border border-border-default bg-surface px-2 text-sm text-fg"
          >
            <option value="ALL">{t('relationships.allStatuses')}</option>
            <option value="ACTIVE">{t('ui.ACTIVE')}</option>
            <option value="EXPIRED">{t('ui.EXPIRED')}</option>
          </select>
          {!preview && (
            <button type="button" onClick={() => { setPageNumber(0); setReloadKey((value) => value + 1) }} className="min-h-10 rounded text-sm font-semibold text-brand hover:underline">
              {t('relationships.refresh')}
            </button>
          )}
        </div>
      </header>

      {failed ? (
        <p role="alert" className="px-4 py-5 text-sm text-danger-fg sm:px-5">{t('relationships.loadError')}</p>
      ) : loading ? (
        <p role="status" className="px-4 py-5 text-sm text-fg-muted sm:px-5">{t('ui.Loading...')}</p>
      ) : relations.length ? (
        <ul className="divide-y divide-border-default px-4 sm:px-5">
          {relations.map((relation) => (
            <li key={relation.relation_id} className="flex items-start gap-3 py-4">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-muted text-xs font-semibold text-fg-secondary">
                {initials(relation.athlete_name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <p className="min-w-0 break-words font-medium"><bdi>{relation.athlete_name}</bdi></p>
                  <span className={relation.status === 'ACTIVE' ? 'text-sm text-success-fg' : 'text-sm text-fg-muted'}>
                    {t('ui.' + relation.status)}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-sm text-fg-secondary"><bdi>{relation.plan_title}</bdi></p>
                <p className="mt-0.5 text-xs text-fg-muted">
                  <bdi>{formatDate(relation.starts_at, locale)}</bdi>
                  <span aria-hidden="true" className="mx-1.5">–</span>
                  <bdi>{formatDate(relation.ends_at, locale)}</bdi>
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-sm text-fg-muted sm:px-5">{t('relationships.noAthletes')}</p>
      )}

      {!preview && !failed && totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-border-default px-4 py-1.5 text-sm sm:px-5">
          <button type="button" disabled={pageNumber <= 0 || loading} onClick={() => setPageNumber((value) => value - 1)} className="min-h-10 font-semibold text-brand disabled:opacity-40">
            {t('relationships.previous')}
          </button>
          <span className="text-fg-muted">{numbers.format(pageNumber + 1)} / {numbers.format(totalPages)}</span>
          <button type="button" disabled={pageNumber + 1 >= totalPages || loading} onClick={() => setPageNumber((value) => value + 1)} className="min-h-10 font-semibold text-brand disabled:opacity-40">
            {t('relationships.next')}
          </button>
        </div>
      )}
    </section>
  )
}

export default CoachAthletesPanel
