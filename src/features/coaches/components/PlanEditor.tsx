import LocalizedInput from '../../../shared/components/forms/LocalizedInput'
import { isPersianLanguage } from '../../../shared/utils/language'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { planService } from '../services/plan.service'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import type { CoachPlanCreateRequest, CoachPlanFormFeature, CoachPlanFormField, CoachPlanFormOptions, CoachPlanPatchRequest, ManagedCoachPlan } from '../types/coach.types'
import { programErrorKey, programLabel } from '../utils/program'
import SharedGuide, { DocumentPicker } from './SharedGuide'
import MoneyInput from '../../../shared/components/forms/MoneyInput'
import { FilterSelect } from '../../../shared/components/ui'
import { formatPrice, parseMoneyInput, planDiscount, planPricePatch } from '../../../shared/utils/money'

const demo: CoachPlanFormOptions = {
  generalFields: [], features: [], includeOptions: ['WORKOUT','NUTRITION','SUPPLEMENT'].map((code,id)=>({id,code,label:code})),
}

function toggle<T>(items:T[], item:T) {
  return items.includes(item) ? items.filter(v=>v!==item) : [...items,item]
}
const previewPlanId = () => Date.now()
export default function PlanEditor({token, preview, initial, previewSharedFile=false, onSharedFileChange, onSave, onCancel}: {
  token:string; preview:boolean; initial:ManagedCoachPlan | null; previewSharedFile?:boolean; onSharedFileChange?:(planId:number,attached:boolean)=>void; onSave:(plan:ManagedCoachPlan)=>void; onCancel:()=>void
}) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [title,setTitle] = useState(initial?.title ?? '')
  const [summary,setSummary] = useState(initial?.summary ?? '')
  const [description,setDescription] = useState(initial?.description ?? '')
  const [price,setPrice] = useState(String(initial?.price ?? 10000))
  const [referencePrice,setReferencePrice] = useState(initial ? String(Math.max(initial.price, initial.compareAtPrice ?? initial.price)) : '')
  const [duration,setDuration] = useState(String(initial?.durationDays ?? 30))
  const [delivery,setDelivery] = useState(initial ? String(initial.firstDeliveryDays ?? '') : '3')
  const [privateOnly,setPrivate] = useState(initial?.privateOnly ?? false)
  const [includes,setIncludes] = useState(initial?.includes ?? ['WORKOUT'])
  const [selected,setSelected] = useState(initial?.featureIds ?? [])
  const [options,setOptions] = useState<CoachPlanFormOptions | null>(preview ? demo : null)
  const [features,setFeatures] = useState<Record<number,CoachPlanFormFeature>>({})
  const [values,setValues] = useState<Record<number,unknown>>(()=>Object.fromEntries((initial?.fieldValues ?? []).map(f=>[f.fieldId,f.value])))
  const [withGuide,setWithGuide] = useState(false)
  const [file,choose] = useState<File|null>(null)
  const [saved,setSaved] = useState<ManagedCoachPlan>()
  const [loading,setLoading] = useState(false)
  const [uploading,setUploading] = useState(false)
  const [pendingGuide,setPendingGuide] = useState(false)
  const [failed,setFailed] = useState(false)
  const [attempt,retry] = useState(0)
  const [error,setError] = useState('')
  const [missingLabel, setMissingLabel] = useState('')
  const [fetching,setFetching] = useState(false)
  const lock = useRef(false)
  const fieldPrefix = useId()
  const locked = initial?.structureLocked
  const minPrice = initial && initial.currency !== 'IRR' ? 0 : 10000
  const basePrice = initial ? parseMoneyInput(referencePrice, minPrice) : null
  const finalPrice = parseMoneyInput(price, minPrice)
  const invalidDiscount = initial && basePrice !== null && finalPrice !== null && finalPrice > basePrice
  const discount = basePrice !== null && finalPrice !== null && !invalidDiscount ? planDiscount(basePrice, finalPrice) : null
  const currency = initial?.currency ?? 'IRR'
  const currencyLabel = currency === 'IRR' ? t('coachUi.planEditor.irr') : currency
  useEffect(()=>{
    if (preview || locked) return
    let alive = true
    Promise.all([planService.getFormOptions(token),Promise.all((initial?.featureIds ?? []).map(id=>planService.getFeatureFormDetails(token,id)))])
      .then(([catalog,details])=>{if(alive){setFeatures(Object.fromEntries(details.map(f=>[f.id,f])));setOptions(catalog)}})
      .catch(()=>{if(alive)setFailed(true)})
    return ()=>{alive=false}
  },[token,initial,preview,attempt,locked])

  async function pickFeature(id:number) {
    if (!selected.includes(id) && !features[id]) {
      setFetching(true)
      try {
        const feature = await planService.getFeatureFormDetails(token,id)
        setFeatures(old=>({...old,[id]:feature}))
      } catch(e) { setError(programErrorKey(e)); return }
      finally { setFetching(false) }
    }
    setSelected(old=>toggle(old,id))
  }
  const general = options?.generalFields ?? []
  const fields = [...general,...selected.flatMap(id=>features[id]?.fields ?? [])]
  function renderField(field:CoachPlanFormField) {
    const {id,valueType,validationRules:rules,required} = field
    const update = (value:unknown)=>setValues(old=>({...old,[id]:value}))
    const value = values[id] ?? ''
    const many = Array.isArray(value) ? value : []
    const label = field.label + (required ? ' *' : '')
    if (valueType === 'MULTI_SELECT') return <fieldset key={id} className="space-y-2">
      <legend className="text-sm">{label}</legend>
      <div className="vg-pills">{rules.options?.map(opt=><button type="button" key={opt.code} aria-pressed={many.includes(opt.code)} onClick={()=>update(toggle(many,opt.code))}>{opt.label}</button>)}</div>
    </fieldset>
    const controlId = fieldPrefix + '-' + id
    if (valueType === 'SINGLE_SELECT') return <div key={id} className="cw-field">
      <label htmlFor={controlId}>{label}</label>
      <FilterSelect id={controlId} label={field.label} value={String(value)} onChange={update} disabled={loading}
        aria-invalid={error==='coachUi.planEditor.completeThisField' && required && !String(value).trim() && missingLabel===field.label || undefined}
        aria-describedby={field.helpText ? controlId + '-help' : undefined}
        options={[{value:'',label:t('coachUi.planEditor.select')}, ...(rules?.options??[]).map(opt=>({value:opt.code,label:opt.label}))]}/>
      {field.helpText && <small id={controlId + '-help'}>{field.helpText}</small>}
    </div>
    return <label key={id} className="cw-field"><span>{label}</span>
      <LocalizedInput required={required} type={valueType==='INTEGER'?'number':'text'} min={rules?.min} max={rules?.max} minLength={rules?.minLength} maxLength={rules?.maxLength}
        value={String(value)} onChange={e=>update(valueType==='INTEGER' && e.target.value ? Number(e.target.value) : e.target.value)}/>
      {field.helpText && <small>{field.helpText}</small>}
    </label>
  }

  async function submit(event:FormEvent) {
    event.preventDefault()
    if (lock.current || pendingGuide || uploading || fetching || (!locked && !options)) return
    const missing = fields.find(f=>f.required && !String(values[f.id] ?? '').trim())
    if (missing) {
      setMissingLabel(missing.label)
      if (missing.valueType === 'SINGLE_SELECT') document.getElementById(fieldPrefix + '-' + missing.id)?.focus()
      return setError('coachUi.planEditor.completeThisField')
    }
    if (withGuide && !file) return setError('coachUi.planEditor.selectYourSharedFile')
    if (title.trim().length<3 || !includes.length) return setError('coachUi.planEditor.enterATitleOfAtLeastThree')
    if (finalPrice === null || (initial && basePrice === null) || invalidDiscount) return setError('coachUi.planEditor.checkBothPricesTheFinalPriceCannot')
    lock.current=true;setLoading(true);setError('')
    const answers = (list:CoachPlanFormField[]) => list.filter(f=>String(values[f.id] ?? '').trim()).map(f=>({fieldId:f.id,value:values[f.id]}))
    const scalar = {title:title.trim(),summary:summary.trim() || null,description:description.trim() || null,price:finalPrice,durationDays:Number(duration),firstDeliveryDays:delivery===''?null:Number(delivery)}
    const payload:CoachPlanCreateRequest = {...scalar,privateOnly,includes,featureIds:selected,fieldValues:answers(fields)}
    try {
      let plan:ManagedCoachPlan
      if (preview) plan = {planId:previewPlanId(),coachId:123,currency:'IRR',features:[],fieldValues:[],status:'ACTIVE',isArchived:false,isActive:true,createdAt:'',updatedAt:'',...initial,...scalar,compareAtPrice:basePrice ?? finalPrice,includes,featureIds:selected,privateOnly}
      else if (initial) {
        const patch:CoachPlanPatchRequest = Object.fromEntries(Object.entries(scalar).filter(([key,v])=>!(locked && key==='durationDays') && initial[key as keyof ManagedCoachPlan]!==v))
        // The API resets compareAtPrice on a price-only PATCH. Always retain the edited reference price.
        Object.assign(patch, planPricePatch(initial, finalPrice, basePrice!))
        if (!locked) {
          if (JSON.stringify(includes)!==JSON.stringify(initial.includes)) patch.includes=includes.map(code=>({code}))
          const changed = (list:CoachPlanFormField[])=>answers(list).filter(f=>JSON.stringify(initial.fieldValues.find(old=>old.fieldId===f.fieldId)?.value)!==JSON.stringify(f.value))
          const generalChanges = changed(general)
          if (generalChanges.length) patch.fields=generalChanges
          const edits = selected.map(featureId=>({featureId,fields:changed(features[featureId].fields)})).filter(f=>f.fields.length || !initial.featureIds.includes(f.featureId))
          const removed = initial.featureIds.filter(id=>!selected.includes(id)).map(featureId=>({featureId,fields:null}))
          if (edits.length || removed.length) patch.features=[...edits,...removed]
        }
        plan = Object.keys(patch).length ? await planService.updatePlan(token,initial.planId,patch) : initial
      } else plan = await planService.createPlan(token,payload)
      if (withGuide && file && !preview) {
        try { await subscriptionFilesService.uploadPlan(token,plan.planId,file) }
        catch(e) { setSaved(plan);setError(programErrorKey(e));window.scrollTo(0,0);return }
      }
      if (preview && !initial) onSharedFileChange?.(plan.planId,!!(withGuide && file))
      onSave(plan)
    } catch (e) {setError(programErrorKey(e))}
    finally {lock.current=false;setLoading(false)}
  }
  if (saved) return <section className="cw-card vg-stack">
    <h2>{t('coachUi.planEditor.planSavedCheckTheGuide')}</h2><p>{saved.title}</p>
    {error && <p className="vg-error" role="alert">{t(error, { field: missingLabel })}</p>}
    <SharedGuide token={token} planId={saved.planId} preview={preview} initialFile={file ?? undefined} onBusy={setUploading} onChange={()=>setError('')}/>
    <button className="cw-btn cw-btn-secondary" disabled={uploading} onClick={()=>onSave(saved)}>{t('coachUi.planEditor.backToPlans')}</button>
  </section>
  if (!options && !locked) return failed ? <button className="cw-btn cw-btn-secondary" onClick={()=>{setFailed(false);retry(n=>n+1)}}>{t('coachUi.planEditor.formUnavailableRetry')}</button> : <Spinner/>
  return <form className="cw-create-layout vg-plan-editor" onSubmit={submit}>
    <fieldset className="vg-stack" disabled={loading}>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">{(1).toLocaleString(fa?'fa':'en')}</span>{t('coachUi.planEditor.planDetails')}</h2>
        <div className="cw-form-grid">
        <label className="cw-field">{t('coachUi.planEditor.planTitle')}<input required minLength={3} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <label className="cw-field">{t('coachUi.planEditor.summary')}<input maxLength={180} value={summary} onChange={e=>setSummary(e.target.value)}/></label>
        </div>
        <label className="cw-field">{t('coachUi.planEditor.description')}<textarea maxLength={1500} value={description} onChange={e=>setDescription(e.target.value)}/></label>
        {!initial && <label className="vg-choice"><input type="checkbox" checked={privateOnly} onChange={e=>setPrivate(e.target.checked)}/><span>{t('coachUi.planEditor.privatePlan')}<small>{t('coachUi.planEditor.onlyForManualEnrollmentHiddenFromThe')}</small></span></label>}
      </section>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">{(2).toLocaleString(fa?'fa':'en')}</span>{t('coachUi.planEditor.priceAndTiming')}</h2>
        <div className="vg-price-editor">
          {initial && <label className="cw-field">{t('coachUi.planEditor.originalPriceBeforeDiscount')} ({currencyLabel})<MoneyInput required min={minPrice} value={referencePrice} onValueChange={setReferencePrice}/></label>}
          <label className="cw-field">{initial ? t('coachUi.planEditor.finalPrice') : t('coachUi.planEditor.planPrice')} ({currencyLabel})<MoneyInput required min={minPrice} max={basePrice ?? undefined} value={price} onValueChange={setPrice}/></label>
          {initial && <div className="vg-discount"><span>{t('coachUi.planEditor.calculatedDiscount')}</span><strong>{discount ? `${discount.percent.toLocaleString(fa?'fa':'en')}${fa?'٪':'%'}` : '—'}</strong><small>{discount ? formatPrice(discount.amount, currency, i18n.language) : '—'}</small></div>}
        </div>
        {initial && <small>{t('coachUi.planEditor.theDiscountAmountAndPercentageUpdateAutomatically')}</small>}
        {invalidDiscount && <p className="vg-error" role="alert">{t('coachUi.planEditor.theFinalPriceCannotExceedTheOriginal')}</p>}
        <div className="cw-form-grid">
          <label className="cw-field">{t('coachUi.planEditor.durationDays')}<LocalizedInput type="number" disabled={locked} required min={1} max={365} value={duration} onChange={e=>setDuration(e.target.value)}/></label>
          <label className="cw-field">{t('coachUi.planEditor.deliveryDays')}<LocalizedInput type="number" min={0} value={delivery} onChange={e=>setDelivery(e.target.value)}/></label>
        </div>
      </section>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">{(3).toLocaleString(fa?'fa':'en')}</span>{t('coachUi.planEditor.servicesFeatures')}</h2>
        {locked ? <p>{t('coachUi.planEditor.durationAndServicesAreLockedAfterThe')}</p> : <>
          <div className="vg-pills vg-plan-services">{options?.includeOptions.map(o=><button type="button" key={o.code} aria-pressed={includes.includes(o.code)} onClick={()=>setIncludes(toggle(includes,o.code))}>{['WORKOUT','NUTRITION','SUPPLEMENT','PROGRAM','CHAT_SUPPORT'].includes(o.code) ? programLabel(o.code,t) : o.label}</button>)}</div>
          {general.map(renderField)}
          {!!options?.features.length && <><b>{t('coachUi.planEditor.additionalFeatures')}</b>
            <div className="vg-pills">{options.features.map(f=><button type="button" key={f.id} disabled={fetching} aria-pressed={selected.includes(f.id)} onClick={()=>void pickFeature(f.id)}>{f.label}</button>)}{fetching && <Spinner size="sm"/>}</div>
            {selected.map(id=>features[id]?.fields?.length ? <div className="vg-inset vg-stack" key={id}><b>{features[id].label}</b>{features[id].fields.map(renderField)}</div>:null)}</>}
        </>}
      </section>
      <section className="cw-card vg-stack">
        {initial ? <SharedGuide token={token} preview={preview} planId={initial.planId} attached={previewSharedFile} onBusy={setUploading} onPending={setPendingGuide} onChange={attached=>onSharedFileChange?.(initial.planId,attached)}/> : <>
          <label className="vg-choice"><input checked={withGuide} type="checkbox" onChange={e=>{setWithGuide(e.target.checked);choose(null)}}/>
 <span>{t('coachUi.planEditor.addASharedPlanGuide')}<small>{t('coachUi.planEditor.optionalVisibleToAllActiveMembersYou')}</small></span>
          </label>
          {withGuide && <DocumentPicker value={file} choose={choose} label={t('coachUi.planEditor.sharedGuide')}/>}
        </>}
      </section>
      {error && <p role="alert" className="vg-error">{t(error, { field: missingLabel })}</p>}
      {pendingGuide && <p role="status">{t('coachUi.planEditor.uploadTheSelectedFileOrClearThe')}</p>}
      <div className="vg-line vg-plan-save">
        <button type="button" className="cw-btn cw-btn-secondary" disabled={uploading} onClick={onCancel}>{t('coachUi.planEditor.back')}</button>
        <LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={loading} disabled={fetching||uploading||pendingGuide}>{initial?t('coachUi.planEditor.saveChanges'):withGuide?t('coachUi.planEditor.createUpload'):t('coachUi.planEditor.createPlan')}</LoadingButton>
      </div>
    </fieldset>
    <aside className="vg-side cw-card vg-stack">
      <small>{privateOnly?t('coachUi.planEditor.privatePlan'):t('coachUi.planEditor.publicPlan')}</small>
      <h2 className="wrap-anywhere">{title||t('coachUi.planEditor.planPreview')}</h2><p>{summary}</p>
      <div className="vg-price-preview">{discount && discount.amount > 0 && <small><s>{formatPrice(basePrice, currency, i18n.language)}</s> · {discount.percent.toLocaleString(fa?'fa':'en')}{fa?'٪':'%'} {t('coachUi.planEditor.off')}</small>}<strong>{formatPrice(finalPrice, currency, i18n.language)} · {duration} {t('coachUi.planEditor.days')}</strong></div>
      {includes.map(code=><div key={code} className="text-success-fg">✓ {programLabel(code,t)}</div>)}
      {withGuide && file && <small>{t('coachUi.planEditor.sharedGuide2')} · <bdi>{file.name}</bdi></small>}
    </aside>
  </form>
}
