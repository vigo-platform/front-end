import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'

export default function AthleteWorkoutsPage(){
 const {t}=useTranslation()
 return <AthleteWorkspaceShell active="overview">
  <section className="mb-6"><p className="text-[10px] font-bold uppercase tracking-[1.4px] text-brand-hover">{t('athleteDashboard.workspace')}</p><h1 className="mt-1 text-3xl font-bold tracking-tight">{t('ui.My workouts','My workouts')}</h1><p className="mt-2 text-sm text-fg-secondary">{t('ui.Assigned sessions and training results will appear here when the workout backend is available.','Assigned sessions and training results will appear here when the workout backend is available.')}</p></section>
  <section className="rounded-[24px] border border-border-default bg-surface p-6 text-center sm:p-10"><p className="text-[10px] font-bold uppercase tracking-[1.5px] text-fg-muted">{t('ui.Backend integration pending','Backend integration pending')}</p><h2 className="mt-3 text-xl font-semibold">{t('ui.Workout endpoints are not available yet','Workout endpoints are not available yet')}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-fg-secondary">{t('ui.The current Vigo backend does not expose endpoints for assigned workouts, workout details, or submitting execution results. No sample workouts or browser-only results are shown here.','The current Vigo backend does not expose endpoints for assigned workouts, workout details, or submitting execution results. No sample workouts or browser-only results are shown here.')}</p><Link to="/coaches" className="mt-6 inline-flex min-h-10 items-center justify-center rounded-full bg-brand px-5 text-xs font-semibold text-on-brand hover:bg-brand-hover">{t('ui.Explore coaches','Explore coaches')}</Link></section>
 </AthleteWorkspaceShell>
}
