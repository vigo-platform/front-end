import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { I18nextProvider } from 'react-i18next'
import { readFile } from 'node:fs/promises'

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  appType: 'custom',
})
after(() => server.close())
const { default: Workspace } = await server.ssrLoadModule('/src/features/coaches/pages/CoachWorkspacePage.tsx')
const { default: Assessment } = await server.ssrLoadModule('/src/features/assessment/pages/AssessmentPage.tsx')
const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
const { ThemeContext } = await server.ssrLoadModule('/src/shared/theme/ThemeContext.ts')
const { planService } = await server.ssrLoadModule('/src/features/coaches/services/plan.service.ts')
const { coachSubscriptionService } = await server.ssrLoadModule('/src/features/coaches/services/subscription.service.ts')
const { programErrorKey } = await server.ssrLoadModule('/src/features/coaches/utils/program.ts')
const { default: SubscriptionsPage } = await server.ssrLoadModule('/src/features/coaches/components/SubscriptionsPage.tsx')
const { RecordRow } = await server.ssrLoadModule('/src/features/athlete-management/CoachAthleteManager.tsx')
const { default: i18n } = await server.ssrLoadModule('/src/i18n.ts')
await i18n.changeLanguage('fa')

function render(path) {
  return renderToStaticMarkup(h(I18nextProvider, { i18n },
    h(ThemeContext.Provider, { value: { theme: 'light', resolvedTheme: 'light', setTheme() {} } },
      h(AuthContext.Provider, { value: { accessToken: 'test', isPreview: true } },
        h(MemoryRouter, { initialEntries: [path] },
          h(Routes, null,
            h(Route, { path: '/coach', element: h(Workspace, { isPreview: true }) },
              h(Route, { path: 'plans', element: h('div') }),
              h(Route, { path: 'athletes', element: h('div') }),
              h(Route, { path: 'plans/new', element: h('div') }),
              h(Route, { path: 'delivery', element: h('div') }),
              h(Route, { path: 'subscriptions', element: h('div') }),
              h(Route, { path: 'files', element: h('div') }),
              h(Route, { path: 'subscriptions/:subscriptionId/assessment', element: h(Assessment, { mode: 'coach' }) }),
            )
          )
        )
      )
    )
  ))
}

test('dashboard shortcuts are labeled and filtered coach views have one selected tab', () => {
  const overview = render('/coach')
  const metrics = overview.match(/<dl>([\s\S]*?)<\/dl>/)?.[1]
  assert.ok(metrics)
  assert.equal((metrics.match(/<button type="button" aria-label=/g) ?? []).length, 4)
  for (const path of ['/coach/delivery?status=pending', '/coach/delivery?status=delivered', '/coach/subscriptions?status=active']) {
    const page = render(path)
    const group = page.match(/class="cr-tabs"([\s\S]*?)<\/div>/)?.[1]
    assert.ok(group, path)
    assert.equal((group.match(/aria-pressed="true"/g) ?? []).length, 1)
    assert.equal((page.match(/aria-current="page"/g) ?? []).length, 1)
  }
})

