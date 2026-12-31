// Dev-server only fixture. Never use real account credentials here.
import { createRoot } from 'react-dom/client'
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { DraftRecoveryStore } from '../../src/features/dynamic-program/draft-recovery'
import { AuthContext, type AuthContextValue } from '../../src/features/auth/context/auth-context'
import i18n from '../../src/i18n'
import '../../src/index.css'
import '../../src/features/coaches/pages/coach-workspace.css'
import '../../src/features/coaches/pages/coach-records.css'
import SubscriptionsPage from '../../src/features/coaches/components/SubscriptionsPage'
import { createAthleteApi, type Athlete } from '../../src/features/athlete-management/api'
import { previewEndSubscription } from '../../src/features/coaches/utils/subscription-access'
import CoachProgramDelivery from '../../src/features/coaches/components/CoachProgramDelivery'
import CoachCatalogPage from '../../src/features/dynamic-program/CoachCatalogPage'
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
const testAthlete: Athlete = { id: 19, userId: 22, firstName: 'Test', lastName: 'athlete', email: null, phoneNumber: null, archived: false, source: 'PURCHASE', status: 'CONNECTED', createdAt: '2020-01-01', description: null }
const subscriptionApi = createAthleteApi(async <T,>(path: string) => {
  if (path === '/api/v1/coaches/me/athletes/19') return testAthlete as T
  throw new Error('Unexpected subscription fixture API: ' + path)
}, 'mock-coach')
const activeSubscription: CoachSubscription = {
  ...item, subscription_id: 301, roster_athlete_id: 19, athlete_id: 22, athlete_display_name: 'Purchased athlete',
  source: 'SITE_PURCHASE', can_end: true, scheduled_ends_at: item.ends_at,
}
const subscriptionFixtures: CoachSubscription[] = [
  activeSubscription,
  { ...activeSubscription, subscription_id: 302, source: 'COACH_ASSIGNED', athlete_display_name: 'Assigned athlete' },
  { ...activeSubscription, subscription_id: 303, roster_athlete_id: 20, can_end: false, athlete_display_name: 'No permission athlete' },
  { ...activeSubscription, subscription_id: 304, can_end: undefined, athlete_display_name: 'Missing permission athlete' },
  { ...activeSubscription, subscription_id: 305, subscription_status: 'PENDING_PAYMENT', can_end: false, athlete_display_name: 'Payment athlete' },
  { ...previewEndSubscription(activeSubscription, Date.parse('2025-01-01T10:00:00Z')), subscription_id: 306, athlete_display_name: 'Ended athlete' },
]
function SubscriptionFixture() {
  const [items, setItems] = useState(subscriptionFixtures)
  const [selected, setSelected] = useState<number>()
  const location = useLocation()
  const navigate = useNavigate()
  const rosterId = Number(new URLSearchParams(location.search).get('athleteId')) || undefined
  return <AuthContext.Provider value={{ accessToken: 'mock-coach', isPreview: true, isAuthenticated: true } as AuthContextValue}>
    <SubscriptionsPage api={subscriptionApi} items={items} plans={[]} rosterId={rosterId}
      onSelect={setSelected} onChange={updated => setItems(old => old.map(s => s.subscription_id === updated.subscription_id ? updated : s))}
      onDelete={id => setItems(old => old.filter(s => s.subscription_id !== id))}
      go={(page, query) => { if (page === 'subscriptions') { const next = new URLSearchParams(query); next.set('subscriptions', ''); if (fa) next.set('fa', ''); if (params.has('dark')) next.set('dark', ''); navigate('?' + next.toString()) } }}/>
    <output data-selected-subscription={selected ?? ''}/>
  </AuthContext.Provider>
}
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
  if (params.has('athlete')) return <main className="mx-auto max-w-6xl p-4">
      <button type="button" onClick={() => setSubscription(23)}>Switch mock subscription</button>
      <AuthContext.Provider value={auth}><SubscriptionFileActions subscription={{subscriptionId:subscription,planId:12,status:params.has('expired')?'EXPIRED':'ACTIVE',startsAt:'2020-01-01',endsAt:'2099-01-01',programRevision:2,deliveryStatus:'DELIVERED',requiredServices:['WORKOUT','NUTRITION'],publishedServices:['NUTRITION']}} detailed inlineProgram/></AuthContext.Provider>
  </main>
  // Match the real workspace's sidebar width, fixed frame and independently
  // scrollable content area; the sidebar/header themselves are not under test.
  return <main className="cw-canvas" dir={fa ? 'rtl' : 'ltr'} data-theme={params.has('dark') ? 'dark' : 'light'}>
    <div className="cw-shell">
      <aside className="cw-sidebar" aria-hidden="true"/>
      <div className="cw-main">
        <div className="cw-topbar" aria-hidden="true"/>
        <div className="cw-content">
          {params.has('catalog') ? <CoachCatalogPage token="mock-coach"/> : params.has('subscriptions') ? <SubscriptionFixture/> : away ? <button type="button" onClick={()=>navigate(location.pathname)}>Open mock program</button>
            : <CoachProgramDelivery item={detail} token="mock-coach" preview={false} onBusyChange={setBusy} onDirtyChange={setDirty} onChange={setDetail} draftRecovery={recovery}/>}
          <span hidden data-fixture-busy={busy}/>
        </div>
      </div>
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Fixture/></BrowserRouter>)
