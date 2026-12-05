import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionController } from '../src/features/auth/context/session-controller.ts'

// All identifiers and token strings are synthetic; no HTTP or real credentials.
const pair = (label) => ({ tokenType: 'Bearer', accessToken: `fixture-access-${label}`, refreshToken: `fixture-refresh-${label}`, accessExpiresIn: 60, refreshExpiresIn: 600 })
const coach = { user_id: '42', role: 'COACH', status: 'ACTIVE', email: 'coach@example.invalid', created_at: '' }
const athlete = { user_id: '43', role: 'ATHLETE', status: 'ACTIVE', email: 'athlete@example.invalid', created_at: '' }
const error = (status, code) => Object.assign(new Error('fixture error'), { status, code })
const deferred = () => { let resolve, reject; const promise = new Promise((a,b)=>{resolve=a;reject=b}); return { promise, resolve, reject } }
function fixture({ stored = null, profile = async () => coach, refresh = async () => ({ success:true, data:pair('rotated') }), logout = async () => {}, saveError = false, readError = false, clearError = false } = {}) {
  let persisted = stored
  let serial = Promise.resolve()
  let loginCount = 0
  const calls = { profile:0, refresh:0, logout:0, save:0, clear:0, delay:[] }
  const c = createSessionController({
    read: () => { if(readError) throw Error('storage unavailable'); return persisted },
    save: p => { calls.save++; if(saveError) throw Error('write unavailable'); persisted = p },
    createSessionId: () => 'test-login-' + ++loginCount,
    withSessionLock(work) {
      const next = serial.then(work)
      serial = next.catch(() => {})
      return next
    },
    clear: () => { calls.clear++; if(clearError) throw Error('clear unavailable'); persisted = null },
    getProfile: async token => { calls.profile++; return profile(token) },
    refresh: async token => { calls.refresh++; return refresh(token) },
    logout: async token => { calls.logout++; return logout(token) },
    isApiError: (e,status,code) => e?.status===status && (code===undefined || e?.code===code),
    delay: async ms => { calls.delay.push(ms) },
  })
  return { c, calls, stored:()=>persisted, setStored:v=>{persisted=v} }
}
const guest = c => { const s=c.getSnapshot(); assert.equal(s.user,null); assert.equal(s.accessToken,null); assert.equal(s.isInitializing,false) }

