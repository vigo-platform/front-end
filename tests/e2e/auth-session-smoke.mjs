// Production SSR + actual browser, with synthetic auth/user responses only.
// Build first; run with CHROME_PATH set to a Chromium executable.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const chromePath = process.env.CHROME_PATH
if (!chromePath) throw new Error('Set CHROME_PATH to run this browser smoke test')
const profile = await mkdtemp(join(tmpdir(), 'vigo-auth-smoke-'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: '0' }, windowsHide: true })
const chromium = spawn(chromePath, ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...(process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), 'about:blank'], { windowsHide: true })
let ws

async function until(work, message, timeout = 8000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try { const result = await work(); if (result) return result } catch { /* Navigation can destroy the current JS context. */ }
    await delay(50)
  }
  throw new Error(message)
}

try {
  let log = ''
  server.stdout.on('data', chunk => { log += chunk })
  server.stderr.on('data', chunk => { log += chunk })
  const port = await until(() => /Frontend listening on (\d+)/.exec(log)?.[1], 'Frontend startup failed: ' + log)
  const base = `http://127.0.0.1:${port}`
  const debugPort = await until(async () => (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0], 'Chromium did not start')
  const pages = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()
  ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  let id = 0
  const pending = new Map(), calls = [], errors = []
  let holdNextProfile = false, releaseProfile, profileUnavailable = false
  function cdp(method, params = {}) {
    return new Promise((resolve, reject) => {
      const requestId = ++id
      pending.set(requestId, { resolve, reject })
      ws.send(JSON.stringify({ id: requestId, method, params }))
    })
  }
  const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh', tokenType: 'Bearer', accessExpiresIn: 1000, refreshExpiresIn: 3600 }
  ws.addEventListener('message', async event => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const request = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) request?.reject(new Error(message.error.message))
      else request?.resolve(message.result)
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text)
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const detail = message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ')
      if (/hydrat|Minified React error #(?:418|423|425)/i.test(detail)) errors.push(detail)
    }
    if (message.method !== 'Fetch.requestPaused') return
    const { requestId, request } = message.params
    const path = new URL(request.url).pathname
    if (request.method !== 'OPTIONS') calls.push(path)
    const headers = [ { name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: base }, { name: 'Access-Control-Allow-Headers', value: '*' }, { name: 'Access-Control-Allow-Methods', value: 'GET, POST, OPTIONS' } ]
    let data = {}, status = 200, code
    if (request.method === 'OPTIONS') data = null
    else if (path.endsWith('/auth/settings')) data = { loginEnabled: true, registerEnabled: true, emailNotificationEnabled: true, smsNotificationEnabled: true, defaultOtpChannel: 'EMAIL' }
    else if (path.endsWith('/login-password')) {
      if (JSON.parse(request.postData).password === 'bad-password') { status = 401; code = 'INVALID_CREDENTIALS' }
      else data = { step: 'SUCCESS', tokens }
    } else if (path.endsWith('/login-otp-email')) data = { step: 'OTP_REQUIRED', challenge: { mfaToken: 'test-otp' } }
    else if (path.endsWith('/auth/verify')) data = { step: 'SUCCESS', tokens }
    else if (path.endsWith('/auth/refresh')) {
      if (JSON.parse(request.postData).refreshToken === 'revoked-refresh') { status = 401; code = 'SESSION_EXPIRED' }
      else data = { ...tokens, accessToken: 'rotated-access' }
    }
    else if (path.endsWith('/users/me')) {
      const auth = Object.entries(request.headers).find(([key]) => key.toLowerCase() === 'authorization')?.[1]
      if (holdNextProfile) {
        holdNextProfile = false
        await new Promise(resolve => { releaseProfile = resolve })
        releaseProfile = undefined
      }
      if (profileUnavailable) { status = 503; code = 'USER_SERVICE_UNAVAILABLE' }
      else if (auth === 'Bearer expired-access' || auth === 'Bearer revoked-access') { status = 401; code = 'SESSION_EXPIRED' }
      else data = { userId: 7, displayName: 'Test Coach', role: 'COACH', status: 'ACTIVE' }
    }
    else if (path.endsWith('/coaches/me')) return // Deliberately never respond: must not block authentication or dashboard.
    else if (path.includes('/notification/')) data = { items: [], unread_count: 0 }
    try { await cdp('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: headers, body: Buffer.from(JSON.stringify({ success: status === 200, data, code })).toString('base64') }) } catch { /* Request may have been cancelled by navigation. */ }
  })
  await cdp('Page.enable')
  await cdp('Runtime.enable')
  await cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/*' }] })
  const evaluate = async expression => {
    const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
    return result.result.value
  }
  const navigate = async path => { await cdp('Page.navigate', { url: base + path }) }
  const waitFor = (expression, message) => until(() => evaluate(expression), message)
  const visible = selector => `(() => { const el = document.querySelector(${JSON.stringify(selector)}); return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible' && Number(getComputedStyle(el).opacity) > 0 })()`
  const insideViewport = selector => `(${visible(selector)}) && (() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 })()`
  const profileCalls = () => calls.filter(path => path.endsWith('/users/me')).length
  const fill = async (selector, value) => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus(); document.querySelector(${JSON.stringify(selector)}).select()`)
    await cdp('Input.insertText', { text: value })
  }
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 2, mobile: true })
  await navigate('/')
  await waitFor(insideViewport('.nav-account:not([data-initializing]) a[href="/register"]'), 'Guest header not restored visibly on a small phone')
  assert.equal(profileCalls(), 0, 'Guests must not make an authenticated profile request')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await click('.nav-menu')
  await waitFor(visible('.public-mobile-menu[open] .nav-sheet-auth a[href="/login"]'), 'Guest mobile menu did not show sign-in')
  await waitFor(visible('.public-mobile-menu[open] .nav-sheet-auth a[href="/register"]'), 'Guest mobile menu did not show registration')
  await click('.nav-sheet-close')
  await navigate('/login')
  await waitFor(`!!document.querySelector('#identifier')`, 'Login form did not open')
  await fill('#identifier', 'synthetic@example.test')
  await click('button[value="password"]')
  await waitFor(`!!document.querySelector('#password-login-password')`, 'Password form did not open')
  await fill('#password-login-password', 'bad-password')
  await click('form button[type="submit"]')
  await waitFor(`!!document.querySelector('.auth-error [role="alert"]') && !document.querySelector('#password-login-password').disabled`, 'Wrong-password error did not settle')
  await fill('#password-login-password', 'correct-password')
  await click('form button[type="submit"]')
  await waitFor(`location.pathname === '/coach' && !!document.querySelector('.cw-topbar')`, 'Password login did not reach coach dashboard while optional profile was hanging')
  assert.ok(calls.includes('/api/v1/coaches/me'))
  // Cold document navigation with stored credentials: the profile request must
  // be sent exactly once, with a visible status before it completes, and the
  // dashboard CTA must replace it in this same document, without a reload.
  const beforeRestore = profileCalls()
  holdNextProfile = true
  await navigate('/')
  await until(() => releaseProfile, 'First document load did not request the stored account profile')
  await waitFor(visible('.nav-actions .nav-session-pending'), 'Stored session had no visible restoring status')
  assert.equal(await evaluate(visible('.nav-account a[href="/register"]')), false, 'Do not flash guest actions for a saved session')
  const documentStart = await evaluate('performance.timeOrigin')
  releaseProfile()
  await waitFor(insideViewport('.nav-dashboard[href="/dashboard"]'), 'Stored session header did not recover visibly on first load')
  assert.equal(await evaluate('performance.timeOrigin'), documentStart, 'Restoring a session must not reload the document')
  assert.equal(profileCalls() - beforeRestore, 1, 'Only one authenticated profile request is needed')
  await click('.nav-menu')
  await waitFor(visible('.public-mobile-menu[open] .nav-sheet-account[href="/dashboard"]'), 'Signed-in mobile menu did not show dashboard')
  assert.equal(await evaluate(visible('.public-mobile-menu[open] .nav-sheet-auth')), false)
  await click('.nav-sheet-close')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 2, mobile: true })
  await waitFor(insideViewport('.nav-dashboard[href="/dashboard"]'), 'Dashboard button is clipped on a small phone')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await evaluate("localStorage.removeItem('vigo.accessToken'); localStorage.removeItem('vigo.refreshToken')")
  await navigate('/login')
  await waitFor(`!!document.querySelector('#identifier')`, 'OTP login form did not open')
  await fill('#identifier', 'synthetic@example.test')
  await click('button[value="otp"]')
  await waitFor(`!!document.querySelector('#otp')`, 'OTP verification did not open')
  await fill('#otp', '123456')
  await waitFor(`location.pathname === '/coach' && !!document.querySelector('.cw-topbar')`, 'OTP login did not reach coach dashboard')
  assert.equal(calls.filter(path => path.endsWith('/auth/verify')).length, 1)
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await evaluate("localStorage.setItem('vigo.accessToken', 'expired-access')")
  await navigate('/')
  await waitFor(`${insideViewport('.nav-dashboard[href="/dashboard"]')} && localStorage.getItem('vigo.accessToken') === 'rotated-access'`, 'Expired session did not restore visibly on desktop')
  assert.equal(calls.filter(path => path.endsWith('/auth/refresh')).length, 1)
  await evaluate("localStorage.setItem('vigo.accessToken', 'revoked-access'); localStorage.setItem('vigo.refreshToken', 'revoked-refresh')")
  await navigate('/for-athletes')
  await waitFor(visible('.nav-account:not([data-initializing]) a[href="/login"]'), 'Invalid session did not return to desktop guest sign-in')
  await waitFor(visible('.nav-account:not([data-initializing]) a[href="/register"]'), 'Invalid session did not return to desktop guest registration')
  assert.equal(await evaluate("localStorage.getItem('vigo.accessToken')"), null)

  // An existing public document must adopt a login in another tab without
  // reloading. The storage event is informational; the actual stored pair is read.
  const beforeTabLogin = profileCalls()
  const tabDocument = await evaluate('performance.timeOrigin')
  await evaluate("localStorage.setItem('vigo.refreshToken', 'test-refresh'); localStorage.setItem('vigo.accessToken', 'test-access'); window.dispatchEvent(new StorageEvent('storage', { key: 'vigo.accessToken' }))")
  await waitFor(visible('.nav-dashboard[href="/dashboard"]'), 'Existing tab did not adopt a new stored account')
  assert.equal(await evaluate('performance.timeOrigin'), tabDocument)
  assert.equal(profileCalls() - beforeTabLogin, 1)
  await evaluate("localStorage.removeItem('vigo.accessToken'); localStorage.removeItem('vigo.refreshToken'); window.dispatchEvent(new StorageEvent('storage', { key: 'vigo.accessToken' }))")
  await waitFor(visible('.nav-account a[href="/login"]'), 'Existing tab did not reflect logout')

  // A transient profile outage should settle the header but not erase a valid
  // stored session. When connectivity returns, recover on the same document.
  await evaluate("localStorage.setItem('vigo.refreshToken', 'test-refresh'); localStorage.setItem('vigo.accessToken', 'test-access')")
  profileUnavailable = true
  await navigate('/')
  await waitFor(visible('.nav-account:not([data-initializing]) a[href="/login"]'), 'Temporary profile outage left header stuck')
  assert.equal(await evaluate("localStorage.getItem('vigo.accessToken')"), 'test-access', 'Temporary profile outage erased stored session')
  const afterOutage = await evaluate('performance.timeOrigin')
  const beforeReconnect = profileCalls()
  profileUnavailable = false
  await evaluate("window.dispatchEvent(new Event('online'))")
  await waitFor(visible('.nav-dashboard[href="/dashboard"]'), 'Stored session did not recover when connectivity returned')
  assert.equal(await evaluate('performance.timeOrigin'), afterOutage)
  assert.equal(profileCalls() - beforeReconnect, 1)
  // Simulate restricted auth storage (e.g. browser settings/webview). A session
  // can still work in memory, but it must not pretend to survive a reload.
  await evaluate("localStorage.removeItem('vigo.accessToken'); localStorage.removeItem('vigo.refreshToken')")
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `for (const method of ['getItem','setItem','removeItem']) { const original = Storage.prototype[method]; Storage.prototype[method] = function(key, ...args) { if (key === 'vigo.accessToken' || key === 'vigo.refreshToken') throw new DOMException('Storage denied', 'SecurityError'); return original.call(this,key,...args) } }` })
  await navigate('/')
  await waitFor(`!!document.querySelector('.nav-account:not([data-initializing]) a[href="/register"]')`, 'Restricted storage left guest header stuck')
  await navigate('/login')
  await waitFor(`!!document.querySelector('#identifier')`, 'Restricted storage prevented login form')
  await fill('#identifier', 'synthetic@example.test')
  await click('button[value="password"]')
  await waitFor(`!!document.querySelector('#password-login-password')`, 'Password form did not open with restricted storage')
  await fill('#password-login-password', 'correct-password')
  await click('form button[type="submit"]')
  await waitFor(`location.pathname === '/coach' && !!document.querySelector('.cw-topbar')`, 'Restricted storage prevented login')
  assert.deepEqual(errors, [], 'Browser exceptions')
  console.log('PASS: first-load mobile/desktop header and menu, one saved-account request, no reload, wrong password, password/OTP, expired/revoked session, tab sync, reconnect and restricted storage with hanging coach profile')
} finally {
  ws?.close()
  chromium.kill()
  server.kill()
}
