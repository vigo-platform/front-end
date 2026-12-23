import LoadingButton from '../../../shared/components/feedback/LoadingButton'
import { useTranslation } from 'react-i18next'
import type { AthleteNotification } from '../services/notification.service'
type Props={items:AthleteNotification[];token:string|null;onRead:(id:string)=>Promise<void>;busyId:string|null}
export default function AthleteNotificationsPanel({items,token,onRead,busyId}:Props){
 const {i18n}=useTranslation();const fa=i18n.resolvedLanguage?.startsWith('fa');const tr=(f:string,e:string)=>fa?f:e
 const date=(v:string)=>new Intl.DateTimeFormat(fa?'fa-IR-u-ca-persian':'en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(v))
 return <section className="rounded-[26px] bg-[var(--card)] p-5 sm:p-7"><h1 className="mb-5 text-2xl font-bold">{tr('اعلان‌ها','Notifications')}</h1>{items.length===0?<p className="py-10 text-center text-[var(--muted)]">{tr('اعلانی برای نمایش نیست','No notifications to display')}</p>:items.map(n=><article key={n.id} className="border-b border-[var(--line)] py-4 last:border-0"><div className="flex flex-wrap items-center gap-2"><strong>{n.title}</strong>{!n.read_at&&<span className="rounded-full bg-[var(--soft)] px-2 py-1 text-xs">{tr('خوانده‌نشده','Unread')}</span>}</div><p className="my-2 text-sm text-[var(--muted)]">{n.body}</p><div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--muted)]"><time>{date(n.created_at)}</time>{!n.read_at&&<LoadingButton loading={busyId===n.id} disabled={!token||busyId!==null} onClick={()=>void onRead(n.id)} className="rounded-full border border-[var(--line)] px-4 py-2 disabled:opacity-50">{tr('علامت به‌عنوان خوانده‌شده','Mark as read')}</LoadingButton>}</div></article>)}</section>
}
