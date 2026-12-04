import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AthleteWorkspaceShell from '../../../shared/components/layout/AthleteWorkspaceShell'
import { useAuth } from '../../auth/context/auth-context'
import { getUserErrorMessage } from '../../../shared/api/user-error'
import { userService } from '../services/user.service'
import { notificationService, type AthleteNotification } from '../services/notification.service'
import { storageService } from '../../storage/services/storage.service'
import type { StoredFile } from '../../storage/types/storage.types'
import type { UserProfile, UpdateProfileRequest } from '../types/user.types'
import AthleteOverview from '../components/AthleteOverview'
import AthleteFilesPanel from '../components/AthleteFilesPanel'
import AthleteNotificationsPanel from '../components/AthleteNotificationsPanel'
import AthleteProfilePanel from '../components/AthleteProfilePanel'
import Spinner from '../../../shared/components/feedback/Spinner'
type Props={isPreview?:boolean}
export default function AthleteDashboardPage({isPreview=false}:Props){
 const {accessToken,user,updateUser}=useAuth();const {t}=useTranslation();const {i18n}=useTranslation();const fa=i18n.resolvedLanguage?.startsWith('fa')
 const tr=(f:string,e:string)=>fa?f:e
 const location=useLocation();const section=location.pathname.endsWith('/files')?'files':location.pathname.endsWith('/notifications')?'notifications':location.pathname.endsWith('/profile')?'profile':'overview'
 const [profile,setProfile]=useState<UserProfile|null>(user);const [files,setFiles]=useState<StoredFile[]>([]);const [notes,setNotes]=useState<AthleteNotification[]>([]);const [unread,setUnread]=useState(0);const [total,setTotal]=useState(0);const [busy,setBusy]=useState(false);const [busyRead,setBusyRead]=useState<string|null>(null);const [error,setError]=useState('');const [page,setPage]=useState(0)
 const load=useCallback(async()=>{if(isPreview||!accessToken)return;setBusy(true);setError('');try{const [me,filePage,notePage,count]=await Promise.all([userService.getMe(accessToken),storageService.listFiles(accessToken,{page,size:20}),notificationService.list(accessToken,0,20),notificationService.unreadCount(accessToken)]);setProfile(me);updateUser(me);setFiles(filePage.content??[]);setTotal(filePage.total_elements??0);setNotes(notePage.items??[]);setUnread(count)}catch(e){setError(getUserErrorMessage(e,t,'errors.action'))}finally{setBusy(false)}},[accessToken,isPreview,t,updateUser])
 useEffect(()=>{void load()},[load])
 const downloadProgram=async()=>{if(!accessToken){setError(tr('برای دریافت برنامه وارد حساب شوید.','Sign in to download your program.'));return}setError(tr('برای دریافت برنامه، شناسه اشتراک باید از جریان اشتراک فعال تأمین شود.','An active subscription ID is required to download the assigned program.'))}
 const markRead=async(id:string)=>{if(!accessToken)return;setBusyRead(id);try{await notificationService.markRead(accessToken,id);setNotes(old=>old.map(n=>n.id===id?{...n,read_at:new Date().toISOString()}:n));setUnread(await notificationService.unreadCount(accessToken))}catch(e){setError(getUserErrorMessage(e,t,'errors.action'))}finally{setBusyRead(null)}}
 const saveProfile=async(data:UpdateProfileRequest)=>{if(!accessToken)return;setBusy(true);try{const updated=await userService.updateMe(accessToken,data);setProfile(updated);updateUser(updated)}catch(e){setError(getUserErrorMessage(e,t,'errors.action'))}finally{setBusy(false)}}
 const active=section==='overview'?'overview':section
 return <AthleteWorkspaceShell active={active}><div className="mx-auto w-full max-w-[1536px] space-y-5"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-sm font-semibold text-[var(--accent)]">{tr('فضای ورزشکار','ATHLETE WORKSPACE')}</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{section==='overview'?tr('داشبورد ورزشکار','Athlete dashboard'):section==='files'?tr('فایل‌های من','My files'):section==='notifications'?tr('اعلان‌ها','Notifications'):tr('پروفایل','Profile')}</h1><p className="mt-2 text-sm text-[var(--muted)]">{tr('برنامه تمرینی، فایل‌ها و اعلان‌های شما در یک جا.','Your training program, files, and notifications in one place.')}</p></div><button onClick={()=>void load()} disabled={busy||isPreview} className="rounded-full border border-[var(--line)] px-4 py-3 text-sm disabled:opacity-50">{busy?tr('در حال بروزرسانی...','Refreshing...'):tr('بروزرسانی','Refresh')}</button></header>{error&&<p role="alert" className="rounded-xl border border-[var(--line)] p-3 text-sm text-[var(--accent)]">{error}</p>}{busy&& !profile&&!isPreview?<div className="flex min-h-48 items-center justify-center"><Spinner size="lg"/></div>:section==='overview'?<AthleteOverview profile={profile} files={files} notifications={notes} unread={unread} total={total} onDownload={()=>void downloadProgram()} busy={busy}/>:section==='files'?<AthleteFilesPanel files={files} token={accessToken} onError={setError}/>:section==='notifications'?<AthleteNotificationsPanel items={notes} token={accessToken} onRead={markRead} busyId={busyRead}/>:<AthleteProfilePanel profile={profile} onSave={saveProfile} busy={busy}/>}</div></AthleteWorkspaceShell>
}
