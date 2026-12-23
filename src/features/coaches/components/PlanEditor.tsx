import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LoadingButton, Spinner } from '../../../shared/components/feedback'
import { planService } from '../services/plan.service'
import { subscriptionFilesService } from '../../storage/services/subscription-files.service'
import type { CoachPlanCreateRequest, CoachPlanFormFeature, CoachPlanFormField, CoachPlanFormOptions, CoachPlanPatchRequest, ManagedCoachPlan } from '../types/coach.types'
import { programError, programLabel } from '../utils/program'
import SharedGuide, { DocumentPicker } from './SharedGuide'
import MoneyInput from '../../../shared/components/forms/MoneyInput'
import { parseMoneyInput, planDiscount, planPricePatch } from '../../../shared/utils/money'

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
  const { i18n } = useTranslation()
  const fa = i18n.dir() === 'rtl'
  const tr = (f:string,e:string)=>fa?f:e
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
  const [fetching,setFetching] = useState(false)
  const lock = useRef(false)
  const locked = initial?.structureLocked
  const minPrice = initial && initial.currency !== 'IRR' ? 0 : 10000
  const basePrice = initial ? parseMoneyInput(referencePrice, minPrice) : null
  const finalPrice = parseMoneyInput(price, minPrice)
  const invalidDiscount = initial && basePrice !== null && finalPrice !== null && finalPrice > basePrice
  const discount = basePrice !== null && finalPrice !== null && !invalidDiscount ? planDiscount(basePrice, finalPrice) : null
  const currency = initial?.currency ?? 'IRR'
  const currencyLabel = currency === 'IRR' ? tr('ریال','IRR') : currency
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
      } catch(e) { setError(programError(e,fa)); return }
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
    return <label key={id} className="cw-field"><span>{label}</span>
      {valueType === 'SINGLE_SELECT' ? <select required={required} value={String(value)} onChange={e=>update(e.target.value)}>
        <option value="">{tr('انتخاب کنید','Select')}</option>{rules.options?.map(opt=><option key={opt.code} value={opt.code}>{opt.label}</option>)}
      </select> : <input required={required} type={valueType==='INTEGER'?'number':'text'} min={rules?.min} max={rules?.max} minLength={rules?.minLength} maxLength={rules?.maxLength}
        value={String(value)} onChange={e=>update(valueType==='INTEGER' && e.target.value ? Number(e.target.value) : e.target.value)}/>}
      {field.helpText && <small>{field.helpText}</small>}
    </label>
  }

  async function submit(event:FormEvent) {
    event.preventDefault()
    if (lock.current || pendingGuide || uploading || fetching || (!locked && !options)) return
    const missing = fields.find(f=>f.required && !String(values[f.id] ?? '').trim())
    if (missing) return setError(tr('این گزینه را تکمیل کنید — ','Complete this field — ')+missing.label)
    if (withGuide && !file) return setError(tr('فایل مشترک را انتخاب کنید.','Select your shared file.'))
    if (title.trim().length<3 || !includes.length) return setError(tr('عنوان حداقل سه حرف و پلن حداقل یک خدمت نیاز دارد.','Enter a title of at least three characters and select a service.'))
    if (finalPrice === null || (initial && basePrice === null) || invalidDiscount) return setError(tr('قیمت‌ها را بررسی کنید؛ قیمت نهایی نباید از قیمت اصلی بیشتر باشد.','Check both prices; the final price cannot exceed the original price.'))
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
        catch(e) { setSaved(plan);setError(programError(e,fa));window.scrollTo(0,0);return }
      }
      if (preview && !initial) onSharedFileChange?.(plan.planId,!!(withGuide && file))
      onSave(plan)
    } catch (e) {setError(programError(e,fa))}
    finally {lock.current=false;setLoading(false)}
  }
  if (saved) return <section className="cw-card vg-stack">
    <h2>{tr('پلن ذخیره شد؛ وضعیت فایل را بررسی کنید','Plan saved. Check the guide.')}</h2><p>{saved.title}</p>
    {error && <p className="vg-error" role="alert">{error}</p>}
    <SharedGuide token={token} planId={saved.planId} preview={preview} initialFile={file ?? undefined} onBusy={setUploading} onChange={()=>setError('')}/>
    <button className="cw-btn cw-btn-secondary" disabled={uploading} onClick={()=>onSave(saved)}>{tr('بازگشت به پلن‌ها','Back to plans')}</button>
  </section>
  if (!options && !locked) return failed ? <button className="cw-btn cw-btn-secondary" onClick={()=>{setFailed(false);retry(n=>n+1)}}>{tr('دریافت فرم انجام نشد. تلاش دوباره','Form unavailable. Retry')}</button> : <Spinner/>
  return <form className="cw-create-layout" onSubmit={submit}>
    <fieldset className="vg-stack" disabled={loading}>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">1</span>{tr('مشخصات پلن','Plan details')}</h2>
        <label className="cw-field">{tr('عنوان پلن','Plan title')}<input required minLength={3} maxLength={80} value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <label className="cw-field">{tr('خلاصه','Summary')}<input maxLength={180} value={summary} onChange={e=>setSummary(e.target.value)}/></label>
        <label className="cw-field">{tr('توضیحات','Description')}<textarea maxLength={1500} value={description} onChange={e=>setDescription(e.target.value)}/></label>
        {!initial && <label className="vg-choice"><input type="checkbox" checked={privateOnly} onChange={e=>setPrivate(e.target.checked)}/><span>{tr('پلن خصوصی','Private plan')}<small>{tr('فقط برای ثبت‌نام دستی است و در سایت نمایش داده نمی‌شود.','Only for manual enrollment. Hidden from the marketplace.')}</small></span></label>}
      </section>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">2</span>{tr('قیمت و زمان‌بندی','Price and timing')}</h2>
        <div className="vg-price-editor">
          {initial && <label className="cw-field">{tr('قیمت اصلی (قبل از تخفیف)','Original price (before discount)')} ({currencyLabel})<MoneyInput required min={minPrice} value={referencePrice} onValueChange={setReferencePrice}/></label>}
          <label className="cw-field">{initial ? tr('قیمت نهایی','Final price') : tr('قیمت پلن','Plan price')} ({currencyLabel})<MoneyInput required min={minPrice} max={basePrice ?? undefined} value={price} onValueChange={setPrice}/></label>
          {initial && <div className="vg-discount"><span>{tr('تخفیف محاسبه‌شده','Calculated discount')}</span><strong>{discount ? `${discount.percent.toLocaleString(fa?'fa':'en')}${fa?'٪':'%'}` : '—'}</strong><small>{discount ? `${discount.amount.toLocaleString(fa?'fa':'en')} ${currencyLabel}` : '—'}</small></div>}
        </div>
        {initial && <small>{tr('با تغییر هر یک از قیمت‌ها، مقدار و درصد تخفیف خودکار محاسبه می‌شوند.','The discount amount and percentage update automatically when either price changes.')}</small>}
        {invalidDiscount && <p className="vg-error" role="alert">{tr('قیمت نهایی نمی‌تواند از قیمت اصلی بیشتر باشد.','The final price cannot exceed the original price.')}</p>}
        <div className="cw-form-grid">
          <label className="cw-field">{tr('مدت (روز)','Duration (days)')}<input type="number" disabled={locked} required min={1} max={365} value={duration} onChange={e=>setDuration(e.target.value)}/></label>
          <label className="cw-field">{tr('اولین تحویل (روز)','Delivery (days)')}<input type="number" min={0} value={delivery} onChange={e=>setDelivery(e.target.value)}/></label>
        </div>
      </section>
      <section className="cw-card vg-stack">
        <h2><span className="vg-step">3</span>{tr('خدمات و ویژگی‌ها','Services & features')}</h2>
        {locked ? <p>{tr('با ثبت اولین اشتراک، مدت و ساختار پلن ثابت شده‌اند.','Duration and services are locked after the first enrollment.')}</p> : <>
          <div className="vg-pills">{options?.includeOptions.map(o=><button type="button" key={o.code} aria-pressed={includes.includes(o.code)} onClick={()=>setIncludes(toggle(includes,o.code))}>{preview?programLabel(o.code,fa):o.label}</button>)}</div>
          {general.map(renderField)}
          {!!options?.features.length && <><b>{tr('ویژگی‌های بیشتر','Additional features')}</b>
            <div className="vg-pills">{options.features.map(f=><button type="button" key={f.id} disabled={fetching} aria-pressed={selected.includes(f.id)} onClick={()=>void pickFeature(f.id)}>{f.label}</button>)}{fetching && <Spinner size="sm"/>}</div>
            {selected.map(id=>features[id]?.fields?.length ? <div className="vg-inset vg-stack" key={id}><b>{features[id].label}</b>{features[id].fields.map(renderField)}</div>:null)}</>}
        </>}
      </section>
      <section className="cw-card vg-stack">
        {initial ? <SharedGuide token={token} preview={preview} planId={initial.planId} attached={previewSharedFile} onBusy={setUploading} onPending={setPendingGuide} onChange={attached=>onSharedFileChange?.(initial.planId,attached)}/> : <>
          <label className="vg-choice"><input checked={withGuide} type="checkbox" onChange={e=>{setWithGuide(e.target.checked);choose(null)}}/>
 <span>{tr('افزودن راهنمای مشترک پلن','Add a shared plan guide')}<small>{tr('اختیاری؛ برای همه مشترکان فعال. هر زمان می‌توانید آن را اضافه کنید.','Optional; visible to all active members. You can add it at any time.')}</small></span>
          </label>
          {withGuide && <DocumentPicker value={file} choose={choose} label={tr('راهنمای مشترک پلن','Shared guide')}/>}
        </>}
      </section>
      {error && <p role="alert" className="vg-error">{error}</p>}
      {pendingGuide && <p role="status">{tr('برای ادامه، فایل انتخابی را بارگذاری کنید یا از انتخاب آن انصراف دهید.','Upload the selected file or clear the selection to continue.')}</p>}
      <div className="vg-line">
        <button type="button" className="cw-btn cw-btn-secondary" disabled={uploading} onClick={onCancel}>{tr('بازگشت','Back')}</button>
        <LoadingButton type="submit" className="cw-btn cw-btn-primary" loading={loading} disabled={fetching||uploading||pendingGuide}>{initial?tr('ذخیره تغییرات','Save changes'):withGuide?tr('ساخت پلن و بارگذاری فایل','Create & upload'):tr('ساخت پلن','Create plan')}</LoadingButton>
      </div>
    </fieldset>
    <aside className="vg-side cw-card vg-stack">
      <small>{privateOnly?tr('پلن خصوصی','Private plan'):tr('پلن عمومی','Public plan')}</small>
      <h2 className="wrap-anywhere">{title||tr('پیش‌نمایش پلن','Plan preview')}</h2><p>{summary}</p>
      <div className="vg-price-preview">{discount && discount.amount > 0 && <small><s>{basePrice?.toLocaleString(fa?'fa':'en')}</s> · {discount.percent.toLocaleString(fa?'fa':'en')}٪ {tr('تخفیف','off')}</small>}<strong>{finalPrice === null ? '—' : finalPrice.toLocaleString(fa?'fa':'en')} {currencyLabel} · {duration} {tr('روز','days')}</strong></div>
      {includes.map(code=><div key={code} className="text-success-fg">✓ {programLabel(code,fa)}</div>)}
      {withGuide && file && <small>{tr('فایل مشترک','Shared guide')} · <bdi>{file.name}</bdi></small>}
    </aside>
  </form>
}
