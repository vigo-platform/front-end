import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'

export default function WorkoutExecutionPage(){
 const {t}=useTranslation()
 return <AthleteWorkspaceShell active="overview">
  <section className="mx-auto max-w-2xl rounded-[24px] border border-border-default bg-surface p-6 sm:p-8"><p className="text-[10px] font-bold uppercase tracking-[1.5px] text-success-fg">{t('ui.Athlete space','Athlete space')}</p><h1 className="mt-3 text-xl font-semibold">{t('ui.Workout execution is not available yet','Workout execution is not available yet')}</h1><p className="mt-2 text-sm leading-6 text-fg-secondary">{t('ui.The backend does not currently provide workout detail or result-submission endpoints. This route is kept for the future integration, but it does not load demo data or save local results.','The backend does not currently provide workout detail or result-submission endpoints. This route is kept for the future integration, but it does not load demo data or save local results.')}</p><Link to="/athlete/workouts" className="mt-5 inline-flex text-sm font-semibold text-brand hover:underline">{t('ui.← Back to my workouts','← Back to my workouts')}</Link></section>
 </AthleteWorkspaceShell>
}
