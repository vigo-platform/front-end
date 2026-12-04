import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../features/auth/context/auth-context'
import ThemeSwitcher from '../ThemeSwitcher'
import LanguageSwitcher from '../LanguageSwitcher'

type Section='overview'|'files'|'notifications'|'profile'
function Pulse(){return <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12h4l2.2-6 4.1 12 2.2-6H21"/></svg>}
function Glyph({type}:{type:'user'|'bell'}){return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{type==='user'?<><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></>:<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>}</svg>}
export default function AthleteWorkspaceShell({children,active='overview'}:{children:ReactNode;active?:Section}){
 const {t}=useTranslation();const {isPreview}=useAuth();const root=isPreview?'/_preview/athlete':'/athlete'
 const nav:{key:Section;to:string;label:string}[]=[{key:'overview',to:root,label:'athleteDashboard.overview'},{key:'files',to:root+'/files',label:'athleteDashboard.myFiles'},{key:'notifications',to:root+'/notifications',label:'athleteDashboard.notifications'},{key:'profile',to:root+'/profile',label:'athleteDashboard.profile'}]
 return <main className="athlete-workspace min-h-screen bg-page px-2 py-2 text-fg sm:px-4 sm:py-4"><div className="mx-auto flex min-h-[calc(100svh-1rem)] max-w-[1600px] flex-col overflow-hidden rounded-[24px] border border-border-default bg-surface-subtle px-4 sm:min-h-[calc(100svh-2rem)] sm:px-7 lg:px-8">
 <header className="grid min-h-[62px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 border-b border-border-default py-3 md:grid-cols-[1fr_auto_1fr]">
 <Link to={root} className="order-1 flex items-center gap-2 justify-self-start text-sm font-bold text-fg" aria-label="Vigo"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand text-on-brand"><Pulse/></span><span>Vigo <span className="hidden sm:inline">/ {t('athleteDashboard.brand')}</span></span></Link>
 <nav aria-label={t('navigation.main')} className="order-3 col-span-2 flex w-full items-center justify-center gap-4 overflow-x-auto md:order-2 md:col-span-1 md:w-auto md:gap-7">{nav.map(item=><Link key={item.key} to={item.to} aria-current={item.key===active?'page':undefined} className={'whitespace-nowrap border-b-2 px-0.5 py-2 text-[11px] transition-colors '+(item.key===active?'border-brand font-bold text-fg':'border-transparent text-fg-secondary hover:text-fg')}>{t(item.label)}</Link>)}</nav>
 <div className="order-2 flex items-center justify-self-end gap-2 md:order-3"><LanguageSwitcher/><ThemeSwitcher/><Link to={root+'/notifications'} aria-label={t('athleteDashboard.notifications')} className="workspace-icon"><Glyph type="bell"/></Link><Link to={root+'/profile'} aria-label={t('athleteDashboard.profile')} className="workspace-icon"><Glyph type="user"/></Link></div>
 </header><div className="min-w-0 flex-1 py-5 sm:py-6">{children}</div><footer className="flex flex-col justify-between gap-2 border-t border-border-default py-4 text-[10px] text-fg-muted sm:flex-row"><span>Vigo · {t('athleteDashboard.brand')}</span><span>{t('athleteDashboard.sessionNotice')}</span></footer>
 </div></main>
}
