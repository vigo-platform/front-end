import { useState } from 'react'
import { programService } from '../services/program.service'
import type { FoodCatalogItem, FoodUnit, MealType, ProgramDraftMeal, ProgramDraftMealItem, ProgramDraftNutritionDay, ProgramDraftNutritionSection, ProgramIssue } from '../types/program.types'
import { emptyMeal, emptyMealItem, emptyNutritionDay, FOOD_UNITS, issueCode, issueText, MAX_DAYS, MEAL_TYPES, mealTypeLabel, nextDayNumber } from '../utils/program-draft'
import CatalogPicker from './CatalogPicker'
import { inputClass } from './program-classes'
import { ProgramField } from './ProgramField'

const num = (value: string) => (value.trim() === '' ? null : Number(value))
const label = (fa: boolean, f: string, e: string) => (fa ? f : e)
const LIMIT_MEALS = 15
const LIMIT_ITEMS = 50

/** NUTRITION editor: days, meals and food items picked from the backend food catalogue (custom items allowed). */
export default function NutritionEditor({ token, fa, section, issues, onChange }: {
  token: string
  fa: boolean
  section: ProgramDraftNutritionSection
  issues: ProgramIssue[]
  onChange: (next: ProgramDraftNutritionSection) => void
}) {
  const [picker, setPicker] = useState<{ day: number; meal: number; item: number | null } | null>(null)
  const days = section.days
  const issue = (path: string) => issueCode(issues, 'nutrition.' + path)

  const setDays = (next: ProgramDraftNutritionDay[]) => onChange({ days: next })
  const updateDay = (dayIndex: number, patch: Partial<ProgramDraftNutritionDay>) =>
    setDays(days.map((day, i) => (i === dayIndex ? { ...day, ...patch } : day)))
  const updateMeal = (dayIndex: number, mealIndex: number, patch: Partial<ProgramDraftMeal>) =>
    updateDay(dayIndex, { meals: days[dayIndex].meals.map((meal, i) => (i === mealIndex ? { ...meal, ...patch } : meal)) })
  const updateItem = (dayIndex: number, mealIndex: number, itemIndex: number, patch: Partial<ProgramDraftMealItem>) =>
    updateMeal(dayIndex, mealIndex, { items: days[dayIndex].meals[mealIndex].items.map((item, i) => (i === itemIndex ? { ...item, ...patch } : item)) })

  function pick(food: FoodCatalogItem) {
    if (!picker) return
    const target = picker
    setPicker(null)
    const name = fa ? food.name_fa : food.name_en || food.name_fa
    if (target.item === null) {
      const existing = days[target.day].meals[target.meal].items
      updateMeal(target.day, target.meal, { items: [...existing, { ...emptyMealItem(existing.length + 1), food_id: food.id, name, unit: 'SERVING' }] })
    } else {
      updateItem(target.day, target.meal, target.item, { food_id: food.id, name })
    }
  }

  return <div className="space-y-4">
    {issue('days') && <p role="alert" className="rounded-xl bg-danger-surface p-3 text-xs text-danger-fg">{issueText(issue('days'), fa)}</p>}
    {days.length === 0 && <p className="rounded-2xl border border-dashed border-border-default p-4 text-sm text-fg-secondary">
      {label(fa, 'هنوز روز تغذیه‌ای اضافه نشده است.', 'No nutrition day yet.')}
    </p>}
    {days.map((day, dayIndex) => {
      const dayPrefix = `days[${dayIndex}]`
      return <section key={dayIndex} className="space-y-3 rounded-2xl border border-border-default bg-surface p-4">
        <div className="flex flex-wrap items-end gap-3">
          <ProgramField label={label(fa, 'شماره روز', 'Day number')} issue={issue(`${dayPrefix}.day_number`)} className="w-24">
            <select className={inputClass} value={day.day_number} onChange={event => updateDay(dayIndex, { day_number: Number(event.target.value) })}>
              {Array.from({ length: MAX_DAYS }, (_, i) => i + 1).map(number => <option key={number} value={number}>{number.toLocaleString(fa ? 'fa' : 'en')}</option>)}
            </select>
          </ProgramField>
          <ProgramField label={label(fa, 'عنوان روز', 'Day title')} issue={issue(`${dayPrefix}.title`)} className="min-w-40 flex-1">
            <input className={inputClass} value={day.title} maxLength={80} onChange={event => updateDay(dayIndex, { title: event.target.value })} />
          </ProgramField>
          <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-danger-fg hover:bg-surface-muted" onClick={() => { setPicker(null); setDays(days.filter((_, i) => i !== dayIndex)) }}>
            {label(fa, 'حذف روز', 'Remove day')}
          </button>
        </div>
        <ProgramField label={label(fa, 'یادداشت روز (اختیاری)', 'Day notes (optional)')} issue={issue(`${dayPrefix}.notes`)}>
          <input className={inputClass} value={day.notes ?? ''} maxLength={400} onChange={event => updateDay(dayIndex, { notes: event.target.value || null })} />
        </ProgramField>
        {day.meals.map((meal, mealIndex) => {
          const mealPrefix = `${dayPrefix}.meals[${mealIndex}]`
          const mealIssue = (field: string) => issue(`${mealPrefix}.${field}`)
          return <div key={mealIndex} className="space-y-3 rounded-xl border border-border-default bg-surface-subtle p-3">
            <div className="flex flex-wrap items-end gap-3">
              <ProgramField label={label(fa, 'نوع وعده', 'Meal type')} issue={mealIssue('meal_type')} className="w-36">
                <select className={inputClass} value={meal.meal_type ?? ''} onChange={event => updateMeal(dayIndex, mealIndex, { meal_type: (event.target.value || null) as MealType | null })}>
                  <option value="">—</option>
                  {MEAL_TYPES.map(type => <option key={type} value={type}>{mealTypeLabel(type, fa)}</option>)}
                </select>
              </ProgramField>
              <ProgramField label={label(fa, 'عنوان وعده', 'Meal title')} issue={mealIssue('title')} className="min-w-32 flex-1">
                <input className={inputClass} value={meal.title} maxLength={80} onChange={event => updateMeal(dayIndex, mealIndex, { title: event.target.value })} />
              </ProgramField>
              <ProgramField label={label(fa, 'ساعت (HH:MM)', 'Time (HH:MM)')} issue={mealIssue('time_hint')} className="w-32">
                <input className={inputClass} value={meal.time_hint ?? ''} placeholder="08:00" maxLength={5} onChange={event => updateMeal(dayIndex, mealIndex, { time_hint: event.target.value || null })} />
              </ProgramField>
              <button type="button" className="min-h-10 rounded-xl border border-border-default bg-surface px-3 text-xs font-bold text-danger-fg" onClick={() => { setPicker(null); updateDay(dayIndex, { meals: day.meals.filter((_, i) => i !== mealIndex) }) }}>
                {label(fa, 'حذف وعده', 'Remove meal')}
              </button>
            </div>
            {meal.items.map((item, itemIndex) => {
              const prefix = `${mealPrefix}.items[${itemIndex}]`
              const itemIssue = (field: string) => issue(`${prefix}.${field}`)
              return <div key={itemIndex} className="space-y-2 rounded-lg border border-border-default bg-surface p-3">
                <div className="flex flex-wrap items-end gap-2">
                  {item.food_id != null
                    ? <>
                        <p className="min-h-10 flex-1 py-2 text-sm font-bold text-fg">{item.name} <span className="text-xs font-normal text-fg-muted">#{item.food_id.toLocaleString(fa ? 'fa' : 'en')}</span></p>
                        <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-fg" onClick={() => setPicker({ day: dayIndex, meal: mealIndex, item: itemIndex })}>
                          {label(fa, 'تغییر از کاتالوگ', 'Change from catalogue')}
                        </button>
                      </>
                    : <ProgramField label={label(fa, 'نام مادهٔ غذایی اختصاصی', 'Custom food name')} issue={itemIssue('name')} className="min-w-36 flex-1">
                        <input className={inputClass} value={item.name} maxLength={120} onChange={event => updateItem(dayIndex, mealIndex, itemIndex, { name: event.target.value })} />
                      </ProgramField>}
                  {item.food_id == null && <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-fg" onClick={() => setPicker({ day: dayIndex, meal: mealIndex, item: itemIndex })}>
                    {label(fa, 'انتخاب از کاتالوگ', 'Pick from catalogue')}
                  </button>}
                  <button type="button" className="min-h-10 rounded-xl border border-border-default px-3 text-xs font-bold text-danger-fg" onClick={() => updateMeal(dayIndex, mealIndex, { items: meal.items.filter((_, i) => i !== itemIndex) })}>
                    {label(fa, 'حذف', 'Remove')}
                  </button>
                </div>
                {itemIssue('food_id') && <p role="alert" className="text-[11px] text-danger-fg">{issueText(itemIssue('food_id'), fa)}</p>}
                <div className="grid gap-3 sm:grid-cols-4">
                  <ProgramField label={label(fa, 'مقدار', 'Amount')} issue={itemIssue('amount')} hint={label(fa, 'قاشق/واحد یا گرم', 'Servings or grams')}>
                    <input className={inputClass} type="number" min={0.01} max={5000} step={0.01} value={item.amount ?? ''} onChange={event => updateItem(dayIndex, mealIndex, itemIndex, { amount: num(event.target.value) })} />
                  </ProgramField>
                  <ProgramField label={label(fa, 'واحد', 'Unit')} issue={itemIssue('unit')}>
                    <select className={inputClass} value={item.unit ?? ''} onChange={event => updateItem(dayIndex, mealIndex, itemIndex, { unit: (event.target.value || null) as FoodUnit | null })}>
                      <option value="">—</option>
                      {FOOD_UNITS.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                    </select>
                  </ProgramField>
                  <ProgramField label={label(fa, 'یادداشت (اختیاری)', 'Note (optional)')} issue={itemIssue('note')} className="sm:col-span-2">
                    <input className={inputClass} value={item.note ?? ''} maxLength={200} onChange={event => updateItem(dayIndex, mealIndex, itemIndex, { note: event.target.value || null })} />
                  </ProgramField>
                </div>
                {picker?.day === dayIndex && picker.meal === mealIndex && picker.item === itemIndex && <CatalogPicker<FoodCatalogItem>
                  fa={fa}
                  label={label(fa, 'انتخاب مادهٔ غذایی از کاتالوگ', 'Pick a food from the catalogue')}
                  placeholder={label(fa, 'نام مادهٔ غذایی…', 'Food name…')}
                  title={food => (fa ? food.name_fa : food.name_en || food.name_fa) + ` · ${food.serving_label} · ${food.kcal} kcal`}
                  load={(q, page) => programService.foods(token, { q: q || undefined, page, size: 10 })}
                  onSelect={pick}
                />}
              </div>
            })}
            {picker?.day === dayIndex && picker.meal === mealIndex && picker.item === null && <CatalogPicker<FoodCatalogItem>
              fa={fa}
              label={label(fa, 'انتخاب مادهٔ غذایی از کاتالوگ', 'Pick a food from the catalogue')}
              placeholder={label(fa, 'نام مادهٔ غذایی…', 'Food name…')}
              title={food => (fa ? food.name_fa : food.name_en || food.name_fa) + ` · ${food.serving_label} · ${food.kcal} kcal`}
              load={(q, page) => programService.foods(token, { q: q || undefined, page, size: 10 })}
              onSelect={pick}
            />}
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={meal.items.length >= LIMIT_ITEMS} className="min-h-10 rounded-xl bg-brand px-4 text-xs font-bold text-on-brand disabled:opacity-60" onClick={() => setPicker({ day: dayIndex, meal: mealIndex, item: null })}>
                {label(fa, 'افزودن مادهٔ غذایی از کاتالوگ', 'Add food from catalogue')}
              </button>
              <button type="button" disabled={meal.items.length >= LIMIT_ITEMS} className="min-h-10 rounded-xl border border-border-default px-4 text-xs font-bold text-fg disabled:opacity-60" onClick={() => updateMeal(dayIndex, mealIndex, { items: [...meal.items, emptyMealItem(meal.items.length + 1)] })}>
                {label(fa, 'افزودن مادهٔ غذایی اختصاصی', 'Add custom food')}
              </button>
            </div>
          </div>
        })}
        <button type="button" disabled={day.meals.length >= LIMIT_MEALS} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-60"
          onClick={() => updateDay(dayIndex, { meals: [...day.meals, emptyMeal(day.meals.length + 1, fa)] })}>
          {label(fa, 'افزودن وعده', 'Add meal')}
        </button>
        <p className="text-[11px] text-fg-muted">{label(fa, 'مقدارها بر اساس کاتالوگ در زمان انتشار محاسبه و ذخیره می‌شوند؛ اقلام اختصاصی بدون مقدار تغذیه‌ای‌اند.', 'Amounts are computed from the catalogue and frozen at publish time; custom items have no macro values.')}</p>
      </section>
    })}
    <button type="button" disabled={days.length >= MAX_DAYS} className="min-h-10 rounded-xl border border-border-default bg-surface px-4 text-xs font-bold text-fg disabled:opacity-60"
      onClick={() => setDays([...days, emptyNutritionDay(nextDayNumber(days), fa)])}>
      {label(fa, 'افزودن روز تغذیه', 'Add nutrition day')}
    </button>
  </div>
}
