import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { toAsciiDigits } from '../../utils/verification-code'

type Props = InputHTMLAttributes<HTMLInputElement>

// A native number input discards Persian digits before React can normalize them.
// Keep the editable text (including a trailing decimal) and use the browser's
// number constraints for validation, keyboard stepping and localized errors.
export default function LocalizedInput(props: Props) {
  return props.type === 'number' ? <NumericField {...props}/> : <input {...props}/>
}

function NumericField({ value, min, max, step = 1, onChange, onKeyDown, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const validator = useRef<HTMLInputElement | null>(null)
  const [draft, setDraft] = useState('')
  const decimal = step === 'any' || Number(step) % 1 !== 0
  const numeric = typeof value === 'number'
  const text = numeric && draft && Number(draft) === value ? draft : String(value ?? '')
  useLayoutEffect(() => {
    const field = input.current
    if (!field) return
    const number = validator.current ??= document.createElement('input')
    number.type = 'number'
    number.min = String(min ?? '')
    number.max = String(max ?? '')
    number.step = String(step)
    number.value = text.replace(/\.$/, '')
    field.setCustomValidity(number.validationMessage)
  }, [text, min, max, step])

  return <input {...props} type="text" ref={input} dir="ltr" role="spinbutton"
    aria-valuemin={min == null ? undefined : Number(min)} aria-valuemax={max == null ? undefined : Number(max)}
    aria-valuenow={text ? Number(text) : undefined} inputMode={decimal ? 'decimal' : 'numeric'}
    value={text} onChange={event => {
      const field = event.currentTarget
      const next = toAsciiDigits(field.value).replace(/[٫,]/g, '.')
      if (next && !(decimal ? /^\d+(?:\.\d*)?$/ : /^\d+$/).test(next)) return
      if (field.value !== next) {
        const caret = field.selectionStart
        field.value = next
        field.setSelectionRange(caret, caret)
      }
      setDraft(next)
      onChange?.(event)
    }}
    onKeyDown={event => {
      onKeyDown?.(event)
      const number = validator.current
      if (!number || props.readOnly || step === 'any' || event.defaultPrevented || !['ArrowUp','ArrowDown'].includes(event.key)) return
      event.preventDefault()
      if (event.key === 'ArrowUp') number.stepUp()
      else number.stepDown()
      const field = event.currentTarget
      field.setRangeText(number.value, 0, field.value.length, 'end')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    }}/>
}
