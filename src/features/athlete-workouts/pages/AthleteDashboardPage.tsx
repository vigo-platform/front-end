import { useEffect, useState } from 'react'

type Row = Record<string, any>
const paths: Record<string,string> = { logo:'M2 12h5l3-7 4 14 3-7h5', user:'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', moon:'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z', file:'M13 2H5v20h14V8Z M13 2v6h6 M8 13h8 M8 17h6', folder:'M2 7V5h7l2 2h11v13H2Z', down:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4', arrow:'m9 5 7 7-7 7', link:'m10 13 4-4 M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0 M16 8l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0' }
function Icon({name,size=20}:{name:string,size?:number}) {return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>}
const notifications = '/notification/notifications'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm font-medium disabled:opacity-60 enabled:hover:bg-[var(--soft)]'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#c5f56c] px-5 text-sm font-semibold text-[#142211] hover:bg-[#d4ff87] disabled:opacity-65'
const card = 'rounded-[26px] bg-[var(--card)] p-5 sm:p-7'
export default function App() {
 const [en,lang]=useState(false),[dark,theme]=useState(false),[tab,nav]=useState(0)
 const t=(fa:string,english:string)=>en?english:fa
 const [connection,connect]=useState({base:'',token:'',sub:''})
 const [draft,setDraft]=useState(connection),[modal,setModal]=useState(''),[liveProfile,setProfile]=useState<Row|null>(null),[form,setForm]=useState<Row>({})
 const [liveFiles,setFiles]=useState<Row[]>([]),[liveNotes,setNotes]=useState<Row[]>([]),[liveUnread,setUnread]=useState<number|null>(null),[liveTotal,setTotal]=useState<number|null>(null)
 const [page,setPage]=useState(0),[np,setNp]=useState(0),[pages,setPages]=useState(0),[detail,setDetail]=useState<Row|null>(null),[active,setActive]=useState(''),[program,setProgram]=useState<Row|null>(null)
 const [error,setError]=useState(false),[busy,setBusy]=useState(false),[avatarBroken,breakAvatar]=useState(false)
 const online=!!connection.token
 const daysAgo=(days:number)=>new Date(Date.now()-days*86400000).toISOString()
 const sample=t('نمونه','Sample')
 const profile=online?liveProfile:{userId:'sample-athlete',email:'niloufar@example.com',displayName:t('نیلوفر رضایی','Niloufar Rezaei'),phone:'+98 912 000 0000',avatarUrl:'',birthDate:'1998-06-18',gender:t('زن','Female'),role:t('ورزشکار','Athlete'),status:t('پروفایل نمونه','Sample profile'),createdAt:daysAgo(45),updatedAt:daysAgo(2)}
 const files=online?liveFiles:[
   t('برنامه استقامت · هفته چهارم','Endurance plan · Week 4'),
   t('راهنمای گرم‌کردن','Warm-up guide'),
   t('چک‌لیست ریکاوری','Recovery checklist'),
 ].map((title,i)=>({file_id:`sample-${i}`,coach_id:'sample-coach',athlete_id:'sample-athlete',title,category:`PDF · ${sample}`,description:t('سند نمونه از مربی.','Sample coaching document.'),latest_version:i===0?3:1,content_type:'application/pdf',size_bytes:245760,created_at:daysAgo(i+8),updated_at:daysAgo(i+1)}))
 const notes=online?liveNotes:[
   {id:'sample-plan',title:t('برنامه جدید آماده است','Your updated plan is ready'),body:t('نسخه سوم برنامه استقامت در بخش فایل‌ها قرار گرفت.','Revision three of your endurance plan is in My files.')},
   {id:'sample-recovery',title:t('راهنمای ریکاوری اضافه شد','Recovery guide added'),body:t('چک‌لیست ریکاوری بعد از تمرین را مرور کنید.','Review the checklist for post-training recovery.')},
 ].map((note,i)=>({...note,body:`${sample} · ${note.body}`,created_at:daysAgo(i+1),read_at:daysAgo(i)}))
 const total=online?liveTotal:files.length, unread=online?liveUnread:0
 function openFile(file:Row){
   if(active===file.file_id){setActive('');return}
   setActive(file.file_id);setDetail(null)
   if(online){void run(async()=>setDetail(await request(`/files/${encodeURIComponent(file.file_id)}`)));return}
   setDetail({versions:Array.from({length:file.latest_version},(_,i)=>({version:file.latest_version-i,original_name:`${file.file_id}.pdf`,content_type:file.content_type,size_bytes:file.size_bytes,checksum_sha256:'',change_note:sample,uploaded_by:file.coach_id,uploaded_at:daysAgo(i+1)}))})
 }
 const date=(s?:string)=>s&&!Number.isNaN(Date.parse(s))?new Intl.DateTimeFormat(en?'en':'fa-IR',{dateStyle:'medium'}).format(new Date(s)):'—'
 const num=(n:number|null)=>n===null?'—':new Intl.NumberFormat(en?'en':'fa-IR').format(n)
 async function request(path:string,options:RequestInit={},binary=false) {
   const response=await fetch(`${connection.base.replace(/\/+$/,'')}/api/v1${path}`,{...options,headers:{Authorization:`Bearer ${connection.token}`,...options.headers}})
   if(!response.ok)throw new Error(String(response.status))
   if(binary)return response
   const body=await response.text()
   if(!body)return null
   const json=JSON.parse(body)
   return 'data' in json?json.data:json
 }
 useEffect(()=>{document.documentElement.lang=en?'en':'fa';document.documentElement.dir=en?'ltr':'rtl'},[en])
 useEffect(()=>{
   if(!online)return
   let current=true
   const load=(url:string,apply:(value:Row)=>void)=>request(url).then(value=>{if(current)apply(value)}).catch(()=>{if(current)setError(true)})
   void load('/users/me',v=>{setProfile(v);breakAvatar(false)})
   void load(`/files?page=${page}&size=8`,v=>{setFiles(v.content??[]);setTotal(v.total_elements);setPages(v.total_pages)})
   void load(`${notifications}?page=${np}&size=20`,v=>setNotes(v.items??[]))
   void load(`${notifications}/unread-count`,v=>setUnread(v.unread_count))
   return ()=>{current=false}
 },[connection,page,np])
 useEffect(()=>{
   if(!modal)return
   const dialog=document.querySelector('dialog')
   dialog?.showModal()
   return ()=>dialog?.close()
 },[modal])
 async function run(action:()=>Promise<void>){setBusy(true);setError(false);try{await action()}catch{setError(true)}finally{setBusy(false)}}
 function connectionDialog(){setDraft(connection);setModal('connect')}
 const downloadProgram=()=>run(async()=>{
   const v=await request(`/users/me/subscriptions/${encodeURIComponent(connection.sub)}/program/download-url`)
   const url=new URL(v.url,connection.base||location.origin)
   if(!['http:','https:'].includes(url.protocol))throw new Error()
   setProgram(v);const a=document.createElement('a');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.click()
 })
 const downloadFile=(id:string,version?:number,name?:string)=>run(async()=>{
   const r:Response=await request(`/files/${encodeURIComponent(id)}/download${version==null?'':`?version=${encodeURIComponent(version)}`}`,{},true)
   const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=name||r.headers.get('Content-Disposition')?.match(/filename="?([^";]+)/i)?.[1]||id;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 })
 const tabs=[t('نمای کلی','Overview'),t('فایل‌های من','My files'),t('اعلان‌ها','Notifications'),t('پروفایل','Profile')]
 const empty=(icon:string,title:string,copy:string)=><div className="flex min-h-36 flex-col items-center justify-center gap-2 px-4 py-5 text-center"><span className="grid size-11 place-items-center rounded-2xl bg-[var(--soft)] text-[var(--muted)]"><Icon name={icon}/></span><p className="font-semibold">{title}</p><p className="text-sm text-[var(--muted)]">{copy}</p></div>
 const fileList=(list:Row[])=>list.length?list.map(f=><div key={f.file_id} className="border-b border-[var(--line)] last:border-0">
  <button aria-expanded={active===f.file_id} onClick={()=>openFile(f)} className="flex min-h-16 w-full items-center gap-3 py-2 text-start"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--soft)]"><Icon name="file"/></span><span className="min-w-0 flex-1 break-words"><strong className="block">{f.title}</strong><span className="text-sm text-[var(--muted)]">{f.category} · {date(f.updated_at)}</span></span><Icon name="arrow" size={16}/></button>
  {active===f.file_id&&<div className="space-y-3 pb-4"><p className="text-sm">{f.description}</p><button className={button} disabled={busy||!online} onClick={()=>void downloadFile(f.file_id)}><Icon name="down" size={16}/>{t('دانلود آخرین نسخه','Download latest')}</button><h3 className="font-semibold">{t('تاریخچه نسخه‌ها','Version history')}</h3>{detail?.versions?.map((v:Row)=><div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--soft)] p-3 text-sm" key={v.version}><span className="break-all">{num(v.version)} · {v.original_name} · {date(v.uploaded_at)} {v.change_note&&`· ${v.change_note}`}</span><button className={button} disabled={busy||!online} onClick={()=>void downloadFile(f.file_id,v.version,v.original_name)}>{t('دانلود','Download')}</button></div>)}</div>}
 </div>):empty('folder',t('فایلی برای نمایش نیست','No files to display'),online?t('فایل‌های مربی در این بخش نمایش داده می‌شوند.','Files from your coach appear here.'):t('برای مشاهده فایل‌ها به حساب خود متصل شوید.','Connect your account to view your files.'))
 const noteList=(list:Row[])=>list.length?list.map(n=><article className="border-b border-[var(--line)] py-4 last:border-0" key={n.id}><div className="flex items-center gap-2"><strong>{n.title}</strong>{!n.read_at&&<span className="rounded-full bg-[var(--soft)] px-2 py-1 text-xs">{t('خوانده‌نشده','Unread')}</span>}</div><p className="my-1 text-sm break-words">{n.body}</p><div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]">{date(n.created_at)}{!n.read_at&&<button className={button} disabled={busy} onClick={()=>void run(async()=>{await request(`${notifications}/${encodeURIComponent(n.id)}/read`,{method:'PATCH'});setNotes(old=>old.map(item=>item.id===n.id?{...item,read_at:new Date().toISOString()}:item));setUnread((await request(`${notifications}/unread-count`)).unread_count)})}>{t('علامت به‌عنوان خوانده‌شده','Mark as read')}</button>}</div></article>):empty('bell',t('اعلانی برای نمایش نیست','No notifications to display'),t('پیام‌ها و به‌روزرسانی‌های شما اینجا نمایش داده می‌شوند.','Your messages and updates will appear here.'))
 const avatar=profile?.avatarUrl&&!avatarBroken?<img className="size-full rounded-full object-cover" src={new URL(profile.avatarUrl,connection.base||location.origin).href} alt="" onError={()=>breakAvatar(true)}/>:<Icon name="user"/>
 return <div className="min-h-screen bg-[#8f9bad] p-2 sm:p-4 lg:p-5" data-dark={dark}>
 <div className="mx-auto min-h-[calc(100svh-40px)] max-w-[1536px] rounded-[28px] border border-white/30 bg-[var(--shell)] px-4 pt-4 text-[var(--ink)] sm:px-7 lg:px-9">
 <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-[var(--line)] pb-3">
  <button onClick={()=>nav(0)} className="flex min-h-11 items-center gap-2 font-bold"><span className="grid size-9 place-items-center rounded-xl bg-[#c5f56c] text-[#142211]"><Icon name="logo"/></span>{t('مسیر ورزشکار','Athlete Track')}</button>
  <nav aria-label={t('ناوبری اصلی','Main navigation')} className="order-last flex w-full flex-wrap gap-x-5 sm:gap-x-7 lg:order-none lg:w-auto">{tabs.map((label,i)=><button key={i} aria-current={tab===i?'page':undefined} className={`min-h-11 border-b-2 text-sm ${tab===i?'border-[#c5f56c] font-bold':'border-transparent text-[var(--muted)]'}`} onClick={()=>{nav(i);if(i===1)setPage(0);if(i===2)setNp(0)}}>{label}</button>)}</nav>
  <div className="flex items-center gap-2"><button className={button} onClick={()=>lang(!en)}>{en?'فارسی':'English'}</button><button className={`${button} w-11 !px-0`} aria-label={t('تغییر تم','Toggle dark mode')} aria-pressed={dark} onClick={()=>theme(!dark)}><Icon name="moon" size={18}/></button><button className={`${button} relative w-11 !px-0`} aria-label={t('اعلان‌ها','Notifications')} onClick={()=>nav(2)}><Icon name="bell" size={18}/>{!!unread&&<span className="absolute end-1 top-1 size-2 rounded-full bg-[#c5f56c]"/>}</button><button className={`${button} w-11 overflow-hidden !px-0`} aria-label={t('پروفایل','Profile')} onClick={()=>nav(3)}>{avatar}</button></div>
 </header>
 <main className="py-6">
 <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-sm font-semibold text-[var(--accent)]">{t('فضای ورزشکار','ATHLETE WORKSPACE')}</p><h1 className="text-3xl font-bold tracking-[-0.035em] sm:text-4xl">{tabs[tab===0?0:tab]===tabs[0]?t('داشبورد ورزشکار','Athlete dashboard'):tabs[tab]}</h1><p className="mt-2 text-sm text-[var(--muted)]">{t('برنامه تمرینی، فایل‌ها و اعلان‌های شما در یک جا.','Your training program, files, and notifications in one place.')}</p></div><button className={button} onClick={connectionDialog}><span className={`size-2 rounded-full ${online?'bg-emerald-600':'bg-[#c5f56c]'}`}/>{online?t('تنظیمات اتصال','Connection settings'):t('اتصال به حساب','Connect account')}</button></div>
 {error&&<p role="alert" className="mb-4 rounded-xl border border-[var(--line)] p-3 text-sm text-[var(--accent)]">{t('درخواست انجام نشد. اتصال، توکن و دسترسی سرویس را بررسی کنید.','Request failed. Check the API address, token, and service access.')}</p>}
 {tab===0?<div className="grid gap-5 lg:grid-cols-[1.46fr_1fr]">
 <div className="grid gap-5">
 <section className={`${card} training-card !bg-[#0b1510] relative isolate flex min-h-[324px] flex-col overflow-hidden`}>
 <div aria-hidden="true" className="training-photo pointer-events-none absolute inset-y-0 end-0 -z-10 w-[63%]"/>
 <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]"><Icon name="file" size={23}/></div>
 <p className="mb-1 text-sm font-medium text-[var(--muted)]">{t('برنامه اختصاصی شما','YOUR PERSONAL PROGRAM')}</p><h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t('برنامه تمرینی','Training program')}</h2><p className="mt-3 max-w-sm text-sm leading-7 text-[var(--muted)]">{t('آخرین نسخه برنامه تمرینی خود را از طریق اشتراک دریافت کنید.','Download the latest training program for your subscription.')}</p>
 <div className="mt-auto flex flex-wrap items-center gap-3 pt-6"><button className={primary} disabled={busy||!online||!connection.sub} onClick={()=>void downloadProgram()}><Icon name="down" size={17}/>{t('دانلود برنامه','Download program')}</button><span className="rounded-full bg-[var(--soft)] px-3 py-2 text-sm">{program?t(`نسخه ${program.program_revision}`,`Revision ${program.program_revision}`):connection.sub?t('نسخه پس از دریافت','Revision after download'):t('شناسه اشتراک تنظیم نشده','Subscription ID not set')}</span></div>
 </section>
 <div className="grid gap-5 sm:grid-cols-2">
 <section className={`${card} flex flex-col items-start gap-3`}><h2 className="font-bold">{t('پروفایل من','My profile')}</h2><div className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--soft)]">{avatar}</span><div className="min-w-0 break-all"><strong>{profile?.displayName||t('حساب ورزشکار','Athlete account')}</strong><p className="text-sm text-[var(--muted)]">{profile?.email||t('اطلاعات حساب','Account information')}</p></div></div><button className={`${button} mt-auto`} onClick={()=>nav(3)}>{t('مشاهده پروفایل','View profile')}</button></section>
 <section className={`${card} account-summary !bg-[var(--summary)]`}><h2 className="font-bold">{t('خلاصه حساب','Account at a glance')}</h2><div className="mt-5 grid grid-cols-2 gap-3">{[[total,t('فایل‌ها','Files')],[unread,t('اعلان خوانده‌نشده','Unread notifications')]].map(([n,label],i)=><div key={i} className="border-s-2 border-[var(--accent)] ps-3"><div className="text-2xl font-bold">{num(n as number|null)}</div><div className="text-sm text-[var(--muted)]">{label}</div></div>)}</div></section>
 </div></div>
 <div className="grid content-start gap-5"><section className={`${card} !bg-transparent !px-0 lg:!px-3`}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{t('فایل‌های اخیر','Recent files')}</h2><button className={button} onClick={()=>{setPage(0);nav(1)}}>{t('مشاهده همه','View all')}</button></div><div className="mt-3 rounded-2xl border border-[var(--line)] px-3">{fileList(files.slice(0,3))}</div></section>
 <section className={card}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{tabs[2]}</h2><button className={button} onClick={()=>{setNp(0);nav(2)}}>{t('مشاهده همه','View all')}</button></div>{noteList(notes.slice(0,2))}</section></div>
 </div>:<section className={card}>
 {tab===1?<>{fileList(files)}{pages>1&&<div className="mt-4 flex items-center gap-3"><button className={button} disabled={!page} onClick={()=>setPage(page-1)}>{t('قبلی','Previous')}</button><span>{num(page+1)} / {num(pages)}</span><button className={button} disabled={page+1>=pages} onClick={()=>setPage(page+1)}>{t('بعدی','Next')}</button></div>}</>:tab===2?<>{noteList(notes)}{(np>0||notes.length===20)&&<div className="mt-4 flex gap-3"><button className={button} disabled={!np} onClick={()=>setNp(np-1)}>{t('قبلی','Previous')}</button><button className={button} disabled={notes.length<20} onClick={()=>setNp(np+1)}>{t('بعدی','Next')}</button></div>}</>:profile?<><dl className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{[['displayName',t('نام نمایشی','Display name')],['email',t('ایمیل','Email')],['phone',t('تلفن','Phone')],['birthDate',t('تاریخ تولد','Birth date')],['gender',t('جنسیت','Gender')],['role',t('نقش','Role')],['status',t('وضعیت','Status')],['createdAt',t('زمان ایجاد','Created')],['updatedAt',t('آخرین تغییر','Last updated')]].map(([key,label])=><div key={key}><dt className="text-sm text-[var(--muted)]">{label}</dt><dd className="break-all font-semibold">{key.endsWith('At')||key==='birthDate'?date(profile[key]):profile[key]||'—'}</dd></div>)}</dl><button className={`${primary} mt-6`} onClick={()=>{if(!online){connectionDialog();return}setForm(profile);setModal('profile')}}>{online?t('ویرایش پروفایل','Edit profile'):t('اتصال به حساب','Connect account')}</button></>:empty('user',t('پروفایل در دسترس نیست','Profile unavailable'),t('برای مشاهده اطلاعات پروفایل به حساب خود متصل شوید.','Connect your account to view your profile.'))}
 </section>}
 <footer className="mt-6 flex flex-wrap justify-between gap-2 border-t border-[var(--line)] pt-4 text-sm text-[var(--muted)]"><span>{t('مسیر ورزشکار','Athlete Track')}</span><span>{t('اطلاعات اتصال فقط در این نشست نگهداری می‌شود.','Connection details are kept in this session only.')}</span></footer>
 </main>
 {modal&&<dialog onCancel={()=>setModal('')} onClose={()=>setModal('')} className="m-auto max-h-[90vh] w-[min(92vw,480px)] rounded-3xl bg-[var(--card)] p-6 text-[var(--ink)] backdrop:bg-black/50" aria-labelledby="dialog-title">
 <h2 id="dialog-title" className="mb-3 text-xl font-bold">{modal==='connect'?t('اتصال به حساب','Connect account'):t('ویرایش پروفایل','Edit profile')}</h2>
 <form className="grid gap-3" onSubmit={e=>{e.preventDefault();if(modal==='connect'){setError(false);setProfile(null);setFiles([]);setNotes([]);setUnread(null);setTotal(null);setProgram(null);setPage(0);setNp(0);setActive('');connect({...draft,base:draft.base.trim(),token:draft.token.trim(),sub:draft.sub.trim()});setModal('')}else void run(async()=>{const {displayName,avatarUrl,birthDate,gender}=form;await request('/users/me',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({displayName,avatarUrl,birthDate,gender})});setProfile(await request('/users/me'));breakAvatar(false);setModal('')})}}>
 {modal==='connect'&&<p className="text-sm text-[var(--muted)]">{t('نشانی سرویس را بدون ‎/api/v1‎ وارد کنید. اگر خالی باشد، از همین دامنه استفاده می‌شود.','Enter the service URL without /api/v1. Leave it blank for a same-origin API.')}</p>}
 {(modal==='connect'?[['base',t('نشانی سرویس','API base URL'),'url'],['token',t('توکن دسترسی','Bearer token'),'password'],['sub',t('شناسه اشتراک (اختیاری)','Subscription ID (optional)'),'text']]:[['displayName',t('نام نمایشی','Display name'),'text'],['avatarUrl',t('مسیر تصویر پروفایل','Avatar media path'),'text'],['birthDate',t('تاریخ تولد','Birth date'),'date'],['gender',t('جنسیت','Gender'),'text']]).map(([key,label,type])=><label className="grid gap-1 text-sm font-medium" key={key}>{label}<input className="min-h-11 w-full rounded-xl border border-[var(--line)] px-3" dir={['base','token','sub','avatarUrl'].includes(key)?'ltr':undefined} type={type} required={key==='token'||key==='displayName'} value={(modal==='connect'?draft[key as keyof typeof draft]:form[key])??''} onChange={e=>modal==='connect'?setDraft({...draft,[key]:e.target.value}):setForm({...form,[key]:e.target.value})}/></label>)}
 {error&&<p role="alert" className="text-sm text-[var(--accent)]">{t('درخواست انجام نشد. دوباره تلاش کنید.','Request failed. Please try again.')}</p>}
 <div className="mt-2 flex flex-wrap gap-2"><button className={primary} disabled={busy}>{modal==='connect'?t('اتصال','Connect'):t('ذخیره','Save')}</button><button type="button" className={button} onClick={()=>setModal('')}>{t('انصراف','Cancel')}</button>{modal==='connect'&&online&&<button type="button" className={button} onClick={()=>{connect({base:'',token:'',sub:''});setProfile(null);setFiles([]);setNotes([]);setUnread(null);setTotal(null);setProgram(null);setError(false);setModal('')}}>{t('قطع اتصال','Disconnect')}</button>}</div>
 </form></dialog>}
 </div></div>
}
