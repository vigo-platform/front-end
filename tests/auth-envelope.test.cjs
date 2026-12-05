// Isolated test of the real Auth service using a stubbed shared HTTP client.
// No credentials or network. Use the repo's TypeScript when installed.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { execFileSync } = require('node:child_process')
let ts
try { ts = require('typescript') } catch { ts = require(path.join(execFileSync('npm', ['root', '-g'], {encoding:'utf8'}).trim(), 'typescript')) }
const source = fs.readFileSync(path.join(__dirname, '../src/features/auth/services/auth.service.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { target:ts.ScriptTarget.ES2023, module:ts.ModuleKind.CommonJS } }).outputText
function service(responder) {
  const calls=[]; const module={exports:{}}
  vm.runInNewContext(compiled,{module,exports:module.exports,require(name){assert.equal(name,'../../../shared/api/client');return {apiRequest:async(...args)=>{calls.push(args);return responder(...args)}}},Error})
  return { auth:module.exports.authService,calls }
}
const request = {identifier:'test@example.invalid',password:'synthetic-fixture'}
const code = {mfaToken:'fixture',otp:'000000'}
const methods = [ ['password', a=>a.loginWithPassword(request), '/login-password'], ['otp verification', a=>a.verifyOtp(code), '/verify'], ['registration completion', a=>a.completeSignup({registrationToken:'fixture',password:'synthetic-fixture'}), '/register/complete'], ['refresh', a=>a.refreshToken({refreshToken:'fixture'}), '/refresh'], ['logout', a=>a.logout('fixture'), '/logout'] ]
for (const [name,call,endpoint] of methods) {
  test(`${name}: false-success or null envelope is rejected`,async()=>{for(const response of [null,{success:false,data:{step:'SUCCESS'}},{}]){const {auth,calls}=service(()=>response);await assert.rejects(call(auth),/Invalid authentication response/);assert.equal(calls[0][0],'/api/v1/auth'+endpoint);assert.equal(calls.length,1)}})
  test(`${name}: preserves successful response and existing HTTP method`,async()=>{const response={success:true,data:null};const {auth,calls}=service(()=>response);assert.equal(await call(auth),response);assert.equal(calls[0][0],'/api/v1/auth'+endpoint);assert.equal(calls[0][1].method,'POST')})
}
test('401, 403 and network failures propagate unchanged',async()=>{for(const err of [Object.assign(new Error('401'),{status:401}),Object.assign(new Error('403'),{status:403}),new TypeError('offline')]){const {auth}=service(()=>{throw err});await assert.rejects(auth.loginWithPassword(request),e=>e===err)}})
test('logout permits successful void envelope without a data property',async()=>{const response={success:true};const {auth}=service(()=>response);assert.equal(await auth.logout('fixture'),response)})
