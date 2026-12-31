import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { fetchCatalog, createSitemap } from '../server/sitemap.mjs'

const built = existsSync(new URL('../dist-server/entry-server.js', import.meta.url))
const profile = (id, name) => ({ coachId:id, displayName:name, headline:'Strength coach', bio:'A professional public coaching profile and training program.', specialties:['Strength'], experienceYears:4, certifications:[], plans:[{ id:1,title:'Monthly plan',price:1000,currency:'IRR',durationDays:30,features:[] }], status:'APPROVED' })
const listing = (id, name) => ({ coachId:id, displayName:name, headline:'Strength', bio:'Coaching', specialties:['Strength'], experienceYears:4, activeAthletesCount:3, has_active_plan:true, price:1000, currency:'IRR' })
const plan = id => ({ id:1,coach_id:id,title:'Monthly plan',summary:'Personalized training with regular feedback.',description:'A tailored workout program',price:1000,currency:'IRR',duration_days:30,first_delivery_days:2,includes:[],features:[],general_fields:[] })

// Catalog pagination and incomplete upstream failure independent of a build.
test('sitemap catalog includes all coaches beyond 500, dedupes and fails on a partial fetch', async () => {
  const coaches = Array.from({length:601},(_,i)=>listing(i+1,`Coach ${i+1}`))
  const api = { directory: async (page,size)=>({page,size,totalElements:coaches.length,totalPages:Math.ceil(coaches.length/size),content:coaches.slice(page*size,(page+1)*size)}), coach:async id=>({plans:[{id:1}]}) }
  const entries = await fetchCatalog(api)
  assert.ok(entries.some(item=>item.path==='/coaches/601'))
  assert.ok(entries.some(item=>item.path==='/coaches/601/plans/1'))
  assert.ok(entries.some(item=>item.path==='/coaches?page=31'))
  assert.equal(new Set(entries.map(item=>item.path)).size,entries.length)
  await assert.rejects(fetchCatalog({...api, coach:async id=>{if(id===2) throw Error('unavailable');return {plans:[]}}}),/unavailable/)
  const sitemap = createSitemap(api,'https://vigoapp.ir',0)
  assert.match(await sitemap(),/coaches\/601\/plans\/1/)
})

