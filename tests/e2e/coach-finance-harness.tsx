// Dev-server fixture, with no production credentials or network access.
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import CoachAthleteManager, { type View } from '../../src/features/athlete-management/CoachAthleteManager'
import CoachFinancePage from '../../src/features/coach-finance/CoachFinancePage'
import { createAthleteApi } from '../../src/features/athlete-management/api'
import { apiRequest } from '../../src/shared/api/client'
import i18n from '../../src/i18n'
import '../../src/index.css'
import '../../src/features/coaches/pages/coach-workspace.css'
import '../../src/features/coaches/pages/coach-records.css'

const params = new URLSearchParams(location.search)
const fa = params.has('fa')
document.documentElement.lang = fa ? 'fa' : 'en'
document.documentElement.dir = fa ? 'rtl' : 'ltr'
if (params.has('dark')) document.documentElement.dataset.theme = 'dark'
await i18n.changeLanguage(fa ? 'fa' : 'en')
const roster = createAthleteApi(apiRequest, 'mock-coach')
export function DirectoryFixture() {
  const [view, setView] = useState<View>('athletes')
  const [selectedId, setSelectedId] = useState<number>()
  return <CoachAthleteManager api={roster} view={view} selectedId={selectedId} onViewChange={(tab, id) => { setView(tab); setSelectedId(id) }} showHeading={false} onOpenPrograms={() => undefined}/>
}
createRoot(document.getElementById('root')!).render(
  <main className="cw-canvas" dir={fa ? 'rtl' : 'ltr'} data-theme={params.has('dark') ? 'dark' : 'light'}>
    <div className="cw-shell"><aside className="cw-sidebar" aria-hidden="true"/>
      <div className="cw-main"><div className="cw-topbar" aria-hidden="true"/>
        <div className="cw-content">{params.has('directory') ? <DirectoryFixture/> : <CoachFinancePage token="mock-coach" roster={roster} rosterId={params.has('offline') ? 82 : undefined} back={() => location.assign(location.pathname)}/>}</div>
      </div>
    </div>
  </main>,
)
