export type AccentShape = 'notch' | 'shear' | 'ticket'
export type MotionToken = { kind: 'word' | 'space' | 'accent'; text: string }

/** Keep spaces, punctuation and Persian half-spaces intact. Only the chosen phrase is indivisible. */
export function tokenizeLine(text: string, accent?: string): MotionToken[] {
  const tokenize = (value: string): MotionToken[] =>
    value.split(/(\s+)/u).filter(Boolean).map(part => ({
      kind: /^\s+$/u.test(part) ? 'space' : 'word',
      text: part,
    }))
  if (!accent) return tokenize(text)

  // Choose only an exact, space-delimited phrase, not part of an unrelated word.
  const index = text.lastIndexOf(accent)
  const end = index + accent.length
  if (index < 0 || (index > 0 && !/\s/u.test(text[index - 1])) || (end < text.length && !/\s/u.test(text[end]))) {
    return tokenize(text)
  }

  return [
    ...tokenize(text.slice(0, index)),
    { kind: 'accent', text: accent },
    ...tokenize(text.slice(end)),
  ]
}
