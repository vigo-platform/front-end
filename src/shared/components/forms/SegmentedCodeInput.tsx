import { useEffect, useId, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'

import { OTP_LENGTH, codeEdit, pasteCode, shouldCompleteCode } from '../../utils/verification-code'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  length?: number
  alphanumeric?: boolean
  disabled?: boolean
  invalid?: boolean
  autoFocus?: boolean
  hint?: string
  id?: string
  name?: string
}

/**
 * A single native text input with visual cells. Native selection, keyboard
 * editing, mobile deletion, SMS/email autofill and paste all use one value.
 */
export default function SegmentedCodeInput({
  label, value, onChange, onComplete, length = OTP_LENGTH, alphanumeric = false,
  disabled = false, invalid = false, autoFocus = true, hint, id, name,
}: Props) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const cells = useRef<HTMLDivElement>(null)
  const [caret, setCaret] = useState(value.length)

  const nativeInput = useRef<HTMLInputElement>(null)
  const wasDisabled = useRef(disabled)

  useEffect(() => {
    if (wasDisabled.current && !disabled && autoFocus) {
      // Restore focus after an unsuccessful verification or successful resend.
      nativeInput.current?.focus({ preventScroll: true })
      const position = value.length
      nativeInput.current?.setSelectionRange(position, position)
    }
    wasDisabled.current = disabled
  }, [autoFocus, disabled, value.length])

  function commit(input: HTMLInputElement, next: string, position: number) {
    // Keep the native caret correct even when React restores a controlled value.
    input.value = next
    input.setSelectionRange(position, position)
    setCaret(position)
    if (next === value) return
    onChange(next)
    if (!disabled && shouldCompleteCode(value, next, length)) onComplete?.(next)
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const edit = codeEdit(input.value, input.selectionStart ?? input.value.length,
      (event.nativeEvent as InputEvent).inputType, length, alphanumeric)
    commit(input, edit.value, edit.caret)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget
    if (event.key === 'Delete' && input.selectionStart === input.selectionEnd && input.selectionStart === value.length && value.length) {
      // At the last cell, both Backspace and Delete can remove the last digit.
      event.preventDefault()
      commit(input, value.slice(0, -1), value.length - 1)
    }
  }

  return (
    <div className="code-field">
      <label htmlFor={inputId} className="code-field__label">{label}</label>
      <div className="code-field__control" dir="ltr" data-invalid={invalid || undefined} data-disabled={disabled || undefined}>
        <input
          ref={nativeInput}
          id={inputId}
          name={name ?? (alphanumeric ? 'invitationCode' : 'otp')}
          className="code-field__native"
          type="text"
          dir="ltr"
          inputMode={alphanumeric ? 'text' : 'numeric'}
          autoComplete={alphanumeric ? 'off' : 'one-time-code'}
          autoCapitalize={alphanumeric ? 'characters' : 'off'}
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${inputId}-hint` : undefined}
          autoFocus={autoFocus}
          pattern={alphanumeric ? `[A-Z0-9]{${length}}` : `[0-9]{${length}}`}
          required
          disabled={disabled}
          value={value}
          onSelect={event => setCaret(event.currentTarget.selectionStart ?? value.length)}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={event => {
            event.preventDefault()
            const input = event.currentTarget
            const start = input.selectionStart ?? value.length
            const edit = pasteCode(value, event.clipboardData.getData('text'), start, input.selectionEnd ?? start, length, alphanumeric)
            commit(input, edit.value, edit.caret)
          }}
          onClick={event => {
            const input = event.currentTarget
            // Map taps to the actual visual cell rather than hidden text width.
            const slots = Array.from(cells.current?.children ?? [])
            const index = slots.findIndex(slot => event.clientX <= slot.getBoundingClientRect().right)
            const position = Math.min(index < 0 ? length - 1 : index, value.length)
            input.setSelectionRange(position, Math.min(position + 1, value.length))
            setCaret(position)
          }}
        />
        <div ref={cells} aria-hidden="true" className="code-field__cells" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
          {Array.from({ length }, (_, index) => (
            <span key={index} className="code-field__cell"
              data-filled={Boolean(value[index]) || undefined}
              data-active={index === Math.min(caret, value.length, length - 1) || undefined}>
              {value[index] || <span className="code-field__dash" />}
            </span>
          ))}
        </div>
      </div>
      {hint && <p className="code-field__hint" id={`${inputId}-hint`}>{hint}</p>}
    </div>
  )
}
