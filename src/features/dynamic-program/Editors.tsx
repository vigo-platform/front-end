import { useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../shared/components/ui'
import { isPersianLanguage } from '../../shared/utils/language'
import { catalogName, foodUnits, frequencies, mealTypes, move, moveDay, nextDay, ordered, programNumber, sortDays, remove, replace, supplementUnits, timings } from './model'
import type { DraftDocument, WorkoutDay, WorkoutExercise, Meal, MealItem, NutritionDay, SupplementItem, ProgramKind } from './types'
import { IssueContext } from './issue-context'
import { editorKey } from './editor-identity'
import { daySlots, copyDay, selectedDayNumber, validateEditorRow, type EditorLocation, type EditorRowKind } from './editor-navigation'
import { Choice, MealTime, NumberField, TextField } from './EditorFields'
import { EditorForm, ProgramDialog } from './EditorForm'
import ActionMenu from '../coaches/components/ActionMenu'
import PlanIcon from '../coaches/components/plans/PlanIcon'
import { useStripSelection } from './useStripSelection'

const useLabels = () => {
  const {t,i18n}=useTranslation()
  const fa=isPersianLanguage(i18n)
  return {fa,label:(key:string,options?:Record<string,unknown>)=>t('dynamicProgram.'+key,options??{}),n:(n:number)=>programNumber(n,fa)}
}
const hasIssue = (path:string,issues:{path:string}[]) => issues.some(i=>i.path===path || i.path.startsWith(path+'.') || i.path.startsWith(path+'['))
type Mode = {row:EditorRowKind; index?:number; new?:boolean; focusPath?:string}
type Base<T> = {token:string;section:T|null;onChange:(value:T)=>void;disabled:boolean;request?:EditorLocation;onDismissRequest:()=>void}
type DayProps<T> = Base<T> & {dayNumber:number;onDayChange:(n:number)=>void}
function useForm(request:EditorLocation|undefined,onDismiss:()=>void,disabled:boolean) {
  const [local,setLocal]=useState<Mode>()
  const mode:Mode|undefined=request&&!disabled ? {row:request.row,index:request.row==='meal'?request.mealIndex:request.index,focusPath:request.fieldPath} : local
  return {mode,open:(next:Mode)=>{onDismiss();setLocal(next)},close:()=>{setLocal(undefined);onDismiss()}}
}
function ExerciseFields({ value, patch, path, focusPath }: {
  value: WorkoutExercise; patch: (change: Partial<WorkoutExercise>) => void; path: string; focusPath?: string
}) {
  const { label } = useLabels()
  const [range, setRange] = useState(() => (value.reps_max != null && value.reps_max !== value.reps_min) || focusPath === path + '.reps_max')
  const [advanced, setAdvanced] = useState(!!(value.rpe || value.tempo || value.notes))
  return <>
    {value.exercise_id === null && <TextField required label="name" path={path+'.name'} value={value.name} onChange={name=>patch({name})}/>}
    <div className="dp-effort">
      <div className="dp-effort-bar" role="group" aria-label={label('reps')}>
        <button type="button" aria-pressed={!range} onClick={() => {
          if (range) patch({reps_max: value.reps_min ?? null})
          setRange(false)
        }}>{label('fixedReps')}</button>
        <button type="button" aria-pressed={range} onClick={() => setRange(true)}>{label('repRange')}</button>
      </div>
      <div className="dp-effort-fields" data-range={range}>
        <NumberField required label="sets" path={path+'.sets'} value={value.sets} min={1} max={20} onChange={sets=>patch({sets})}/>
        <NumberField label={range ? 'repsMin' : 'reps'} path={path+'.reps_min'} value={value.reps_min} min={1} max={100}
          onChange={reps_min=>patch(range ? {reps_min} : {reps_min, reps_max:reps_min})}/>
        {range && <NumberField label="repsMax" path={path+'.reps_max'} value={value.reps_max} min={1} max={100} onChange={reps_max=>patch({reps_max})}/>}
      </div>
    </div>
    <div className="dp-effort-fields">
      <NumberField label="rest" path={path+'.rest_seconds'} value={value.rest_seconds} min={0} max={600} onChange={rest_seconds=>patch({rest_seconds})}/>
      <NumberField label="setTime" hint="timeHint" path={path+'.duration_seconds'} value={value.duration_seconds} min={1} max={3600} onChange={duration_seconds=>patch({duration_seconds})}/>
    </div>
    <details className="dp-exercise-details" data-editor-disclosure open={advanced} onToggle={e=>setAdvanced(e.currentTarget.open)}>
      <summary>{label('extraExerciseDetails')}</summary>
      <div className="dp-form-grid">
        <NumberField label="rpe" path={path+'.rpe'} value={value.rpe} min={1} max={10} step={0.5} onChange={rpe=>patch({rpe})}/>
        <TextField label="tempo" path={path+'.tempo'} value={value.tempo} max={12} onChange={tempo=>patch({tempo})}/>
      </div>
      <TextField label="notes" path={path+'.notes'} value={value.notes} max={300} multiline onChange={notes=>patch({notes})}/>
    </details>
  </>
}

function DayNavigation<T extends WorkoutDay|NutritionDay>({days,selected,onSelect,onAdd,disabled,kind}: {days:T[];selected:number;onSelect:(n:number)=>void;onAdd:()=>void;disabled:boolean;kind:'workout'|'nutrition'}) {
  const {label,n}=useLabels()
  const issues=useContext(IssueContext)
  const id=useId()
  const nav=useStripSelection(selected,days.length)
  const focusNew=useRef(false)
  const canAdd=nextDay(days)!=null
  useEffect(()=>{
    const active=nav.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if(focusNew.current){active?.focus({preventScroll:true});focusNew.current=false}
  },[selected,days.length,nav])
  return <div className="dp-day-tabs dp-strip-row" role="group" aria-label={label('dayNavigation')}>
    <div ref={nav} className="dp-week">
      {days.map((day,i)=>{
        const num=day.day_number
        const invalid=hasIssue(kind+'.days['+i+']',issues)
        const subtitle='exercises' in day?day.is_rest_day?label('restDay'):label('exerciseCount',{count:day.exercises.length,number:n(day.exercises.length)}):label('mealCount',{count:day.meals.length,number:n(day.meals.length)})
        return <button key={num} type="button" aria-label={label('day',{number:n(num)})} aria-pressed={num===selected} aria-describedby={(invalid?id+' ':'')+id+'-'+num} data-day-number={num} data-filled="true" onClick={()=>onSelect(num)}><span>{label('day',{number:n(num)})}{invalid&&<span className="dp-review-dot" aria-hidden="true">!</span>}</span>{day?.title && day.title!==label('day',{number:n(num)})?<><b dir="auto">{day.title}</b><small id={id+'-'+num}>{subtitle}</small></>:<b id={id+'-'+num} dir="auto">{subtitle}</b>}</button>
      })}
    </div>
    {canAdd && <button type="button" className="dp-add-day" aria-label={label('addDay')} disabled={disabled}
      onClick={()=>{focusNew.current=true;onAdd()}}>
      <span aria-hidden="true">+</span><b>{label('addDay')}</b>
      {!!days.length && <small><bdi dir="ltr">{n(days.length)} / {n(daySlots.length)}</bdi></small>}
    </button>}
    <span className="sr-only" id={id}>{label('needsReview')}</span>
  </div>
}
function Empty({title,hint}:{title:string;hint:string}) {
  return <div className="dp-editor-empty"><b>{title}</b><p>{hint}</p></div>
}
function Actions({title,edit,index,total,disabled,onEdit,onMove,onRemove,confirmRemove}:{title:string;edit:string;index:number;total:number;disabled:boolean;onEdit:()=>void;onMove:(step:number)=>void;onRemove:()=>void;confirmRemove?:string}) {
  const {label}=useLabels()
  return <div className="dp-item-actions" role="group" aria-label={title}>
    <button type="button" className="dp-edit-item" disabled={disabled} data-edit-row aria-haspopup="dialog" onClick={onEdit}>
      <PlanIcon name="edit" size={15}/>{label(edit)}
    </button>
    <ActionMenu disabled={disabled} label={label('serviceActions',{name:title})}>
      {total>1 && <>
        <button type="button" className="vg-sub-menu-action" disabled={index===0} onClick={()=>onMove(-1)}><PlanIcon name="up"/><span>{label('moveUp')}</span></button>
        <button type="button" className="vg-sub-menu-action" disabled={index===total-1} onClick={()=>onMove(1)}><PlanIcon name="down"/><span>{label('moveDown')}</span></button>
      </>}
      <button type="button" className="vg-sub-menu-action is-delete" onClick={()=>{if(!confirmRemove||window.confirm(confirmRemove)){onRemove();requestAnimationFrame(()=>{if(document.activeElement===document.body)document.querySelector<HTMLElement>('.dp-active-day button[data-row-add]:not(:disabled), .dp-supplement-list button[data-row-add]:not(:disabled), .dp-day-tabs button[aria-pressed=true], .dp-day-tabs .dp-add-day:not(:disabled)')?.focus()})}}}><PlanIcon name="close"/><span>{label('remove')}</span></button>
    </ActionMenu>
  </div>
}
type Stat={key:string;value:ReactNode}
function SummaryRow({path,title,index,stats,notes,actions}:{path:string;title:string;index:number;stats:Stat[];notes?:string|null;actions:ReactNode}) {
  const {label,n}=useLabels()
  const issues=useContext(IssueContext)
  const invalid=hasIssue(path,issues)
  return <article className="dp-editor-summary-row" data-editor-row data-issue-path={path} tabIndex={-1} data-invalid={invalid}>
    <div className="dp-summary-name"><span className="dp-item-index">{n(index+1)}</span><div><b dir="auto">{title||label('customLabel')}</b>{notes&&<small dir="auto" className="dp-summary-note">{notes}</small>}{invalid&&<small className="cw-field-error">{label('needsReview')}</small>}</div></div>
    <div className="dp-summary-stats">{stats.map(s=><div key={s.key}><small>{label(s.key)}</small><b data-summary-value={s.key}><bdi>{s.value??'—'}</bdi></b></div>)}</div>
    {actions}
  </article>
}
function ListHeading({title,count,add,disabled,onAdd}:{title:string;count:string;add:string;disabled:boolean;onAdd:()=>void}) {
  const {label}=useLabels()
  return <div className="dp-list-heading"><div><h3>{title}</h3><small>{count}</small></div><Button data-row-add aria-haspopup="dialog" disabled={disabled} size="sm" onClick={onAdd}>+ {label(add)}</Button></div>
}
function DayHeader<T extends WorkoutDay|NutritionDay>({day,days,path,selected,disabled,edit,onMove,onRemove,onCopy}:{day:T;days:T[];path:string;selected:number;disabled:boolean;edit:()=>void;onMove:(step:number)=>void;onRemove:()=>void;onCopy:()=>void}) {
  const {label,n}=useLabels()
  return <header className="dp-active-day-header" data-issue-path={path}><div>{day.title!==label('day',{number:n(selected)}) && <small>{label('day',{number:n(selected)})}</small>}<h3 dir="auto">{day.title}</h3>{day.notes&&<p dir="auto">{day.notes}</p>}</div><div className="dp-day-actions"><Button size="sm" variant="outline" disabled={disabled||days.length===7} aria-haspopup="dialog" onClick={onCopy}>{label('copyDay')}</Button><Actions title={label('day',{number:n(selected)})} edit="editDay" disabled={disabled} index={days.indexOf(day)} total={days.length} onEdit={edit} onMove={onMove} onRemove={onRemove} confirmRemove={label('confirmRemoveDay')}/></div></header>
}
function CopyDayDialog<T extends WorkoutDay|NutritionDay>({day,days,close,apply,disabled}:{day:T;days:T[];close:()=>void;apply:(target:number)=>void;disabled:boolean}) {
  const {label,n}=useLabels()
  const free=daySlots.filter(x=>!days.some(d=>d.day_number===x))
  const [target,setTarget]=useState<number|undefined>(free[0])
  return <ProgramDialog title={label('copyDay')} context={day.title} onClose={close} footer={<div className="dp-dialog-buttons"><Button variant="outline" onClick={close}>{label('catalogCancel')}</Button><Button disabled={disabled||target==null} onClick={()=>{if(target!=null)apply(target)}}>{label('copy')}</Button></div>}>
    <p>{label('copyDayHint')}</p><div className="dp-copy-slots" role="group" aria-label={label('copyToDay')}>{free.map(x=><button type="button" key={x} aria-pressed={target===x} onClick={()=>setTarget(x)}>{label('day',{number:n(x)})}</button>)}</div>
  </ProgramDialog>
}
function rowValidation(kind:ProgramKind,path:string,content:DraftDocument){ return validateEditorRow(content,kind,path) }
const doc=(section:Partial<DraftDocument>):DraftDocument=>({workout:null,nutrition:null,supplement:null,...section})

export function WorkoutEditor({token,section,onChange,disabled,dayNumber:requestedDay,onDayChange,request,onDismissRequest}:DayProps<NonNullable<DraftDocument['workout']>>) {
  const {label,n,fa}=useLabels()
  const days=sortDays(section?.days??[])
  const dayNumber=selectedDayNumber(days,requestedDay)
  const di=days.findIndex(d=>d.day_number===dayNumber),day=days[di]
  const index=di<0?days.filter(d=>d.day_number<dayNumber).length:di
  const path='workout.days['+index+']'
  const context=label('day',{number:n(dayNumber)})
  const setDays=(value:WorkoutDay[])=>onChange({days:sortDays(value)})
  const addDay=()=>{
    const number=nextDay(days)
    if(disabled||number==null)return
    setDays([...days,{day_number:number,title:label('day',{number:n(number)}),is_rest_day:false,exercises:[]}])
    onDayChange(number)
  }
  const candidate=(value:WorkoutDay)=>sortDays(day?replace(days,di,value):[...days,value])
  const entries=day?.exercises??[]
  const setEntries=(value:WorkoutExercise[])=>{if(day)setDays(candidate({...day,exercises:ordered(value)}))}
  const {mode,open,close}=useForm(request,onDismissRequest,disabled)
  const [copy,setCopy]=useState(false)
  const ei=mode?.index??entries.length,ex=entries[ei]
  const ep=path+'.exercises['+ei+']'
  const exCandidate=(value:WorkoutExercise)=>ordered(ex?replace(entries,ei,value):[...entries,value])
  return <div className="dp-workspace">
    <DayNavigation days={days} selected={dayNumber} onSelect={onDayChange} onAdd={addDay} disabled={disabled} kind="workout"/>
    <section key={dayNumber} className="dp-active-day" aria-label={day?context:label('days')}>
      {!day?<Empty title={label('emptyWorkout')} hint={label('emptyWorkoutHint')}/>:<>
        <DayHeader day={day} days={days} path={path} selected={dayNumber} disabled={disabled} edit={()=>open({row:'workoutDay'})} onMove={step=>{const target=days[di+step];if(target){setDays(moveDay(days,di,step));onDayChange(target.day_number)}}} onRemove={()=>{setDays(remove(days,di));onDayChange((days[di+1]??days[di-1])?.day_number??1)}} onCopy={()=>setCopy(true)}/>
        {day.is_rest_day?<div className="dp-editor-empty"><b>{label('restDay')}</b><p>{label('restDayHint')}</p></div>:<>
          <ListHeading title={label('exercises')} count={label('exerciseCount',{count:entries.length,number:n(entries.length)})} add="addExercise" disabled={disabled||entries.length>=60} onAdd={()=>open({row:'exercise',new:true})}/>
          <div className="dp-summary-list">{entries.map((value,i)=><SummaryRow key={editorKey(value,i)} path={path+'.exercises['+i+']'} title={value.name??''} index={i} notes={value.notes} stats={[{key:'sets',value:value.sets==null?'—':n(value.sets)},...(value.reps_min==null?[]:[{key:'reps',value:n(value.reps_min)+(value.reps_max!=null&&value.reps_max!==value.reps_min?'–'+n(value.reps_max):'')}]),...(value.duration_seconds==null?[]:[{key:'duration',value:n(value.duration_seconds)}]),...(value.rest_seconds==null?[]:[{key:'rest',value:n(value.rest_seconds)}])]} actions={<Actions title={label('exerciseNumber',{number:n(i+1)})} edit="editExercise" index={i} total={entries.length} disabled={disabled} onEdit={()=>open({row:'exercise',index:i})} onMove={step=>setEntries(move(entries,i,step))} onRemove={()=>setEntries(remove(entries,i))}/>}/>)}</div>
          {!entries.length&&<p className="dp-empty-list">{label('emptyExerciseList')}</p>}
        </>}
      </>}
    </section>
    {copy&&day&&<CopyDayDialog day={day} days={days} close={()=>setCopy(false)} disabled={disabled} apply={target=>{setDays(copyDay(days,day,target));onDayChange(target);setCopy(false)}}/>}
    {mode?.row==='workoutDay'&&day&&<EditorForm key={path} title={label('editDay')} context={context} initial={day} path={path} isNew={false} disabled={disabled} focusPath={mode.focusPath} onClose={close} validate={value=>rowValidation('WORKOUT',path,doc({workout:{days:candidate(value)}}))} onApply={value=>{setDays(candidate(value));close()}}>
      {(value,patch)=><><TextField required label="dayTitle" path={path+'.title'} value={value.title} max={80} onChange={title=>patch({title})}/><label className="dp-rest-choice" data-issue-path={path+'.is_rest_day'}><input type="checkbox" checked={value.is_rest_day} onChange={e=>{if(!e.target.checked||!value.exercises.length||window.confirm(label('removeRest')))patch({is_rest_day:e.target.checked,exercises:e.target.checked?[]:value.exercises})}}/><span><b>{label('restDay')}</b><small>{label('restDayHint')}</small></span></label><TextField label="notes" path={path+'.notes'} max={400} value={value.notes} multiline onChange={notes=>patch({notes})}/></>}
    </EditorForm>}
    {mode?.row==='exercise'&&day&&<EditorForm key={ep} title={label(ex?'editExercise':'addExercise')} context={day.title===context?context:context+' · '+day.title} initial={ex??{position:entries.length+1,exercise_id:null,name:'',sets:null,rest_seconds:60}} path={ep} isNew={!ex} disabled={disabled} focusPath={mode.focusPath} onClose={close} catalog={{token,kind:'exercises',field:'exercise_id',name:v=>v.name,choose:(v,item)=>({...v,exercise_id:item?.id??null,name:item?catalogName(item,fa):''})}} validate={value=>rowValidation('WORKOUT',ep,doc({workout:{days:candidate({...day,exercises:exCandidate(value)})}}))} allowAnother={!ex&&entries.length<59} onApply={(value,again)=>{setEntries(exCandidate(value));if(again)open({row:'exercise',new:true});else close()}}>
      {(value,patch)=><ExerciseFields value={value} patch={patch} path={ep} focusPath={mode.focusPath}/>}
    </EditorForm>}
  </div>
}

export function NutritionEditor({token,section,onChange,disabled,dayNumber:requestedDay,onDayChange,mealIndex,onMealChange,request,onDismissRequest}:DayProps<NonNullable<DraftDocument['nutrition']>>&{mealIndex:number;onMealChange:(n:number)=>void}) {
  const {label,n,fa}=useLabels()
  const issues=useContext(IssueContext)
  const days=sortDays(section?.days??[])
  const dayNumber=selectedDayNumber(days,requestedDay)
  const di=days.findIndex(d=>d.day_number===dayNumber),day=days[di]
  const index=di<0?days.filter(d=>d.day_number<dayNumber).length:di
  const path='nutrition.days['+index+']',context=label('day',{number:n(dayNumber)})
  const setDays=(value:NutritionDay[])=>onChange({days:sortDays(value)})
  const addDay=()=>{
    const number=nextDay(days)
    if(disabled||number==null)return
    setDays([...days,{day_number:number,title:label('day',{number:n(number)}),meals:[]}])
    onDayChange(number);onMealChange(0)
  }
  const candidate=(value:NutritionDay)=>sortDays(day?replace(days,di,value):[...days,value])
  const meals=day?.meals??[]
  const mi=Math.max(0,Math.min(mealIndex,meals.length-1)),meal=meals[mi]
  const mealNav=useStripSelection(mi,meals.length)
  const mp=path+'.meals['+mi+']'
  const setMeals=(value:Meal[])=>{if(day)setDays(candidate({...day,meals:ordered(value)}))}
  const items=meal?.items??[]
  const mealCandidate=(value:Meal,i:number)=>ordered(i<meals.length?replace(meals,i,value):[...meals,value])
  const setItems=(value:MealItem[])=>{if(meal)setMeals(mealCandidate({...meal,items:ordered(value)},mi))}
  const {mode,open,close}=useForm(request,onDismissRequest,disabled)
  const [copy,setCopy]=useState(false)
  const mei=mode?.new?meals.length:mode?.index??mi,editedMeal=meals[mei],mep=path+'.meals['+mei+']'
  const fi=mode?.index??items.length,food=items[fi],fp=mp+'.items['+fi+']'
  const nextType = mealTypes.find(type => !meals.some(m => m.meal_type === type)) ?? 'SNACK'
  const quickMeal = (type: string) => {
    if (!day || disabled || meals.length >= 15) return
    setMeals([...meals, { position: meals.length + 1, title: label(type), meal_type: type, items: [] }])
    onMealChange(meals.length)
  }
  const itemCandidate=(value:MealItem)=>ordered(food?replace(items,fi,value):[...items,value])
  return <div className="dp-workspace">
    <DayNavigation days={days} selected={dayNumber} onSelect={x=>{onDayChange(x);onMealChange(0)}} onAdd={addDay} disabled={disabled} kind="nutrition"/>
    <section key={dayNumber} className="dp-active-day" aria-label={day?context:label('days')}>
      {!day?<Empty title={label('emptyNutrition')} hint={label('emptyNutritionHint')}/>:<>
        <DayHeader day={day} days={days} path={path} selected={dayNumber} disabled={disabled} edit={()=>open({row:'nutritionDay'})} onMove={step=>{const target=days[di+step];if(target){setDays(moveDay(days,di,step));onDayChange(target.day_number)}}} onRemove={()=>{setDays(remove(days,di));onDayChange((days[di+1]??days[di-1])?.day_number??1);onMealChange(0)}} onCopy={()=>setCopy(true)}/>
        <div className="dp-meal-nav">
          {meals.length > 0 && <div ref={mealNav} className="dp-meal-tabs" role="group" aria-label={label('mealNavigation')}>
            {meals.map((m,i)=><button key={editorKey(m,i)} type="button" aria-pressed={mi===i} onClick={()=>onMealChange(i)}>
              <b dir="auto">{m.title}{hasIssue(path+'.meals['+i+']',issues)&&<span className="dp-review-dot"> !</span>}</b>
              <small>{label('foodCount',{count:m.items.length,number:n(m.items.length)})}</small>
            </button>)}
          </div>}
          {!meals.length && <h3>{label('quickMeal')}</h3>}
          <Button type="button" variant="outline" data-row-add size="sm" aria-haspopup="dialog" disabled={disabled || meals.length >= 15} onClick={()=>open({row:'meal',new:true})}>+ {label('addMeal')}</Button>
        </div>
        {meal?<div className="dp-meal-panel" data-issue-path={mp}>
          <header className="dp-active-meal-header">
            <div><h3 dir="auto">{meal.title}</h3>
              <small>{meal.title !== label(meal.meal_type) && label(meal.meal_type)} {meal.time_hint && <bdi>{meal.time_hint}</bdi>}</small>
              {meal.notes && <p dir="auto">{meal.notes}</p>}
            </div>
            <Button type="button" data-row-add size="sm" aria-haspopup="dialog" disabled={disabled||items.length>=50} onClick={()=>open({row:'food',new:true})}>+ {label('addFood')}</Button>
            <Actions title={label('meal',{number:n(mi+1)})} edit="editMeal" index={mi} total={meals.length} disabled={disabled} onEdit={()=>open({row:'meal',index:mi})} onMove={step=>{setMeals(move(meals,mi,step));onMealChange(mi+step)}} onRemove={()=>{setMeals(remove(meals,mi));onMealChange(Math.max(0,Math.min(mi,meals.length-2)))}} confirmRemove={label('confirmRemoveMeal')}/></header>
          <div className="dp-summary-list">{items.map((value,i)=><SummaryRow key={editorKey(value,i)} path={mp+'.items['+i+']'} title={value.name??''} index={i} notes={value.note} stats={[{key:'amount',value:value.amount==null?'—':n(value.amount)},{key:'unit',value:label(value.unit)}]} actions={<Actions title={label('foodNumber',{number:n(i+1)})} edit="editFood" index={i} total={items.length} disabled={disabled} onEdit={()=>open({row:'food',index:i})} onMove={step=>setItems(move(items,i,step))} onRemove={()=>setItems(remove(items,i))}/>}/>)}</div>
          {!items.length&&<p className="dp-empty-list">{label('emptyFoodList')}</p>}
        </div>:<div className="dp-quick-meals">{mealTypes.map(type=><button type="button" key={type} disabled={disabled} onClick={()=>quickMeal(type)}>
          <PlanIcon name="plus" size={15}/>{label(type)}
        </button>)}</div>}
      </>}
    </section>
    {copy&&day&&<CopyDayDialog day={day} days={days} close={()=>setCopy(false)} disabled={disabled} apply={target=>{setDays(copyDay(days,day,target));onDayChange(target);onMealChange(0);setCopy(false)}}/>}
    {mode?.row==='nutritionDay'&&day&&<EditorForm key={path} title={label('editDay')} context={context} initial={day} path={path} isNew={false} disabled={disabled} focusPath={mode.focusPath} onClose={close} validate={v=>rowValidation('NUTRITION',path,doc({nutrition:{days:candidate(v)}}))} onApply={v=>{setDays(candidate(v));close()}}>
      {(v,patch)=><><TextField required label="dayTitle" path={path+'.title'} value={v.title} max={80} onChange={title=>patch({title})}/><TextField label="notes" path={path+'.notes'} value={v.notes} max={400} multiline onChange={notes=>patch({notes})}/></>}
    </EditorForm>}
    {mode?.row==='meal'&&day&&<EditorForm key={mep} title={label(editedMeal?'editMeal':'addMeal')} context={day.title===context?context:context+' · '+day.title} initial={editedMeal??{position:meals.length+1,meal_type:nextType,title:label(nextType),items:[]}} path={mep} isNew={!editedMeal} disabled={disabled} focusPath={mode.focusPath} onClose={close} validate={v=>rowValidation('NUTRITION',mep,doc({nutrition:{days:candidate({...day,meals:mealCandidate(v,mei)})}}))} allowAnother={!editedMeal&&meals.length<14} onApply={(v,again)=>{setMeals(mealCandidate(v,mei));onMealChange(mei);if(again)open({row:'meal',new:true});else close()}}>
      {(v,patch)=><><TextField required label="mealTitle" path={mep+'.title'} value={v.title} max={80} onChange={title=>patch({title})}/><div className="dp-form-grid"><Choice label="mealType" disabled={disabled} path={mep+'.meal_type'} value={v.meal_type} options={mealTypes} onChange={meal_type=>patch({meal_type, title: v.title === label(v.meal_type) ? label(meal_type) : v.title})}/><MealTime path={mep+'.time_hint'} value={v.time_hint} disabled={disabled} onChange={time_hint=>patch({time_hint})}/></div><TextField label="notes" path={mep+'.notes'} max={400} value={v.notes} multiline onChange={notes=>patch({notes})}/></>}
    </EditorForm>}
    {mode?.row==='food'&&day&&meal&&<EditorForm key={fp} title={label(food?'editFood':'addFood')} context={context+' · '+meal.title} initial={food??{position:items.length+1,food_id:null,name:'',amount:null,unit:'GRAM'}} path={fp} isNew={!food} disabled={disabled} focusPath={mode.focusPath} onClose={close} catalog={{token,kind:'foods',field:'food_id',name:v=>v.name,choose:(v,item)=>({...v,food_id:item?.id??null,name:item?catalogName(item,fa):'',unit:food?v.unit:item?'SERVING':'GRAM'})}} validate={v=>rowValidation('NUTRITION',fp,doc({nutrition:{days:candidate({...day,meals:mealCandidate({...meal,items:itemCandidate(v)},mi)})}}))} allowAnother={!food&&items.length<49} onApply={(v,again)=>{setItems(itemCandidate(v));if(again)open({row:'food',new:true});else close()}}>
      {(v,patch)=><>{v.food_id===null&&<TextField required label="name" path={fp+'.name'} value={v.name} onChange={name=>patch({name})}/>}<div className="dp-form-grid"><NumberField required label="amount" path={fp+'.amount'} value={v.amount} min={0.01} max={5000} step={0.01} onChange={amount=>patch({amount})}/><Choice label="unit" path={fp+'.unit'} value={v.unit} options={foodUnits} disabled={disabled} onChange={unit=>patch({unit})}/></div><TextField label="notes" path={fp+'.note'} value={v.note} max={200} multiline onChange={note=>patch({note})}/></>}
    </EditorForm>}
  </div>
}
export function SupplementEditor({token,section,onChange,disabled,request,onDismissRequest}:Base<NonNullable<DraftDocument['supplement']>>) {
  const {label,n,fa}=useLabels()
  const entries=section?.items??[]
  const {mode,open,close}=useForm(request,onDismissRequest,disabled)
  const index=mode?.index??entries.length,item=entries[index],path='supplement.items['+index+']'
  const setEntries=(items:SupplementItem[])=>onChange({items:ordered(items)})
  const candidate=(v:SupplementItem)=>ordered(item?replace(entries,index,v):[...entries,v])
  return <section className="dp-active-day dp-supplement-list"><ListHeading title={label('supplements')} count={label('supplementCount',{count:entries.length,number:n(entries.length)})} add="addSupplement" disabled={disabled||entries.length>=50} onAdd={()=>open({row:'supplement',new:true})}/>
    <div className="dp-summary-list">{entries.map((v,i)=><SummaryRow key={editorKey(v,i)} path={'supplement.items['+i+']'} title={v.name??''} index={i} notes={v.notes} stats={[{key:'dose',value:v.dose==null?'—':n(v.dose)},{key:'unit',value:label(v.unit)},{key:'timing',value:label(v.timing)},{key:'frequency',value:label(v.frequency)}]} actions={<Actions title={label('supplementNumber',{number:n(i+1)})} edit="editSupplement" index={i} total={entries.length} disabled={disabled} onEdit={()=>open({row:'supplement',index:i})} onMove={step=>setEntries(move(entries,i,step))} onRemove={()=>setEntries(remove(entries,i))}/>}/>)}</div>
    {!entries.length&&<div className="dp-editor-empty"><b>{label('emptySupplement')}</b><p>{label('emptySupplementHint')}</p></div>}
    {mode?.row==='supplement'&&<EditorForm key={path} title={label(item?'editSupplement':'addSupplement')} context={label('SUPPLEMENT')} initial={item??{position:entries.length+1,supplement_id:null,name:'',dose:null,unit:'GRAM',timing:'ANYTIME',frequency:'DAILY'}} path={path} isNew={!item} disabled={disabled} focusPath={mode.focusPath} onClose={close} catalog={{token,kind:'supplements',field:'supplement_id',name:v=>v.name,choose:(v,choice)=>({...v,supplement_id:choice?.id??null,name:choice?catalogName(choice,fa):'',unit:item?v.unit:choice?.default_unit??'GRAM'})}} validate={v=>rowValidation('SUPPLEMENT',path,doc({supplement:{items:candidate(v)}}))} allowAnother={!item&&entries.length<49} onApply={(v,again)=>{setEntries(candidate(v));if(again)open({row:'supplement',new:true});else close()}}>
      {(v,patch)=><>{v.supplement_id===null&&<TextField required label="name" path={path+'.name'} value={v.name} onChange={name=>patch({name})}/>}<div className="dp-form-grid"><NumberField required label="dose" path={path+'.dose'} value={v.dose} min={0.01} max={10000} step={0.01} onChange={dose=>patch({dose})}/><Choice label="unit" path={path+'.unit'} options={supplementUnits} value={v.unit} disabled={disabled} onChange={unit=>patch({unit})}/></div><h3 className="dp-form-section-title">{label('scheduleDetails')}</h3><div className="dp-form-grid"><Choice label="timing" path={path+'.timing'} options={timings} value={v.timing} disabled={disabled} onChange={timing=>patch({timing})}/><Choice label="frequency" path={path+'.frequency'} options={frequencies} value={v.frequency} disabled={disabled} onChange={frequency=>patch({frequency})}/></div><TextField label="notes" path={path+'.notes'} value={v.notes} max={400} multiline onChange={notes=>patch({notes})}/></>}
    </EditorForm>}
  </section>
}
