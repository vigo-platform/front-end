// Dev-server only fixture. Never use real account credentials here.
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { useState } from 'react'
import i18n from '../../src/i18n'
import '../../src/index.css'
import '../../src/features/coaches/pages/coach-workspace.css'
import CoachProgramDelivery from '../../src/features/coaches/components/CoachProgramDelivery'
import AthleteProgramActions from '../../src/features/dynamic-program/AthleteProgramActions'
import type { CoachSubscription } from '../../src/features/coaches/types/coach.types'

const params = new URLSearchParams(location.search)
const fa = params.has('fa')
document.documentElement.lang = fa ? 'fa' : 'en'
document.documentElement.dir = fa ? 'rtl' : 'ltr'
if (params.has('dark')) document.documentElement.dataset.theme = 'dark'
await i18n.changeLanguage(fa ? 'fa' : 'en')
const item = {
  subscription_id: 22, athlete_display_name: 'Test athlete', plan_title: 'Combined plan',
  subscription_status: 'ACTIVE', starts_at: '2020-01-01', ends_at: '2099-01-01',
  assessment_status: 'SUBMITTED', can_send_program: true, required_services: ['WORKOUT', 'NUTRITION', 'SUPPLEMENT'],
  program_revision: 0, published_services: [], workflow_status: 'WAITING_FOR_PROGRAM',
} as CoachSubscription
export function Fixture() {
  const [detail, setDetail] = useState(item)
  const [subscription, setSubscription] = useState(22)
  return <main className={params.has('athlete') ? 'mx-auto max-w-6xl p-4' : 'cw-canvas mx-auto max-w-6xl p-4'} data-theme={params.has('dark') ? 'dark' : 'light'}
    style={{position:'relative',height:'auto',minHeight:'100vh',overflow:'visible'}} >
    {params.has('athlete') ? <>
      <button type="button" onClick={() => setSubscription(23)}>Switch mock subscription</button>
      <AthleteProgramActions token="mock-athlete" subscriptionId={subscription} revision={2} requiredServices={['WORKOUT','NUTRITION']} phase="delivered" detailed inlineProgram/>
    </> : <CoachProgramDelivery item={detail} token="mock-coach" preview={false} onBusyChange={()=>{}} onChange={setDetail}/>}
  </main>
}
createRoot(document.getElementById('root')!).render(<MemoryRouter><Fixture/></MemoryRouter>)
