import { toAsciiDigits } from '../../shared/utils/verification-code'
import { supplementUnits } from './model'
import type { CatalogItem, CatalogKind, ProgramIssue } from './types'

export const catalogKinds: CatalogKind[] = ['exercises', 'foods', 'supplements']
export const catalogCategories: Record<CatalogKind, string[]> = {
  exercises: ['STRENGTH', 'CARDIO', 'MOBILITY', 'CORE', 'FLEXIBILITY', 'PLYOMETRIC'],
  foods: ['PROTEIN', 'CARBOHYDRATE', 'FAT', 'VEGETABLE', 'FRUIT', 'DAIRY', 'LEGUME', 'GRAIN', 'BEVERAGE', 'OTHER'],
  supplements: ['PROTEIN', 'CREATINE', 'VITAMIN', 'MINERAL', 'OMEGA', 'AMINO_ACID', 'PRE_WORKOUT', 'OTHER'],
}
export const catalogEquipment = ['NONE', 'BASIC', 'ADVANCED', 'GYM']
type CatalogField = Exclude<keyof CatalogItem, 'id' | 'owner' | 'scope'>
export type CatalogValues = Partial<Record<CatalogField, string>>
export type CatalogWrite = Partial<Record<CatalogField, string | number | null>>
type Field = { key: CatalogField; label: string; required: boolean } & (
  { type: 'text' | 'textarea'; max: number } |
  { type: 'choice'; options: string[]; initial?: string } |
  { type: 'number'; min: number; max: number; scale: number }
)
const text = (key: CatalogField, label: string, max: number, required = false, multiline = false): Field =>
  ({ key, label, max, required, type: multiline ? 'textarea' : 'text' })
const choice = (key: CatalogField, label: string, options: string[], initial?: string): Field =>
  ({ key, label, options, initial, required: true, type: 'choice' })
const decimal = (key: CatalogField, label: string, min: number, max: number, scale: number, required = true): Field =>
  ({ key, label, min, max, scale, required, type: 'number' })
const macro = (key: CatalogField, label: string, required = true) => decimal(key, label, 0, 99999.9, 1, required)
const category = (kind: CatalogKind) => choice('category', 'category', catalogCategories[kind])
const bilingualName = [text('name_fa', 'nameFa', 120, true), text('name_en', 'nameEn', 120)]

export const catalogFields: Record<CatalogKind, Field[]> = {
  exercises: [text('name', 'exerciseName', 120, true), text('name_fa', 'nameFa', 120), category('exercises'),
    choice('equipment_level', 'equipment', catalogEquipment, 'NONE'), text('muscle_group', 'muscleGroup', 60), text('description', 'itemDescription', 600, false, true)],
  foods: [...bilingualName, category('foods'), text('serving_label', 'servingLabel', 40, true),
    decimal('serving_grams', 'servingGrams', 0.01, 999999.99, 2), decimal('kcal', 'kcal', 0, 999999.9, 1),
    macro('protein_g', 'protein'), macro('carb_g', 'carbs'), macro('fat_g', 'fat'), macro('fiber_g', 'fiber', false)],
  supplements: [...bilingualName, category('supplements'), choice('default_unit', 'defaultUnit', supplementUnits),
    text('default_note', 'defaultNote', 200, false, true)],
}

export const primaryCatalogField = (kind: CatalogKind) => kind === 'exercises' ? 'name' : 'name_fa'
export const catalogCategoryLabel = (code: string) => code === 'PRE_WORKOUT' ? 'PRE_WORKOUT_CATEGORY' : code
export const canManageCatalogItem = (item: CatalogItem) => item.owner === 'OWN' && (item.scope === undefined || item.scope === 'COACH')

export function initialCatalogValues(kind: CatalogKind, item?: CatalogItem): CatalogValues {
  return Object.fromEntries(catalogFields[kind].map(field => [
    field.key, item ? String(item[field.key] ?? '') : field.type === 'choice' ? field.initial ?? '' : '',
  ]))
}

/** Local keyboards may produce a decimal point, Arabic decimal mark, slash or comma.
 * Don't treat an ambiguous comma-separated thousands value as a decimal. */
export function normalizeCatalogDecimal(raw: string) {
  const ascii = toAsciiDigits(raw).trim()
  if (/[،,]\d{3,}$/.test(ascii)) return ascii
  return ascii.replace(/[٫/،,]/g, '.')
}

export function parseCatalogValues(kind: CatalogKind, values: CatalogValues, original?: CatalogItem): { body: CatalogWrite; issues: ProgramIssue[] } {
  const body: CatalogWrite = {}
  const issues: ProgramIssue[] = []
  for (const field of catalogFields[kind]) {
    const raw = (values[field.key] ?? '').trim()
    let value: string | number | null = raw || null
    let code: string | undefined
    if (!raw) {
      if (field.required) code = 'REQUIRED'
    } else if (field.type === 'choice') {
      if (!field.options.includes(raw)) code = 'UNKNOWN_VALUE'
    } else if (field.type === 'number') {
      const normalized = normalizeCatalogDecimal(raw)
      if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) code = 'INVALID_FORMAT'
      else {
        value = Number(normalized)
        const fraction = normalized.split('.')[1]?.replace(/0+$/, '') ?? ''
        if (!Number.isFinite(value) || value < field.min || value > field.max) code = 'OUT_OF_RANGE'
        else if (fraction.length > field.scale) code = 'INVALID_FORMAT'
      }
    } else if (raw.length > field.max) code = 'TOO_LONG'
    else if (raw.includes('\0') || /[\uD800-\uDFFF]/u.test(raw)) code = 'INVALID_FORMAT'
    if (code) issues.push({ path: field.key, code })
    else if (!original || value !== (original[field.key] ?? null)) body[field.key] = value
  }
  return { body, issues }
}

/** Server write responses must identify a complete, editable row of the requested kind. */
export function validCatalogWriteResult(kind: CatalogKind, item: CatalogItem) {
  if (item.scope !== 'COACH' || !canManageCatalogItem(item)) return false
  return catalogFields[kind].every(field => {
    const value = item[field.key]
    return value == null ? !field.required : field.type === 'number' ? typeof value === 'number' : typeof value === 'string'
  }) && parseCatalogValues(kind, initialCatalogValues(kind, item)).issues.length === 0
}
