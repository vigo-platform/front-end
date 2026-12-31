import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { Spinner } from '../../shared/components/feedback'
import { basicErrorKey } from './errors'
import { basicFields, basicInput, parseBasicInfo, type BasicInfo, type BasicInfoResponder, type BasicInfoResponse, type BasicInfoStatus } from './model'
import { basicInfoService } from './service'
import BasicInfoFields from './BasicInfoFields'

const measurementIcons = {
  ageYears: 'M6 4h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM8 2v4m8-4v4M3 10h18m-13 5h2m4 0h2',
  heightCm: 'M4 3h16M4 21h16M12 6v12m-3-9 3-3 3 3m-6 6 3 3 3-3',
  weightKg: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm1 6a7 7 0 0 1 10 0m-5 4 2-4',
}

export default function BasicInfoPanel({id,role,token,preview,status,responder,previewInfo,closed,disabled,onSaved,onBusyChange}: {
  id:number; role:BasicInfoResponder; token?:string|null; preview?:boolean; status?:BasicInfoStatus; responder?:BasicInfoResponder|null; previewInfo?:BasicInfo|null;
  closed:boolean; disabled?:boolean; onSaved:(value:BasicInfoResponse)=>void; onBusyChange?:(busy:boolean)=>void
}) {
  const {t,i18n}=useTranslation()
  const [attempt,retry]=useState(0)
  const [result,setResult]=useState<{attempt:number;token?:string|null;value?:BasicInfoResponse;error?:string}>()
  const sample:BasicInfoResponse={subscriptionId:id,status:status??'NOT_REQUIRED',responder:responder??null,basicInfo:previewInfo??null}
  const value=preview?sample:result?.attempt===attempt&&result.token===token?result.value:undefined
  const loadError=!preview&&result?.attempt===attempt&&result.token===token?result.error:undefined
  const [editing,setEditing]=useState(false)
  const [input,setInput]=useState(basicInput())
  const [attempted,setAttempted]=useState(false)
  const [error,setError]=useState('')
  const [saved,setSaved]=useState(false)
  const [busy,setBusy]=useState(false)
  const lock=useRef(false)
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  useEffect(()=>{
    if(preview || !token) return
    const controller=new AbortController()
    basicInfoService.get(token,role,id,controller.signal).then(data=>{
      if(!controller.signal.aborted)setResult({attempt,token,value:data})
    }).catch(e=>{if(!controller.signal.aborted)setResult({attempt,token,error:basicErrorKey(e,'basicInfo.loadError')})})
    return ()=>controller.abort()
  },[id,role,token,preview,attempt])
  const editable=!!value && value.status!=='NOT_REQUIRED' && value.responder===role && !closed
  const showForm=editable && (editing || value.status==='REQUIRED')
  const number=(num:number)=>num.toLocaleString(i18n.language.startsWith('fa')?'fa-IR':'en-US',{maximumFractionDigits:6})
  async function save(event:FormEvent) {
    event.preventDefault()
    if(!editable||disabled||lock.current||!preview&&!token)return
    setAttempted(true);setError('');setSaved(false)
    const info=parseBasicInfo(input)
    if(!info){setError('basicInfo.invalid');return}
    lock.current=true;setBusy(true);onBusyChange?.(true)
    try{
      const data=preview?{subscriptionId:id,status:'COMPLETED' as const,responder:role,basicInfo:info}:await basicInfoService.save(token!,role,id,info)
      if(!mounted.current)return
      setResult({attempt,token,value:data});setEditing(false);setAttempted(false);setSaved(true);onSaved(data)
    }catch(e){if(mounted.current)setError(basicErrorKey(e,'basicInfo.saveError'))}
    finally{lock.current=false;if(mounted.current){setBusy(false);onBusyChange?.(false)}}
  }
  return <section id="basic-info" className="bi-panel bi-measurements" aria-label={t('basicInfo.title')}>
    <header className="bi-heading"><div><h2>{t('basicInfo.title')}</h2>{value?.responder&&<p>{t(value.responder==='ATHLETE'?'basicInfo.athleteResponder':'basicInfo.coachResponder')}</p>}</div>
      {value?.status==='COMPLETED'&&<span className="sr-only" data-complete>{t('basicInfo.completed')}</span>}
      {value?.status==='REQUIRED'&&<span className="bi-status">{t('basicInfo.required')}</span>}</header>
    {!value ? loadError ? <div role="alert" className="bi-message"><p>{t(loadError)}</p><Button variant="outline" onClick={()=>retry(n=>n+1)}>{t('basicInfo.retry')}</Button></div> : <div className="bi-loading" role="status"><Spinner size="sm"/>{t('basicInfo.loading')}</div>
      : showForm ? <form onSubmit={save} noValidate className="bi-form">
        <p>{t('basicInfo.intro')}</p><BasicInfoFields value={input} onChange={setInput} disabled={busy||disabled} attempted={attempted}/>
        {error&&<p role="alert" className="bi-error">{t(error)}</p>}
        <div className="bi-actions"><Button type="submit" loading={busy} disabled={disabled}>{t('basicInfo.save')}</Button>{editing&&<Button type="button" variant="ghost" disabled={busy||disabled} onClick={()=>{setEditing(false);setError('');setAttempted(false)}}>{t('basicInfo.cancel')}</Button>}</div>
      </form> : <>
        {value.basicInfo ? <dl className="bi-values">{basicFields.map(({key,unit})=><div key={key}><dt><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={measurementIcons[key]}/></svg>{t('basicInfo.'+key)}</dt><dd><b>{number(value.basicInfo![key])}</b> <small>{t('basicInfo.'+unit)}</small></dd></div>)}</dl> : <p className="bi-message">{t(value.status==='NOT_REQUIRED'?'basicInfo.notRequired':value.responder==='COACH'?'basicInfo.coachWait':'basicInfo.athleteWait')}</p>}
        {editable&&<div className="bi-actions"><Button variant="outline" disabled={disabled} onClick={()=>{setInput(basicInput(value.basicInfo));setEditing(true);setSaved(false);setError('')}}>{t('basicInfo.edit')}</Button></div>}
      </>}
    {saved&&<p role="status" className="bi-success">{t('basicInfo.saved')}</p>}
  </section>
}
