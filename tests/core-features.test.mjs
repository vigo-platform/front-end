import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
test('finance and structured programs are core features without build-time switches', () => {
  const files = ['Dockerfile', 'compose.yml', '.env.example', '.github/workflows/docker-build-push.yml', '.github/workflows/frontend-checks.yml',
    'src/features/coach-finance/CoachFinancePage.tsx', 'src/features/coaches/pages/CoachWorkspacePage.tsx',
    'src/features/coaches/components/CoachProgramDelivery.tsx', 'src/features/purchases/components/SubscriptionFileActions.tsx',
    'src/features/purchases/pages/AthleteSubscriptionDetailPage.tsx']
  for (const file of files) assert.doesNotMatch(read(file), /VITE_(COACH_FINANCE|DYNAMIC_PROGRAM)_ENABLED|financeEnabled|dynamicProgramEnabled/, file)
  for (const feature of ['coach-finance','dynamic-program']) assert.equal(existsSync(new URL('src/features/'+feature+'/config.ts',root)), false)
  assert.match(read('src/features/coaches/pages/CoachWorkspacePage.tsx'), /const showFinance = !preview/)
  assert.match(read('src/features/coaches/components/CoachProgramDelivery.tsx'), /const showDynamic = !preview/)
  assert.match(read('src/app/router.tsx'), /path="finance"/)
})