test('sign-in publishes neither access token nor user before verified profile', async()=>{const p=deferred();const f=fixture({profile:()=>p.promise});const login=f.c.signIn(pair('a'));assert.equal(f.c.getSnapshot().user,null);assert.equal(f.c.getSnapshot().accessToken,null);assert.equal(f.stored(),null);p.resolve(coach);await login;assert.equal(f.c.getSnapshot().user,coach);assert.equal(f.stored().accessToken,pair('a').accessToken)})
test('failed profile retrieval clears previous session and never saves new pair',async()=>{const f=fixture({stored:pair('old'),profile:async()=>{throw error(403)}});await assert.rejects(f.c.signIn(pair('a')));guest(f.c);assert.equal(f.stored(),null);assert.equal(f.calls.save,0);assert.equal(f.calls.refresh,0)})
test('new sign-in 401 is not retried as refresh',async()=>{const f=fixture({profile:async()=>{throw error(401)}});await assert.rejects(f.c.signIn(pair('a')));guest(f.c);assert.equal(f.calls.refresh,0)})
test('invalid token pair does not call profile or persist anything',async()=>{for(const invalid of [{...pair('a'),tokenType:'Basic'},{...pair('a'),accessToken:''},{...pair('a'),refreshExpiresIn:-1},null]){const f=fixture();await assert.rejects(f.c.signIn(invalid));guest(f.c);assert.equal(f.calls.profile,0);assert.equal(f.stored(),null)}})
test('profile readiness retry is bounded and uses documented two seconds',async()=>{let n=0;const f=fixture({profile:async()=>{if(++n<4)throw error(404,'PROFILE_NOT_READY');return coach}});await f.c.signIn(pair('a'));assert.deepEqual(f.calls.delay,[2000,2000,2000]);assert.equal(f.calls.profile,4)})
test('exhausted profile readiness clears local state',async()=>{const f=fixture({profile:async()=>{throw error(404,'PROFILE_NOT_READY')}});await assert.rejects(f.c.signIn(pair('a')));guest(f.c);assert.equal(f.calls.profile,4);assert.equal(f.stored(),null)})
test('ordinary 404 and 403 never enter profile-readiness retries',async()=>{for(const e of [error(404,'NOT_FOUND'),error(403,'PROFILE_NOT_READY')]){const f=fixture({profile:async()=>{throw e}});await assert.rejects(f.c.signIn(pair('a')));assert.equal(f.calls.profile,1);assert.equal(f.calls.delay.length,0)}})
test('restore valid session validates server profile before authentication',async()=>{const f=fixture({stored:pair('a')});await f.c.restore();assert.equal(f.c.getSnapshot().user,coach);assert.equal(f.calls.refresh,0);assert.equal(f.calls.save,0)})
test('restore 401 rotates once and validates rotated profile',async()=>{const f=fixture({stored:pair('a'),profile:async t=>{if(t===pair('a').accessToken)throw error(401);return coach}});await f.c.restore();assert.equal(f.calls.refresh,1);assert.equal(f.calls.profile,2);assert.equal(f.stored().accessToken,pair('rotated').accessToken)})
test('duplicate restore (StrictMode-style) shares one in-flight request',async()=>{const p=deferred();const f=fixture({stored:pair('a'),profile:()=>p.promise});const a=f.c.restore(),b=f.c.restore();assert.equal(a,b);p.resolve(coach);await Promise.all([a,b]);assert.equal(f.calls.profile,1)})
test('restore 403 clears session and does not rotate',async()=>{const f=fixture({stored:pair('a'),profile:async()=>{throw error(403)}});await f.c.restore();guest(f.c);assert.equal(f.calls.refresh,0);assert.equal(f.stored(),null)})
test('restore second 401 ends session without refresh loop',async()=>{const f=fixture({stored:pair('a'),profile:async()=>{throw error(401)}});await f.c.restore();guest(f.c);assert.equal(f.calls.refresh,1);assert.equal(f.calls.profile,2);assert.equal(f.stored(),null)})
test('partial persisted pair fails closed',async()=>{const f=fixture({stored:{accessToken:pair('a').accessToken}});await f.c.restore();guest(f.c);assert.equal(f.stored(),null);assert.equal(f.calls.profile,0)})
test('same-tab concurrent refresh is single-flight, with account mounted while waiting',async()=>{const p=deferred();const f=fixture({refresh:()=>p.promise});await f.c.signIn(pair('a'));const a=f.c.refreshSession(),b=f.c.refreshSession();assert.equal(a,b);assert.equal(f.c.getSnapshot().user,coach);assert.equal(f.c.getSnapshot().isInitializing,false);p.resolve({success:true,data:pair('b')});assert.equal(await a,true);assert.equal(f.calls.refresh,1);assert.equal(f.stored().refreshToken,pair('b').refreshToken)})
test('refresh false-success, malformed, expired grant or network failure clear session',async()=>{for(const refresh of [async()=>({success:false,data:pair('b')}),async()=>null,async()=>({success:true,data:{...pair('b'),refreshToken:''}}),async()=>{throw error(401)},async()=>{throw error(403)},async()=>{throw new TypeError('offline')}]){const f=fixture({refresh});await f.c.signIn(pair('a'));assert.equal(await f.c.refreshSession(),false);guest(f.c);assert.equal(f.stored(),null);assert.equal(f.calls.refresh,1)}})
test('refresh cannot adopt a different account',async()=>{const f=fixture({profile:async t=>t===pair('a').accessToken?coach:athlete});await f.c.signIn(pair('a'));assert.equal(await f.c.refreshSession(),false);guest(f.c);assert.equal(f.stored(),null)})
test('logout clears local state immediately, even if revocation is slow or fails',async()=>{const p=deferred();const f=fixture({logout:()=>p.promise});await f.c.signIn(pair('a'));const out=f.c.signOut();guest(f.c);await new Promise(setImmediate);assert.equal(f.stored(),null);p.reject(error(401));await out;guest(f.c);assert.equal(f.calls.logout,1)})
test('late profile response after logout cannot restore session',async()=>{const p=deferred();const f=fixture({profile:()=>p.promise});const login=f.c.signIn(pair('a'));await f.c.signOut();p.resolve(coach);await assert.rejects(login,/superseded/);guest(f.c);assert.equal(f.stored(),null)})
test('late profile response cannot overwrite another account',async()=>{const p=deferred();const f=fixture({profile:async t=>t===pair('a').accessToken?p.promise:athlete});const first=f.c.signIn(pair('a'));await f.c.signIn(pair('b'));p.resolve(coach);await assert.rejects(first,/superseded/);assert.equal(f.c.getSnapshot().user,athlete);assert.equal(f.stored().accessToken,pair('b').accessToken)})
test('late refresh response after logout cannot save rotated pair',async()=>{const p=deferred();const f=fixture({refresh:()=>p.promise});await f.c.signIn(pair('a'));const ref=f.c.refreshSession();await new Promise(setImmediate);const out=f.c.signOut();guest(f.c);p.resolve({success:true,data:pair('b')});assert.equal(await ref,false);await out;guest(f.c);assert.equal(f.stored(),null)})
test('late logout completion never clears a newer account',async()=>{const p=deferred();const f=fixture({profile:async t=>t===pair('a').accessToken?coach:athlete,logout:()=>p.promise});await f.c.signIn(pair('a'));const out=f.c.signOut();await f.c.signIn(pair('b'));p.resolve();await out;assert.equal(f.c.getSnapshot().user,athlete);assert.equal(f.stored().accessToken,pair('b').accessToken)})
test('stale restore response cannot erase a newer sign-in',async()=>{const p=deferred();const f=fixture({stored:pair('a'),profile:async t=>t===pair('a').accessToken?p.promise:athlete});const restore=f.c.restore();await f.c.signIn(pair('b'));p.reject(error(401));await restore;assert.equal(f.c.getSnapshot().user,athlete);assert.equal(f.stored().accessToken,pair('b').accessToken);assert.equal(f.calls.refresh,0)})
test('profile updates are scoped to current generation, identity and role',async()=>{const f=fixture();await f.c.signIn(pair('a'));const old=f.c.getSnapshot().generation;await f.c.signIn(pair('b'));f.c.updateUser({...coach,display_name:'stale'},old);assert.notEqual(f.c.getSnapshot().user.display_name,'stale');const gen=f.c.getSnapshot().generation;f.c.updateUser(athlete,gen);f.c.updateUser({...coach,role:'ADMIN'},gen);assert.equal(f.c.getSnapshot().user,coach);f.c.updateUser({...coach,display_name:'fresh'},gen);assert.equal(f.c.getSnapshot().user.display_name,'fresh')})
test('external storage event hides old account and does not erase external session',async()=>{const f=fixture();await f.c.signIn(pair('a'));f.setStored(pair('b'));f.c.syncExternalSession();guest(f.c);await f.c.signOut();assert.equal(f.stored().accessToken,pair('b').accessToken);assert.equal(f.calls.logout,0)})
test('external event invalidates an in-flight response',async()=>{const p=deferred();const f=fixture({profile:()=>p.promise});const login=f.c.signIn(pair('a'));await new Promise(setImmediate);f.setStored(pair('b'));f.c.syncExternalSession();p.resolve(coach);await assert.rejects(login,/Another tab signed in/);guest(f.c);assert.equal(f.stored().accessToken,pair('b').accessToken)})
test('unavailable storage never creates an authenticated in-memory state',async()=>{const f=fixture({saveError:true});await assert.rejects(f.c.signIn(pair('a')));guest(f.c);const f2=fixture({readError:true});await f2.c.restore();guest(f2.c)})
test('logout still hides account when local storage removal throws',async()=>{const f=fixture({clearError:true});await f.c.signIn(pair('a'));await f.c.signOut();guest(f.c);assert.equal(f.calls.logout,1);assert.notEqual(f.stored(),null)})
