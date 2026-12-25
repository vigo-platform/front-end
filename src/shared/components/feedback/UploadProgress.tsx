import { isPersianLanguage } from '../../utils/language'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { listenToUploads, type Transfer } from '../../api/upload'
import './upload-progress.css'

export default function UploadProgress() {
  const [rows, setRows] = useState<Transfer[]>([])
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const labels = fa
    ? { sending: 'در حال بارگذاری', processing: 'در حال ثبت فایل', done: 'فایل بارگذاری شد', failed: 'بارگذاری ناموفق بود' }
    : { sending: 'Uploading', processing: 'Saving file', done: 'File uploaded', failed: 'Upload failed' }
  useEffect(() => {
    const timers = new Set<number>()
    const stop = listenToUploads(item => {
      setRows(rows => [...rows.filter(row => row.id !== item.id), item].sort((a,b) => a.id - b.id))
      if (item.state === 'done' || item.state === 'failed') {
        const timer = window.setTimeout(() => {
          timers.delete(timer)
          setRows(rows => rows.filter(row => row.id !== item.id))
        }, item.state === 'done' ? 2300 : 4500)
        timers.add(timer)
      }
    })
    return () => { stop(); timers.forEach(timer => window.clearTimeout(timer)) }
  }, [])
  return <aside className="upload-stack" dir={i18n.dir()} aria-live="polite">
    {rows.map(row => <div key={row.id} className="upload-toast" data-state={row.state}>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" aria-hidden="true">
        <circle cx="24" cy="24" r="21" opacity=".14"/>
        <circle cx="24" cy="24" r="21" transform="rotate(-90 24 24)" pathLength="100" strokeDasharray="100" strokeDashoffset={100-(row.percent ?? 0)}/>
        <path d={row.state === 'done' ? 'M15 24l6 6 12-13' : row.state === 'failed' ? 'M18 18l12 12M18 30l12-12' : 'M24 32V16m-7 7 7-7 7 7'}/>
      </svg>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2"><strong>{labels[row.state]}</strong>
          {row.percent !== null && row.state !== 'failed' && <bdi>{row.percent.toLocaleString(fa ? 'fa' : 'en')}%</bdi>}
        </div>
        <div className="flex gap-2 text-xs text-fg-muted"><bdi className="truncate">{row.name}</bdi><span dir="ltr" className="shrink-0">{(row.size / 1048576).toFixed(2)} MB</span></div>
        <div className="upload-rail" role="progressbar" aria-label={row.name} aria-valuenow={row.percent ?? undefined}>
          <div style={{width: row.percent === null ? '100%' : row.percent + '%'}}/>
        </div>
      </div>
    </div>)}
  </aside>
}
