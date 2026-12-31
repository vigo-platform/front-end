import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { apiRequest } from '../../../shared/api/client'
import { DashboardStatsSkeleton } from '../../../shared/components/feedback'
import { useAuth } from '../../auth/context/auth-context'
import { VigoTrack } from '../../../shared/components/ui/VigoTrace'
import { isPersianLanguage } from '../../../shared/utils/language'
import type { Subscription } from '../../purchases/types/purchase.types'
import './overview.css'

export interface CoachSummary {
  statistics: {totalAthletes: number; connectedAthletes: number; activeSubscriptions: number; pendingPrograms: number; waitingForBasicInfo?: number; deliveredPrograms: number; expiringSubscriptions: number}
  actionRequired: {lastFivePendingPrograms: Array<{subscriptionId: number; athleteDisplayName: string; planTitle: string; missingServices: string[]; workflowStatus: string; canPublish: boolean; endsAt: string}>}
  recentActivity: {lastFiveAthletes: Array<{athleteId: number; displayName: string; userId: number | null; createdAt: string}>}
}
export interface AthleteSummary {
  statistics: {activeSubscriptions: number; expiringSubscriptions: number}
  actionRequired: {pendingAssessments: number; pendingBasicInfo?: number; pendingPrograms: number}
  recentActivity: {lastFivePrograms: Array<{subscriptionId: number; coachDisplayName: string; planId: number; planTitle: string; programRevision: number; programAssignedAt: string; endsAt: string; publishedServices: string[]; sharedFileAvailable: boolean} & Partial<Pick<Subscription, 'status' | 'workflowStatus' | 'endedAt' | 'endReason' | 'startsAt'>>>}
}
export interface AdminSummary {
  statistics: {totalUsers: number; totalAthletes: number; totalCoaches: number; suspendedUsers: number; activeSubscriptions: number; activePlans: number; newUsersLast7Days: number}
  actionRequired: {pendingCoachApplications: number; pendingCoachProfiles: number}
}

const routes = {coach: 'coaches/me', athlete: 'users/me', admin: 'admin'}
type Summary = {coach: CoachSummary; athlete: AthleteSummary; admin: AdminSummary}

export function Overview<K extends keyof Summary>({role, sample, children}: {
  role: K; sample: Summary[K]; children: (value: Summary[K]) => ReactNode
}) {
  const { accessToken, isPreview } = useAuth()
  const { t } = useTranslation()
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<{ token: string; attempt: number; data?: Summary[K] }>()
  useEffect(() => {
    if (isPreview || !accessToken) return
    const controller = new AbortController()
    apiRequest<Summary[K]>(`/api/v1/${routes[role]}/dashboard`, {
      headers: { Authorization: 'Bearer ' + accessToken }, cache: 'no-store', signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setResult({ token: accessToken, attempt, data })
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ token: accessToken, attempt })
    })
    return () => controller.abort()
  }, [accessToken, role, isPreview, attempt])
  if (isPreview) return children(sample)
  if (!result || result.attempt !== attempt || result.token !== accessToken) return <DashboardStatsSkeleton count={4}/>
  if (!result.data?.statistics || !result.data.actionRequired) return <button type="button" className="rounded-xl bg-danger-surface p-4 text-danger-fg" onClick={() => retry(attempt + 1)}>
    {t('dashboardShared.loadError')}
  </button>
  return children(result.data)
}

export function Brief({title, subtitle, actions, metrics, focus, progress}: {
  title: string; subtitle: string; actions: ReactNode; metrics: [label: string, value: number, onOpen?: () => void][]
  focus: [string,number]; progress?: number
}) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const locale = fa ? 'fa-IR' : 'en-US'
  const dateLocale = fa ? 'fa-IR-u-ca-persian' : 'en-US'
  return <section className="vg-brief">
    <div className="vg-banner">
      <VigoTrack className="vg-track"/>
      <div>
        <time>{new Date().toLocaleDateString(dateLocale,{ weekday:'long', month:'long', day:'numeric'})}</time>
        <h1>{title}</h1><p>{subtitle}</p>
        <div className="vg-actions">{actions}</div>
      </div>
      <div className="vg-dial">
        <svg viewBox="0 0 124 124" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="62" cy="62" r="59" strokeDasharray="1 5" opacity=".6"/>
          <circle cx="62" cy="62" r="52" strokeWidth="5" opacity=".18"/>
          <circle cx="62" cy="62" r="52" strokeWidth="5" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100-(progress ?? 100)} transform="rotate(-90 62 62)"/>
        </svg>
        <b>{focus[1].toLocaleString(locale)}{progress != null && '%'}</b><small>{focus[0]}</small>
      </div>
    </div>
    <dl>
      {metrics.map(([label, value, onOpen]) => (
        <div key={label}>
          <dt>{onOpen ? (
            <button type="button" onClick={onOpen} aria-label={label + ' · ' + value.toLocaleString(locale)}>
              {label}
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 15 15 5M5 5h10v10"/>
              </svg>
            </button>
          ) : label}</dt>
          <dd>{value.toLocaleString(locale)}</dd>
        </div>
      ))}
    </dl>
  </section>
}