test('direct coach assessment renders in the same shell and selects subscriptions navigation', async () => {
  const page = render('/coach/subscriptions/4/assessment')
  assert.equal((page.match(/class="cw-sidebar /g) ?? []).length, 1)
  assert.match(page, /aria-current="page"[^>]*>.*?اشتراک‌ها/)
  assert.match(page, /class="cw-content".*?ارزیابی ورزشکار/)
  assert.match(page, /href="\/coach\/subscriptions"/)
  assert.doesNotMatch(page, /cw-subnav/)
  const source = await readFile(new URL('../src/app/router.tsx', import.meta.url), 'utf8')
  assert.match(source, /<Route path="\/coach" element=.*?CoachWorkspacePage.*?>[\s\S]*?<Route path="subscriptions\/:subscriptionId\/assessment"/)
  assert.match(source, /<Navigate to="\/coach\/plans\?view=archived" replace/)
})

test('current and archived plans use one sidebar entry and distinct tabs with counts', () => {
  const current = render('/coach/plans')
  const archived = render('/coach/plans?view=archived')
  assert.match(current, /۱۵۰ هزار/)
  assert.match(current, /۸۹ هزار/)
  assert.match(archived, /۱۲۰ هزار/)
  assert.match(current, /class="cw-plan-grid cw-plans-grid"/)

  for (const page of [current, archived]) {
    const aside = page.match(/<aside[^>]* class="cw-sidebar [\s\S]*?<\/aside>/)?.[0]
    assert.ok(aside)
    assert.equal((aside.match(/پلن‌های من/g) ?? []).length, 1)
    assert.doesNotMatch(aside, /cw-subnav|archivedItems|create_plan/)
    assert.doesNotMatch(page, /(?:coachWorkspace|assessment)\.[\w.]+/, 'production translation keys must not leak into rendered UI')
    assert.match(page, /cw-plans-tabs/)
    assert.match(page, /ساخت پلن جدید/)
  }
  assert.match(current, /aria-pressed="true"[^>]*>.*?پلن‌های جاری.*?۲/)
  assert.match(current, /فیتنس حرفه‌ای/)
  assert.doesNotMatch(current, /تغذیه و فرم‌دهی/)
  assert.match(archived, /aria-pressed="true"[^>]*>.*?حذف‌شده‌ها.*?۱/)
  assert.match(archived, /تغذیه و فرم‌دهی/)
  assert.doesNotMatch(archived, /فیتنس حرفه‌ای/)
  assert.match(archived, /بازگردانی پلن/)
})

test('plan cards expose compact edit and shared-file actions, with recommendation and soft delete in the overflow menu',()=>{
  const page=render('/coach/plans')
  assert.match(page,/cw-plan-recommend-badge[^>]*>.*?پیشنهاد مربی/)
  assert.equal((page.match(/class="vg-glass-trigger"/g)??[]).length,2)
  assert.equal((page.match(/class="cw-plan-action cw-plan-action-primary"/g)??[]).length,2)
  assert.equal((page.match(/class="cw-plan-action cw-plan-action-secondary"/g)??[]).length,2)
  assert.match(page,/id="vg-sub-menu-plan-\d+" hidden=""[^>]*class="vg-glass-panel vg-sub-more-menu"/)
  assert.match(page,/class="vg-sub-menu-action"[^>]*>.*?پیشنهاد مربی/)
  assert.match(page,/class="vg-sub-menu-action is-delete"[^>]*>.*?<span>حذف<\/span>/)
  assert.match(page,/data-menu-keep-open=/)
  assert.match(page,/class="vg-glass-note"[^>]*>.*?قابل بازیابی/)
  assert.doesNotMatch(page,/انتخاب به‌عنوان پیشنهاد مربی|فعلاً با انتخاب پلن دیگری/)
  assert.match(page,/role="tooltip"[^>]*>.*?برای همیشه حذف نمی‌شود.*?بازیابی/)
  assert.doesNotMatch(page,/class="cw-plan-footer"/)
  const archived=render('/coach/plans?view=archived')
  assert.match(archived,/vg-sub-menu-action is-restore/)
  assert.doesNotMatch(archived,/vg-sub-menu-action is-delete|cw-plan-action-primary|data-menu-keep-open|vg-glass-note/)
})

test('removing a plan recommendation sends a bodyless authenticated DELETE and accepts an empty success response',async (t)=>{
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:204}))
  assert.equal(await planService.removeRecommendation('test-token',42),null)
  const [url,options]=fetchMock.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/v1/coaches/me/plans/42/recommendation'))
  assert.equal(options.method,'DELETE')
  assert.equal(options.body,undefined)
  assert.equal(options.headers.get('Authorization'),'Bearer test-token')
  assert.equal(options.headers.has('Content-Type'),false)
  fetchMock.mock.mockImplementation(async()=>new Response(JSON.stringify({code:'FORBIDDEN'}),{status:403}))
  await assert.rejects(planService.removeRecommendation('test-token',42),{status:403})
})

test('the create form still highlights the unified plans item', () => {
  const page = render('/coach/plans/new')
  assert.match(page, /aria-current="page"[^>]*>.*?پلن‌های من/)
  assert.match(page, /مشخصات پلن/)
  assert.doesNotMatch(page, /cw-subnav/)
})

test('assessment back link preserves a known coach workspace destination and rejects external destinations', () => {
  const pathname = '/coach/subscriptions/4/assessment'
  const fromDelivery = render({ pathname, state: { assessmentReturnTo: '/coach/delivery?subscriptionId=4' } })
  assert.match(fromDelivery, /href="\/coach\/delivery\?subscriptionId=4"/)
  const unsafe = render({ pathname, state: { assessmentReturnTo: '//example.com' } })
  assert.match(unsafe, /href="\/coach\/subscriptions"/)
  assert.doesNotMatch(unsafe, /href="\/\/example.com"/)
})

test('athlete program delivery shows only the required individual upload controls and read-only shared guide status', () => {
  const missing = render('/coach/delivery?subscriptionId=101')
  assert.match(missing, /راهنمای مشترک پلن/)
  assert.match(missing, /فایل ندارد/)
  assert.doesNotMatch(missing, /مدیریت در بخش فایل‌های مشترک|نیاز به فایل مشترک|برای انتشار، راهنمای مشترک/)
  assert.match(missing, /برنامه تمرینی/)
  assert.match(missing, /برنامه تغذیه/)
  assert.doesNotMatch(missing, /برنامه مصرف مکمل‌ها/)
  assert.equal((missing.match(/type="file"/g) ?? []).length, 2)
  assert.doesNotMatch(missing, /جدا کردن فایل|اتصال با شناسه فایل موجود|انتخاب فایل راهنمای مشترک/)
  const attached = render('/coach/delivery?subscriptionId=102')
  assert.match(attached, /فایل دارد/)
  assert.equal((attached.match(/type="file"/g) ?? []).length, 1)
  assert.doesNotMatch(attached, /مدیریت در بخش فایل‌های مشترک/)
})

test('shared guide is editable on the dedicated plan-files page', () => {
  const page = render('/coach/files?planId=10')
  assert.match(page, /راهنمای مشترک پلن‌ها/)
  assert.match(page, /انتخاب فایل راهنمای مشترک/)
  assert.equal((page.match(/type="file"/g) ?? []).length, 1)
  assert.match(page, /مشاهده برنامه اختصاصی/)
})

test('athlete history starts compact and assignment is collapsed; published subscriptions use a short latest-program action',()=>{
  const history=render('/coach/subscriptions?athleteId=127')
  assert.match(history,/تخصیص پلن جدید/)
  assert.match(history,/aria-expanded="false" aria-controls="vg-enrollment-panel"/)
  assert.doesNotMatch(history,/class="cw-card vg-enrollment-form"|ثبت اشتراک/)
  assert.match(history,/سوابق اشتراک‌ها/)
  assert.match(history,/آخرین برنامه/)
  assert.match(history,/اشتراک فعال/)
  assert.match(history,/تحویل شده/)
  assert.match(history,/data-status-tone="delivered">.*?class="vg-record-status-label">تحویل شده/)
  assert.match(history,/data-status-tone="active">.*?class="vg-record-status-label">اشتراک فعال/)
  assert.match(history,/class="vg-subscription-card"/)
  assert.doesNotMatch(history,/برنامه اختصاصی ورزشکار/)
})

test('explicit program actions open subscriptions; history is in a collapsed menu only on global cards',()=>{
  const global=render('/coach/subscriptions')
  assert.doesNotMatch(global,/data-program-link="true"/)
  assert.match(global,/<button[^>]*class="vg-sub-action is-primary"[^>]*>/)
  assert.match(global,/vg-glass-trigger[^>]*aria-expanded="false" aria-controls="vg-sub-menu-\d+"/)
  assert.match(global,/id="vg-sub-menu-\d+" hidden=""[^>]*class="vg-glass-panel vg-sub-more-menu"/)
  assert.match(global,/class="vg-sub-menu-action vg-sub-history-trigger"[^>]*aria-label="سوابق شاگرد: سارا احمدی"/)
  const scoped=render('/coach/subscriptions?athleteId=125')
  assert.doesNotMatch(scoped,/data-program-link="true"/)
  assert.match(scoped,/<button[^>]*class="vg-sub-action is-primary"[^>]*>/)
  assert.doesNotMatch(scoped,/vg-sub-history-trigger/)
})

test('subscription ledger keeps compact accessible program actions, lifecycle and validity visible', () => {
  const page = render('/coach/subscriptions')
  const primary = [...page.matchAll(/<button[^>]*class="vg-sub-action is-primary"[^>]*aria-label="([^"]+)"[^>]*data-tooltip="([^"]+)"[^>]*>(.*?)<\/button>/g)]
  assert.equal(primary.length, 5)
  for (const [, label, tooltip, content] of primary) {
    assert.equal(label, tooltip)
    assert.match(content, /^<svg/)
    assert.ok(!content.includes(label))
    assert.ok(page.includes(`class="vg-sub-menu-action cr-program-menu-action"`))
  }
  assert.match(page, /data-source="COACH_ASSIGNED"/)
  assert.match(page, /data-variant="primary" data-status-tone="delivered">.*?class="vg-record-status-label">تحویل شده<\/span><\/span><span[^>]*data-variant="secondary" data-status-tone="active">.*?class="vg-record-status-label">اشتراک فعال/)
  assert.equal((page.match(/<progress /g) ?? []).length, 3)
  assert.match(page, /class="cr-validity" data-expiring="true"/)
  const closed = render('/coach/subscriptions?status=closed')
  assert.doesNotMatch(closed, /<progress /)
  const delivery = render('/coach/delivery')
  assert.doesNotMatch(delivery, /cr-program-menu-action|cr-validity/)
})


test('coach lists keep secondary metadata collapsed and offer a roster shortcut', () => {
  for (const path of ['/coach/subscriptions', '/coach/delivery']) {
    const page = render(path)
    const details = [...page.matchAll(/class="cr-details" id="([^"]+)" hidden=""/g)]
    assert.ok(details.length > 0)
    for (const [,id] of details) assert.ok(page.includes('aria-expanded="false" aria-controls="' + id + '"'))
    assert.match(page, /مشاهده شاگرد/)
    assert.doesNotMatch(page, /athleteManagement:|dynamicProgram\.progress/)
  }
  assert.match(render('/coach/delivery?subscriptionId=101'), /مشاهده شاگرد/)
  const history = render('/coach/athletes?view=invitations&athleteId=125')
  assert.match(history, /class="vigo-roster-scope"/)
  assert.match(history, /aria-pressed="true"[^>]*>[^<]*<svg[^>]*>.*?دعوت‌نامه‌ها/)
})

test('subscription delete accepts empty 204, uses the subscription ID and forwards server conflicts',async t=>{
  const fetchMock=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:204}))
  assert.equal(await coachSubscriptionService.remove('coach-token',301),undefined)
  const [url,options]=fetchMock.mock.calls[0].arguments
  assert.ok(url.endsWith('/api/v1/coaches/me/subscriptions/301'))
  assert.equal(options.method,'DELETE')
  assert.equal(options.body,undefined)
  assert.equal(options.cache,'no-store')
  assert.equal(options.headers.get('Authorization'),'Bearer coach-token')
  assert.equal(options.headers.has('Content-Type'),false)
  await coachSubscriptionService.remove('coach-token',301)
  fetchMock.mock.mockImplementation(async()=>new Response(JSON.stringify({code:'SUBSCRIPTION_PAYMENT_PENDING'}),{status:409}))
  await assert.rejects(coachSubscriptionService.remove('coach-token',301),error=>error.status===409&&programErrorKey(error)==='coachUi.program.SUBSCRIPTION_PAYMENT_PENDING')
  fetchMock.mock.mockImplementation(async()=>new Response(JSON.stringify({code:'NOT_FOUND'}),{status:404}))
  await assert.rejects(coachSubscriptionService.remove('coach-token',301),{status:404})
  fetchMock.mock.mockImplementation(async()=>new Response(JSON.stringify({code:'SUBSCRIPTION_OVERLAP'}),{status:409}))
  await assert.rejects(coachSubscriptionService.enroll('coach-token',56,{planId:12,assessmentRequired:false,idempotencyKey:crypto.randomUUID(),basicInfo:{ageYears:28,heightCm:178.5,weightKg:75.2}}),error=>error.status===409&&programErrorKey(error)==='coachUi.program.SUBSCRIPTION_OVERLAP')
})

