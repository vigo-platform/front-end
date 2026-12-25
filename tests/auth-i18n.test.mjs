import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import ts from 'typescript'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom' })
after(() => server.close())
const { default: productionI18n } = await server.ssrLoadModule('/src/i18n.ts')
const i18n = createInstance()
await i18n.init({ lng: 'en', resources: productionI18n.store.data, fallbackLng: false, interpolation: { escapeValue: false } })

const authRoot = new URL('../src/features/auth/', import.meta.url)
const files = readdirSync(authRoot, { recursive: true }).filter(file => /\.tsx?$/.test(file))
test('auth components use semantic keys that exist in both languages', () => {
  const keys = new Set()
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(new URL(file, authRoot), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    function visit(node) {
      if (ts.isStringLiteralLike(node) && /^(?:auth\.|common\.|errors\.|athleteManagement:|ui\.)/.test(node.text)) keys.add(node.text)
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  assert.ok(keys.size > 60)
  for (const key of keys) {
    assert.doesNotMatch(key, /^ui\./, key)
    for (const lng of ['en', 'fa']) {
      assert.ok(i18n.exists(key, { lng }), lng + ': ' + key)
      assert.ok(i18n.t(key, { lng, channel: 'email', time: '01:12' }).trim())
    }
  }
})

test('login, registration, password reset and OTP controls render translated content', async () => {
  const { default: Login } = await server.ssrLoadModule('/src/features/auth/components/OtpLoginIdentifierStep.tsx')
  const { default: Register } = await server.ssrLoadModule('/src/features/auth/components/RegisterIdentifierStep.tsx')
  const { default: Reset } = await server.ssrLoadModule('/src/features/auth/components/PasswordResetIdentifierStep.tsx')
  const { default: Password } = await server.ssrLoadModule('/src/features/auth/components/PasswordLoginForm.tsx')
  const { AuthCodeInput } = await server.ssrLoadModule('/src/features/auth/components/AuthControls.tsx')
  const { AuthContext } = await server.ssrLoadModule('/src/features/auth/context/auth-context.ts')
  const { AuthOptionsSkeleton } = await server.ssrLoadModule('/src/shared/components/feedback/LoadingStates.tsx')
  const channels = ['EMAIL', 'PHONE']
  const noop = () => {}
  const props = { channels, availableChannels: channels, activeChannel: 'EMAIL', channel: 'EMAIL', isConfigLoading: false, isLoginDisabled: false, isRegistrationDisabled: false, configError: '', errorMessage: '', retrySeconds: 0, requestBlocked: false, isLoading: false, identifier: '', onIdentifierChange: noop, onChannelChange: noop, onSubmit: noop, onUsePassword: noop }
  function render(Component, props) {
    return renderToStaticMarkup(createElement(I18nextProvider, { i18n },
      createElement(AuthContext.Provider, { value: { isAuthenticated: false, signIn: noop } },
        createElement(MemoryRouter, null, createElement(Component, props)))))
  }
  for (const lng of ['en', 'fa']) {
    await i18n.changeLanguage(lng)
    const cases = [
      [Login, props, ['auth.welcomeBack', 'common.emailAddress', 'auth.continueOtp']],
      [Register, { ...props, activeChannel: 'PHONE' }, ['auth.createYourAccount', 'common.phoneNumber', 'common.continue']],
      [Reset, props, ['auth.resetPasswordTitle', 'auth.sendVerificationCode', 'common.signIn']],
      [Password, { identifier: 'example@example.com', onUseOtp: noop }, ['auth.passwordLoginTitle', 'auth.password', 'common.signIn']],
      [AuthCodeInput, { value: '', onChange: noop }, ['auth.verificationCode', 'auth.codeHint']],
      [AuthOptionsSkeleton, {}, ['auth.loadingOptions']],
    ]
    for (const [Component, componentProps, keys] of cases) {
      const html = render(Component, componentProps)
      for (const key of keys) assert.ok(html.includes(i18n.t(key)), lng + ': ' + key)
      assert.doesNotMatch(html, /(?:auth|common|ui)\.[a-z][A-Za-z]+(?=[<"\s])/)
    }
  }
})

test('safe error keys translate after changing language and preserve cooldown handling', async () => {
  const { ApiError } = await server.ssrLoadModule('/src/shared/api/client.ts')
  const { getUserErrorKey, getUserErrorMessage } = await server.ssrLoadModule('/src/shared/api/user-error.ts')
  const error = new ApiError('raw backend diagnostic', 'INVALID_REQUEST', 400, { errors: { email: 'raw backend field message' } }, 72)
  const key = getUserErrorKey(error, 'errors.login')
  assert.equal(key, 'errors.invalidIdentifier')
  const messages = []
  for (const lng of ['en', 'fa']) {
    await i18n.changeLanguage(lng)
    const message = i18n.t(key)
    messages.push(message)
    assert.equal(getUserErrorMessage(error, i18n.t, 'errors.login', false), message)
    assert.equal(getUserErrorMessage(error, i18n.t, 'errors.login'), message + ' ' + i18n.t('errors.retryAfter', { seconds: 72 }))
    assert.doesNotMatch(message, /raw backend/)
  }
  assert.notEqual(messages[0], messages[1])
  assert.equal(getUserErrorKey(new TypeError(), 'errors.login'), 'errors.connection')
  assert.equal(getUserErrorKey(new Error(), 'errors.action'), 'errors.action')
  // Render-time lookup keeps stored errors reactive to the language.
  for (const file of ['pages/LoginPage.tsx', 'pages/RegisterPage.tsx', 'pages/ForgotPasswordPage.tsx', 'components/PasswordLoginForm.tsx']) {
    const source = readFileSync(new URL(file, authRoot), 'utf8')
    assert.match(source, /const errorMessage = errorKey \? t\(errorKey\) : ''/)
    assert.doesNotMatch(source, /setErrorKey\(t\(/)
  }
})
