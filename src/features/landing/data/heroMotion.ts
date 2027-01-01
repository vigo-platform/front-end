export type AccentShape = 'oval' | 'slant' | 'loop'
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

export function heroCopyTiming(title: string, emphasis: string, accent: string, description: string) {
  const count = (text: string, phrase?: string) => tokenizeLine(text, phrase).filter(token => token.kind !== 'space').length
  const titleDelay = 60
  const titleStep = 43
  const titleDuration = 700
  const emphasisDelay = 110 + Math.min(5, count(title)) * 38
  const emphasisStep = 48
  const bodyDelay = emphasisDelay + 165
  const bodyStep = 13
  const bodyDuration = 340
  const end = (words: number, delay: number, step: number, duration: number) => words ? delay + (words - 1) * step + duration : 0
  const copyEnd = Math.max(
    380,
    end(count(title), titleDelay, titleStep, titleDuration),
    end(count(emphasis, accent), emphasisDelay, emphasisStep, titleDuration),
    end(count(description), bodyDelay, bodyStep, bodyDuration),
  )
  return { titleDelay, titleStep, titleDuration, emphasisDelay, emphasisStep, bodyDelay, bodyStep, bodyDuration, copyEnd, actionDelay: copyEnd - 35 }
}