test('delete action is available for purchased, assigned and closed subscriptions, but not pending payments',()=>{
  const current={roster_athlete_id:2,athlete_id:4,athlete_display_name:'Test',plan_id:12,plan_title:'Plan',subscription_status:'ACTIVE',workflow_status:'WAITING_FOR_PROGRAM',starts_at:'2020-01-01',ends_at:'2099-01-01',program_revision:0,required_services:[]}
  const items=[
    {...current,subscription_id:1,source:'SITE_PURCHASE'},
    {...current,subscription_id:2,source:'COACH_ASSIGNED'},
    {...current,subscription_id:3,source:'COACH_ASSIGNED',subscription_status:'CANCELLED'},
    {...current,subscription_id:4,source:'SITE_PURCHASE',subscription_status:'PENDING_PAYMENT'},
  ]
  const markup=renderToStaticMarkup(h(I18nextProvider,{i18n},
    h(AuthContext.Provider,{value:{accessToken:'test',isPreview:true}},h(MemoryRouter,null,
      h(SubscriptionsPage,{items,plans:[],api:{},onSelect(){},onChange(){},onDelete(){},go(){}})))))
  const buttons=markup.match(/<button[^>]*class="vg-sub-menu-action is-delete"[^>]*>/g)
  assert.equal(buttons.length,4)
  assert.equal(buttons.filter(button=>button.includes('disabled=""')).length,1)
  assert.match(markup,/حذف اشتراک/)
  assert.match(markup,/تا تعیین تکلیف پرداخت/)
})

