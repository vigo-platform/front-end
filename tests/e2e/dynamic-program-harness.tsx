// Dev-server only fixture. Never use real account credentials here.
import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { DraftRecoveryStore } from '../../src/features/dynamic-program/draft-recovery'
import { AuthContext, type AuthContextValue } from '../../src/features/auth/context/auth-context'
import i18n from '../../src/i18n'
import '../../src/index.css'
import '../../src/features/coaches/pages/coach-workspace.css'
import CoachProgramDelivery from '../../src/features/coaches/components/CoachProgramDelivery'
import SubscriptionFileActions from '../../src/features/purchases/components/SubscriptionFileActions'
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
  const [recovery] = useState(() => new DraftRecoveryStore(true))
  const [busy, setBusy] = useState(false)
  const [, setDirty] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const away = new URLSearchParams(location.search).has('away')
  const auth = { accessToken:'mock-athlete',isPreview:false,isAuthenticated:true,isInitializing:false } as AuthContextValue
  return <main className={params.has('athlete') ? 'mx-auto max-w-6xl p-4' : 'cw-canvas mx-auto max-w-6xl p-4'} data-theme={params.has('dark') ? 'dark' : 'light'}
    style={{position:'relative',height:'auto',minHeight:'100vh',overflow:'visible'}} >
    {params.has('athlete') ? <>
      <button type="button" onClick={() => setSubscription(23)}>Switch mock subscription</button>
      <AuthContext.Provider value={auth}><SubscriptionFileActions subscription={{subscriptionId:subscription,planId:12,status:params.has('expired')?'EXPIRED':'ACTIVE',startsAt:'2020-01-01',endsAt:'2099-01-01',programRevision:2,deliveryStatus:'DELIVERED',requiredServices:['WORKOUT','NUTRITION'],publishedServices:['NUTRITION']}} detailed inlineProgram/></AuthContext.Provider>
    </> : away ? <button type="button" onClick={()=>navigate(location.pathname)}>Open mock program</button>
    : <CoachProgramDelivery item={detail} token="mock-coach" preview={false} onBusyChange={setBusy} onDirtyChange={setDirty} onChange={setDetail} draftRecovery={recovery}/>}
    <span hidden data-fixture-busy={busy}/>
  </main>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Fixture/></BrowserRouter>)
