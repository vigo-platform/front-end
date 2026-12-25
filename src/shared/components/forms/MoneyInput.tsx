import { isPersianLanguage } from '../../utils/language'
import { useLayoutEffect, useRef, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { editMoneyInput, formatMoneyInput, parseMoneyInput } from '../../utils/money'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max'> & {
  value: string
  onValueChange: (raw: string) => void
  min?: number
  max?: number
}

/** An editable, grouped integer amount. State and form values always use ungrouped ASCII digits. */
export default function MoneyInput({ value, onValueChange, min = 0, max = Number.MAX_SAFE_INTEGER, name, required, disabled, ...props }: Props) {
  const { i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const ref = useRef<HTMLInputElement>(null)
  const caret = useRef<number | null>(null)
  useLayoutEffect(() => {
    const input = ref.current
    if (!input) return
    const invalid = !!value && parseMoneyInput(value, min, max) === null
    input.setCustomValidity(invalid ? (fa ? 'مبلغ معتبر در محدوده مجاز وارد کنید.' : 'Enter a valid amount within the allowed range.') : '')
    if (caret.current !== null && document.activeElement === input) input.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value, min, max, fa])
  return <>
    <input {...props} ref={ref} type="text" inputMode="numeric" dir="ltr" autoComplete="off" required={required} disabled={disabled}
      value={formatMoneyInput(value)} onChange={event => {
        const input = event.currentTarget
        const next = editMoneyInput(value, input.value, input.selectionStart ?? input.value.length, (event.nativeEvent as InputEvent).inputType ?? '')
        caret.current = next.caret
        input.value = next.formatted
        input.setSelectionRange(next.caret, next.caret)
        onValueChange(next.raw)
      }}/>
    {name && <input type="hidden" name={name} value={value} disabled={disabled}/>}
  </>
}