test('program directory never opens a subscription automatically and detail occupies its own view with a safe back destination',()=>{
  const index=render('/coach/delivery')
  assert.match(index,/vg-program-directory/)
  assert.match(index,/vg-program-row/)
  assert.match(index,/آماده‌سازی برنامه/)
  assert.match(index,/data-status-tone="pending">در انتظار برنامه/)
  assert.match(index,/data-status-tone="delivered">تحویل شده/)
  assert.doesNotMatch(index,/vg-delivery-header|type="file"|انتشار نسخه/)
  const filtered=render('/coach/delivery?status=pending&q=سارا')
  assert.match(filtered,/سارا احمدی/)
  assert.doesNotMatch(filtered,/مهسا کریمی/)
  const detail=render('/coach/delivery?subscriptionId=101&returnTo=%2Fcoach%2Fsubscriptions%3FathleteId%3D125')
  assert.match(detail,/بازگشت به اشتراک‌ها/)
  assert.match(detail,/vg-program-detail-page/)
  assert.match(detail,/vg-delivery-header/)
  assert.doesNotMatch(detail,/vg-program-directory|vg-program-row/)
  const unsafe=render('/coach/delivery?subscriptionId=101&returnTo=%2F%2Fexample.com')
  assert.match(unsafe,/بازگشت به برنامه‌ها/)
  const invalid=render('/coach/delivery?subscriptionId=9999')
  assert.match(invalid,/برنامه پیدا نشد/)
  assert.doesNotMatch(invalid,/vg-program-directory/)
})