test('production HTTP SSR: fresh data, metadata, pagination, status codes, and API passthrough', {skip:!built}, async t => {
  const coaches = new Map(Array.from({length:21},(_,i)=>[i+1,`Coach ${i+1}`]))
  let outage=false
  let extraPlan = null
  const api = http.createServer(async (req,res)=>{
    const url = new URL(req.url,'http://mock')
    const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
    if(url.pathname==='/api/echo') {
      let body=''; for await(const part of req) body+=part
      return send(201,{body,auth:req.headers.authorization})
    }
    if(outage) return send(503,{success:false})
    if(url.pathname==='/api/v1/coaches') {
      const page=Number(url.searchParams.get('page')),size=Number(url.searchParams.get('size'))
      const all=[...coaches].map(([id,name])=>listing(id,name))
      return send(200,{success:true,data:{page,size,totalElements:all.length,totalPages:Math.ceil(all.length/size),content:all.slice(page*size,(page+1)*size)}})
    }
    const match=/^\/api\/v1\/coaches\/(\d+)\/(card|plan\/[12])$/.exec(url.pathname)
    if(!match || !coaches.has(Number(match[1]))) return send(404,{success:false})
    const id=Number(match[1])
    if (match[2] === 'card') {
      const data = profile(id,coaches.get(id))
      if (id === 1 && extraPlan) data.plans.push(extraPlan)
      return send(200,{success:true,data})
    }
    if (match[2] === 'plan/2') return id === 1 && extraPlan ? send(200,{success:true,data:extraPlan}) : send(404,{success:false})
    return send(200,{success:true,data:plan(id)})
  })
  api.listen(0,'127.0.0.1'); await once(api,'listening')
  t.after(()=>{api.close();api.closeAllConnections()})
  const upstream=`http://127.0.0.1:${api.address().port}`
  const child=spawn(process.execPath,['server/index.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:'0',SSR_API_BASE_URL:upstream,GATEWAY_URL:upstream,SITEMAP_TTL_MS:'0'},stdio:['ignore','pipe','pipe']})
  t.after(()=>{child.kill()})
  let output=''
  const port=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(`server startup timed out: ${output}`)),10000)
    child.stdout.on('data',chunk=>{output+=chunk;const m=/Frontend listening on (\d+)/.exec(output);if(m){clearTimeout(timer);resolve(Number(m[1]))}})
    child.stderr.on('data',chunk=>{output+=chunk})
    child.on('exit',code=>{clearTimeout(timer);reject(Error(`server exited ${code}: ${output}`))})
  })
  const get=async (path,options={})=>{const response=await fetch(`http://127.0.0.1:${port}${path}`,{redirect:'manual',...options});return {status:response.status,headers:response.headers,body:await response.text()}}
  const indexable=result=>{assert.equal(result.status,200,output);assert.match(result.body,/<h1\b/);assert.match(result.body,/<meta name="robots" content="index,follow/);assert.match(result.body,/id="vigo-public-data"/);assert.equal((result.body.match(/<h1\b/g)||[]).length,1)}
  const home=await get('/');indexable(home);assert.match(home.body,/Organization/)
  indexable(await get('/coaches/apply'))
  indexable(await get('/for-coaches'))
  indexable(await get('/for-athletes'))
  const directory=await get('/coaches');indexable(directory);assert.match(directory.body,/href="\/coaches\?page=2"/)
  const second=await get('/coaches?page=2');indexable(second);assert.match(second.body,/rel="canonical" href="https:\/\/vigoapp\.ir\/coaches\?page=2"/);assert.match(second.body,/Coach 21/)
  assert.equal((await get('/coaches?page=999')).status,404)
  assert.equal((await get('/coaches/001')).headers.get('location'),'/coaches/1')
  assert.equal((await get('/coaches//1')).headers.get('location'),'/coaches/1')
  assert.equal((await get('/assets/missing.js')).status,404)
  assert.equal((await get('/coaches/0')).status,404)
  const coach=await get('/coaches/1');indexable(coach);assert.match(coach.body,/Coach 1/);assert.match(coach.body,/ProfilePage/)
  const detail=await get('/coaches/1/plans/1');indexable(detail);assert.match(detail.body,/Monthly plan/);assert.match(detail.body,/Coach 1/)
  extraPlan = {...plan(1), id:2, title:'New public plan', is_active:true}
  const newPlan = await get('/coaches/1/plans/2'); indexable(newPlan); assert.match(newPlan.body,/New public plan/)
  assert.match((await get('/sitemap.xml')).body,/coaches\/1\/plans\/2/)
  extraPlan = {...extraPlan, title:'Updated public plan', price:2000}
  assert.match((await get('/coaches/1/plans/2')).body,/Updated public plan/)
  extraPlan = {...extraPlan, is_archived:true}
  assert.equal((await get('/coaches/1/plans/2')).status,404)
  assert.doesNotMatch((await get('/sitemap.xml')).body,/coaches\/1\/plans\/2/)
  assert.doesNotMatch((await get('/coaches/1')).body,/Updated public plan/)
  coaches.set(22,'New coach');const added=await get('/coaches/22');indexable(added);assert.match(added.body,/New coach/)
  coaches.set(22,'Changed coach <script>');const edited=await get('/coaches/22');indexable(edited);assert.match(edited.body,/Changed coach &lt;script&gt;/);assert.doesNotMatch(edited.body,/Changed coach <script>/)
  assert.match((await get('/sitemap.xml')).body,/coaches\/22/)
  coaches.delete(22);const removed=await get('/coaches/22');assert.equal(removed.status,404,output);assert.match(removed.body,/noindex/);assert.doesNotMatch(removed.body,/rel="canonical"/);assert.doesNotMatch((await get('/sitemap.xml')).body,/coaches\/22/)
  const privateRoute=await get('/athlete/orders/1');assert.equal(privateRoute.status,200);assert.match(privateRoute.body,/noindex,nofollow/);assert.match(privateRoute.body,/<div id="root"><\/div>/)
  assert.equal((await get('/no-such-page')).status,404)
  const proxy=await get('/api/echo',{method:'POST',headers:{Authorization:'Bearer mock','Content-Type':'text/plain'},body:'test upload'});assert.equal(proxy.status,201);assert.deepEqual(JSON.parse(proxy.body),{body:'test upload',auth:'Bearer mock'})
  outage=true;assert.equal((await get('/coaches/1')).status,503);assert.equal((await get('/sitemap.xml')).status,503);assert.equal((await get('/')).status,200)
})
