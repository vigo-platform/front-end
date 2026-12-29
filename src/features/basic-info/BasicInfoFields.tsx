import { useTranslation } from 'react-i18next'
import { basicFields, normalizeBasicNumber, type BasicInfoInput } from './model'
import './basic-info.css'

export default function BasicInfoFields({ value, onChange, disabled, attempted, compact = false }: {
  value: BasicInfoInput; onChange: (value: BasicInfoInput) => void; disabled?: boolean; attempted?: boolean; compact?: boolean
}) {
  const { t,i18n } = useTranslation()
  const number = (n: number) => n.toLocaleString(i18n.language.startsWith('fa') ? 'fa-IR' : 'en-US')
  return <div className="bi-fields" data-compact={compact || undefined}>
    {basicFields.map(({key,min,max,integer,unit}) => {
      const raw=normalizeBasicNumber(value[key]).trim()
      const valid=/^\d+(?:\.\d+)?$/.test(raw) && Number(raw)>=min && Number(raw)<=max && (!integer || Number.isInteger(Number(raw)))
      return <label key={key} className="bi-field">
        <span>{t('basicInfo.'+key)}</span>
        <span className="bi-input-wrap"><input type="text" inputMode={integer?'numeric':'decimal'} value={value[key]} disabled={disabled}
          required maxLength={14} aria-invalid={attempted && !valid || undefined} placeholder="—" dir="ltr"
          onChange={event=>onChange({...value,[key]:normalizeBasicNumber(event.target.value)})}/><small>{t('basicInfo.'+unit)}</small></span>
        <small>{t('basicInfo.range',{min:number(min),max:number(max)})}</small>
      </label>
    })}
  </div>
}