test('athlete rows use a compact icon shortcut with tooltip and semantic status, including archive and invitations', () => {
  const athlete = {
    id: 125, userId: 501, firstName: 'Test', lastName: 'Athlete',
    email: 'athlete@example.test', phoneNumber: null, source: 'COACH_ADDED',
    status: 'CONNECTED', archived: false, createdAt: '2026-01-01T00:00:00Z',
  }
  const renderRow = record => renderToStaticMarkup(h(I18nextProvider, { i18n }, h(RecordRow, {
    record, history() {}, programs() {}, open() {},
  })))
  for (const [status, tone] of [['CONNECTED','delivered'], ['INVITED','pending'], ['MANUAL','draft'], ['INVITATION_EXPIRED','neutral'], ['INVITATION_REVOKED','danger']]) {
    const row = renderRow({ ...athlete, status })
    const action = row.match(/<button[^>]*class="vg-sub-action is-primary"[^>]*aria-label="([^"]+)"[^>]*data-tooltip="([^"]+)"[^>]*>(.*?)<\/button>/)
    assert.ok(action, status)
    assert.ok(action[1].includes('Test Athlete'))
    assert.ok(action[2].length > 0)
    assert.match(action[3], /^<svg[^>]*aria-hidden="true"/)
    assert.match(row, new RegExp('class="vg-record-status" data-variant="primary" data-status-tone="' + tone + '"'))
    assert.match(row, /class="vg-record-status-icon" aria-hidden="true"/)
    assert.match(row, /class="vg-record-status-label">[^<]+<\/span>/)
  }
  assert.doesNotMatch(renderRow({ ...athlete, archived: true }), /class="vg-sub-action is-primary"/)
  const { source: _source, archived: _archived, ...invitation } = athlete
  assert.doesNotMatch(renderRow({ ...invitation, athleteId: 125, expiresAt: '2026-01-03T00:00:00Z', status: 'PENDING' }), /class="vg-sub-action is-primary"/)
})
