import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { Spinner } from '../../shared/components/feedback'
import { formatDateValue } from '../../shared/utils/date'
import { isPersianLanguage } from '../../shared/utils/language'
import { basicFields, historicalPoints, type BasicInfo, type BasicInfoPoint } from './model'
import { basicInfoService } from './service'
import './basic-info.css'

type Metric=keyof BasicInfo
export default function BasicInfoHistory({rosterId,token,preview,previewPoints,revision}:{
  rosterId:number; token?:string|null; preview?:boolean; previewPoints:BasicInfoPoint[]; revision:unknown
}) {
  const {t,i18n}=useTranslation()
  const fa=isPersianLanguage(i18n)
  const [metric,setMetric]=useState<Metric>('weightKg')
  const [attempt,retry]=useState(0)
  const [result,setResult]=useState<{attempt:number;token?:string|null;revision:unknown;points?:BasicInfoPoint[]}>()
  const current=result?.attempt===attempt&&result.token===token&&result.revision===revision?result:undefined
  const raw=preview?previewPoints:current?.points
  useEffect(()=>{
    if(preview||!token)return
    const controller=new AbortController()
    basicInfoService.history(token,rosterId,controller.signal).then(data=>{
      if(!controller.signal.aborted)setResult({attempt,token,revision,points:data.points})
    }).catch(()=>{if(!controller.signal.aborted)setResult({attempt,token,revision})})
    return()=>controller.abort()
  },[rosterId,token,preview,attempt,revision])
  const points=historicalPoints(raw??[])
  const viewport=useRef<HTMLDivElement>(null)
  const [viewportWidth,setViewportWidth]=useState(340)
  const hasPoints=points.length>0
  useEffect(()=>{
    const node=viewport.current
    if(!node||typeof ResizeObserver==='undefined')return
    const measure=()=>setViewportWidth(Math.max(320,Math.round(node.clientWidth)))
    const observer=new ResizeObserver(measure)
    observer.observe(node);measure()
    return()=>observer.disconnect()
  },[hasPoints])
  const [selectedId,setSelectedId]=useState<number>()
  const selected=points.find(p=>p.subscriptionId===selectedId)??points.at(-1)
  const latest=points.at(-1)
  const unit=t('basicInfo.'+basicFields.find(f=>f.key===metric)!.unit)
  const number=(n:number)=>n.toLocaleString(fa?'fa-IR':'en-US',{maximumFractionDigits:4})
  const date=(value:string)=>formatDateValue(value,fa,{dateStyle:'medium'})
  const values=points.map(p=>p[metric])
  const lo=values.reduce((min,n)=>Math.min(min,n),Infinity),hi=values.reduce((max,n)=>Math.max(max,n),-Infinity)
  const padding=Math.max((hi-lo)*.15,metric==='ageYears'?1:.5)
  const min=Math.max(0,lo-padding),max=hi+padding
  const y=(n:number)=>174-(n-min)/(max-min)*148
  const width=Math.max(viewportWidth,Math.min(10000,points.length*48+80))
  const x=(index:number)=>points.length===1?width/2:44+index*(width-68)/(points.length-1)
  const delta=latest?latest[metric]-points[0][metric]:0
  return <section className="bi-panel bi-history">
    <header className="bi-heading"><div><h2>{t('basicInfo.history')}</h2><p>{t('basicInfo.historyHint')}</p></div>
      {raw&&<div className="bi-history-controls"><span className="bi-count">{t('basicInfo.count',{count:points.length})}</span>{!preview&&<Button variant="ghost" size="sm" onClick={()=>retry(n=>n+1)}>{t('athleteSubscriptions.refreshStatus')}</Button>}</div>}</header>
    {!raw ? current ? <div role="alert" className="bi-message"><p>{t('basicInfo.historyError')}</p><Button variant="outline" onClick={()=>retry(n=>n+1)}>{t('basicInfo.retry')}</Button></div> : <div className="bi-loading" role="status"><Spinner size="sm"/>{t('basicInfo.loading')}</div>
    : !latest ? <p className="bi-message">{t('basicInfo.empty')}</p> : <>
      <div className="bi-history-top">
        <div><small>{t('basicInfo.latest')}</small><div className="bi-history-number"><b>{number(latest[metric])}</b><span>{unit}</span></div><p>{points.length===1?t('basicInfo.single'):delta===0?t('basicInfo.noChange'):<>{t('basicInfo.change')}: <bdi>{delta>0?'+':'−'}{number(Math.abs(delta))} {unit}</bdi></>}</p></div>
        <div className="vg-pills bi-metrics" role="group" aria-label={t('basicInfo.history')}>{(['weightKg','heightCm','ageYears'] as const).map(key=><button type="button" key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}>{t('basicInfo.'+key)}</button>)}</div>
      </div>
      <div className="bi-chart-scroll" dir="ltr" ref={viewport}>
        <div className="bi-chart" style={{minWidth:Math.min(width,10000)}} role="group" aria-label={t('basicInfo.chart',{metric:t('basicInfo.'+metric)})}>
          <svg viewBox={`0 0 ${width} 204`} preserveAspectRatio="none" aria-hidden="true">
            {[0,1,2,3].map(i=>{const val=min+(max-min)*i/3;return <g key={i}><line x1="44" x2={width-14} y1={y(val)} y2={y(val)} className="bi-gridline"/><text x="36" y={y(val)+4} textAnchor="end">{number(val)}</text></g>})}
            {points.length>1&&<><polygon points={`${x(0)},174 ${points.map((p,i)=>`${x(i)},${y(p[metric])}`).join(' ')} ${x(points.length-1)},174`} className="bi-chart-area"/><polyline points={points.map((p,i)=>`${x(i)},${y(p[metric])}`).join(' ')} className="bi-chart-line"/></>}
            {points.map((p,i)=><circle key={p.subscriptionId} cx={x(i)} cy={y(p[metric])} r={selected?.subscriptionId===p.subscriptionId?5:3} className="bi-chart-dot"/>)}
          </svg>
          {points.map((p,i)=><button type="button" key={p.subscriptionId} className="bi-chart-point" style={{left:`${x(i)/width*100}%`,top:`${y(p[metric])/204*100}%`}} aria-label={`${date(p.startsAt)} · ${p.planTitle} · ${number(p[metric])} ${unit}`} aria-pressed={p.subscriptionId===selected?.subscriptionId} onClick={()=>setSelectedId(p.subscriptionId)} onFocus={()=>setSelectedId(p.subscriptionId)}/>)}
        </div>
        <div className="bi-axis-dates" dir="ltr" style={{minWidth:Math.min(width,10000)}}><span>{date(points[0].startsAt)}</span>{points.length>1&&<span>{date(latest.startsAt)}</span>}</div>
      </div>
      {selected&&<div className="bi-selected" aria-live="polite"><div><b>{selected.planTitle}</b><small>{date(selected.startsAt)} · <bdi>#{selected.subscriptionId}</bdi></small></div><strong>{number(selected[metric])} <small>{unit}</small></strong></div>}
      <p className="bi-chart-note">{t('basicInfo.chronological')}</p>
      <details className="bi-history-table"><summary>{t('basicInfo.allRecords')}</summary><div className="bi-table-scroll"><table><thead><tr><th>{t('basicInfo.date')}</th><th>{t('basicInfo.plan')}</th>{basicFields.map(f=><th key={f.key}>{t('basicInfo.'+f.key)} ({t('basicInfo.'+f.unit)})</th>)}</tr></thead><tbody>{points.map(p=><tr key={p.subscriptionId}><td>{date(p.startsAt)}</td><td>{p.planTitle} <small><bdi>#{p.subscriptionId}</bdi></small></td>{basicFields.map(f=><td key={f.key}>{number(p[f.key])}</td>)}</tr>)}</tbody></table></div></details>
    </>}
    {raw&&raw.length>points.length&&<p className="bi-chart-note">{t('basicInfo.future',{count:raw.length-points.length})}</p>}
  </section>
}
