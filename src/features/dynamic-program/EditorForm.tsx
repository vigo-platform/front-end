import { useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { CatalogBrowser } from './CatalogPicker'
import { focusEditorPath } from './editor-focus'
import { IssueContext } from './issue-context'
import { mergeIssues } from './editor-validation'
import type { CatalogItem, CatalogKind, ProgramIssue } from './types'

export function ProgramDialog({ title, context, onClose, children, footer, wide = false }: { title: string; context?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const node = ref.current!
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    node.showModal()
    return () => { node.close(); if (opener?.isConnected && !opener.matches(':disabled')) opener.focus({preventScroll:true}) }
  }, [])
  return <dialog ref={ref} className={'dp-program-dialog' + (wide ? ' dp-dialog-wide' : '')} aria-labelledby={id} onCancel={e => { if(e.target!==e.currentTarget)return; e.preventDefault(); onClose() }}>
    <header className="dp-dialog-header"><div>{context && <small>{context}</small>}<h2 id={id}>{title}</h2></div><Button variant="ghost" size="sm" onClick={onClose} aria-label={t('dynamicProgram.close')} data-form-close>×</Button></header>
    <div className="dp-dialog-body">{children}</div>
    {footer && <footer className="dp-dialog-footer">{footer}</footer>}
  </dialog>
}

type CatalogConfig<T> = { token:string; kind:CatalogKind; field:string; name:(value:T)=>string | null | undefined; choose:(value:T,item:CatalogItem|null)=>T }
type Props<T> = {
  title:string; context:string; initial:T; path:string; isNew:boolean; disabled:boolean; focusPath?:string;
  catalog?:CatalogConfig<T>; allowAnother?:boolean; validate:(value:T)=>ProgramIssue[]; onApply:(value:T,again:boolean)=>void; onClose:()=>void;
  children:(value:T,patch:(change:Partial<T>)=>void)=>ReactNode
}
export function EditorForm<T>({title,context,initial,path,isNew,disabled,focusPath,catalog,allowAnother,validate,onApply,onClose,children}:Props<T>) {
  const {t} = useTranslation()
  const [value,setValue] = useState(initial)
  const [choosing,setChoosing] = useState(!!catalog && isNew)
  const [attempted,setAttempted] = useState(false)
  const [picked,setPicked] = useState(false)
  const formId = useId()
  const form = useRef<HTMLFormElement>(null)
  const external = useContext(IssueContext)
  const dirty = JSON.stringify(value)!==JSON.stringify(initial) || picked
  const currentRowIssues = external.filter(i=>i.path===path || i.path.startsWith(path+'.') && /^[a-z_]+$/.test(i.path.slice(path.length+1)))
  const local = attempted || currentRowIssues.length ? validate(value) : []
  const initialLocal = currentRowIssues.length ? validate(initial) : []
  const inherited = currentRowIssues.filter(i=>{
    if(initialLocal.some(old=>old.path===i.path && old.code===i.code))return false
    const field = i.path.slice(path.length+1) as keyof T
    if(picked && (field===catalog?.field || field==='name'))return false
    return i.path===path || Object.is(value[field],initial[field])
  })
  const issues = mergeIssues(local,inherited)
  function close() { if (!dirty || window.confirm(t('dynamicProgram.discardFormConfirm'))) onClose() }
  useEffect(()=>{
    if (!dirty) return
    const warn = (e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  useEffect(()=>{
    const id = requestAnimationFrame(()=>{
      if (choosing) { document.querySelector<HTMLElement>('dialog.dp-program-dialog[open] [data-catalog-search]')?.focus(); return }
      if (!form.current) return
      if (focusPath && !picked && focusEditorPath(form.current,focusPath)) return
      (form.current.querySelector<HTMLElement>('input:not(:disabled),textarea:not(:disabled)') ?? form.current.querySelector<HTMLElement>('button:not(:disabled)'))?.focus()
    })
    return ()=>cancelAnimationFrame(id)
  },[choosing,focusPath,picked])
  function submit(e:React.FormEvent) {
    e.preventDefault()
    if (disabled) return
    const found = validate(value)
    setAttempted(true)
    if (found.length) { requestAnimationFrame(()=>{if(form.current)focusEditorPath(form.current,found[0].path)}); return }
    const submitter=(e.nativeEvent as SubmitEvent).submitter
    onApply(value,!!allowAnother && submitter?.getAttribute('data-add-another')==='true')
  }
  const refPath = path+'.'+catalog?.field
  return <ProgramDialog title={choosing?t('dynamicProgram.chooseItem'):title} context={context} onClose={close} wide={choosing} footer={choosing ?
    <Button variant="outline" onClick={()=>isNew&&!picked?close():setChoosing(false)}>{t(isNew&&!picked?'dynamicProgram.catalogCancel':'dynamicProgram.backToDetails')}</Button> :
    <><small>{t('dynamicProgram.formDraftHint')}</small><div className="dp-dialog-buttons"><Button variant="outline" onClick={close}>{t('dynamicProgram.catalogCancel')}</Button><Button type="submit" form={formId} disabled={disabled}>{t(isNew?'dynamicProgram.addToDraft':'dynamicProgram.applyToDraft')}</Button>{isNew&&allowAnother&&<Button type="submit" form={formId} variant="secondary" disabled={disabled} data-add-another="true">{t('dynamicProgram.addAndContinue')}</Button>}</div></>}>
    {choosing && catalog ? <CatalogBrowser token={catalog.token} kind={catalog.kind} disabled={disabled} pick={item=>{setValue(old=>catalog.choose(old,item));setPicked(true);setChoosing(false)}}/> :
    <IssueContext.Provider value={issues}><form id={formId} ref={form} onSubmit={submit} noValidate className="dp-editor-form">
      <fieldset disabled={disabled} className="dp-fieldset">
        {catalog && <div className="dp-form-catalog" data-issue-path={refPath}><div><small>{t('dynamicProgram.catalogSelection')}</small><b dir="auto">{catalog.name(value)||t('dynamicProgram.customLabel')}</b>{issues.filter(i=>i.path===refPath).map((i,index)=><small key={index} className="cw-field-error">{t('dynamicProgram.'+i.code,{defaultValue:t('dynamicProgram.unknownIssue')})}</small>)}</div><Button size="sm" variant="outline" onClick={()=>setChoosing(true)}>{t(issues.some(i=>i.path===refPath)?'dynamicProgram.replaceCatalogItem':'dynamicProgram.changeItem')}</Button></div>}
        {children(value,change=>setValue(old=>({...old,...change})))}
        {attempted && local.length>0 && <p className="cw-field-error" role="alert">{t('dynamicProgram.formValidationHint')}</p>}
      </fieldset>
    </form></IssueContext.Provider>}
  </ProgramDialog>
}
