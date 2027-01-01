import { Fragment, useId, type CSSProperties } from 'react'
import { heroCopyTiming, tokenizeLine, type AccentShape } from '../data/heroMotion'

// Each accent has a tapered, open contour and its own finishing strokes.
// The two flicks deliberately sit below the contour instead of crossing it.
const ink: Record<AccentShape, { edge: string; brush: string; underline: string; returnStroke: string }> = {
  oval: {
    edge: 'M185 79C252 75 292 57 292 39C292 14 216 4 136 8C59 11 8 29 8 51C8 70 61 85 168 81L188 79C103 91 3 81 3 51C3 26 55 7 135 3C217 -1 297 10 297 39C297 60 255 77 185 79Z',
    brush: 'M185 79C252 75 295 57 295 39C295 12 216 1 136 5C59 9 5 28 5 51C5 76 61 87 188 79',
    underline: 'M30 98C105 87 187 86 269 91Q274 92 268 94C176 90 108 92 30 98Z',
    returnStroke: 'M106 104Q171 97 231 99Q235 100 230 101Q170 100 106 104Z',
  },
  slant: {
    edge: 'M204 78L272 73Q279 72 282 64L293 18Q295 10 284 10L35 14Q24 14 21 24L9 68Q6 77 21 79L204 78L20 84Q1 84 4 68L17 23Q21 9 34 9L285 5Q302 5 298 19L286 65Q282 77 272 77Z',
    brush: 'M204 78L272 75Q281 74 284 65L296 18Q298 7 285 7L35 12Q23 12 19 23L6 68Q2 81 20 82L204 78',
    underline: 'M26 99Q130 89 270 88L265 92Q125 93 26 99Z',
    returnStroke: 'M92 104L231 98L225 101Z',
  },
  loop: {
    edge: 'M193 82C258 82 291 68 293 46C295 25 239 12 165 9C78 5 13 19 8 42C4 65 67 83 193 82C68 89 0 70 3 41C7 15 73 0 166 4C243 7 300 21 298 46C296 72 258 85 193 82Z',
    brush: 'M193 82C258 83 294 68 296 46C298 23 240 9 165 6C76 2 10 17 5 42C0 67 67 86 193 82',
    underline: 'M34 93C103 99 180 96 264 88Q270 88 265 91C183 100 105 102 34 93Z',
    returnStroke: 'M91 104Q159 106 225 99Q230 99 225 101Q157 109 91 104Z',
  },
}

function InkPhrase({ text, shape }: { text: string; shape: AccentShape }) {
  const id = 'vigo-ink-' + useId().replace(/[^\w-]/g, '')
  const { edge, brush, underline, returnStroke } = ink[shape]
  return (
    <span className={`hero-ink hero-ink--${shape}`}>
      {text}
      <svg className="hero-ink-frame" viewBox="0 0 300 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <mask id={id} x="-5%" y="-10%" width="110%" height="120%">
            <path className="hero-ink-draw" d={brush} fill="none" stroke="white" strokeWidth="14" pathLength="1" />
          </mask>
        </defs>
        <path d={edge} mask={`url(#${id})`} fill="currentColor" />
        <path className="hero-ink-finish" d={underline} fill="currentColor" />
        <path className="hero-ink-return" d={returnStroke} fill="currentColor" />
      </svg>
    </span>
  )
}

interface MotionWordsProps {
  text: string
  accent?: string
  shape?: AccentShape
  delay?: number
  step?: number
  className?: string
}

/** Use visual spans for motion and an unbroken accessible phrase on the parent. */
export function MotionWords({ text, accent, shape = 'oval', delay = 0, step = 42, className = '' }: MotionWordsProps) {
  let wordIndex = 0
  return (
    <span className={`motion-words ${className}`} aria-hidden="true">
      {tokenizeLine(text, accent).map((token, index) => {
        if (token.kind === 'space') return <Fragment key={index}>{token.text}</Fragment>
        const style = { '--word-delay': `${delay + wordIndex++ * step}ms` } as CSSProperties
        return (
          <span key={index} className={`motion-word ${token.kind === 'accent' ? 'motion-word--accent' : ''}`} style={style}>
            {token.kind === 'accent' ? <InkPhrase text={token.text} shape={shape} /> : token.text}
          </span>
        )
      })}
    </span>
  )
}

interface AnimatedHeroCopyProps {
  title: string
  emphasis: string
  accent: string
  shape: AccentShape
  description: string
  active: boolean
  timing: ReturnType<typeof heroCopyTiming>
}

export function AnimatedHeroCopy({ title, emphasis, accent, shape, description, active, timing }: AnimatedHeroCopyProps) {
  const Heading = active ? 'h1' : 'div'
  return (
    <>
      <Heading className="hero-heading" aria-label={`${title} ${emphasis}`} style={{ '--hero-title-entry': `${timing.titleDuration}ms` } as CSSProperties}>
        <MotionWords text={title} className="hero-line" delay={timing.titleDelay} step={timing.titleStep} />
        <MotionWords text={emphasis} className="hero-line hero-line--emphasis" accent={accent} shape={shape} delay={timing.emphasisDelay} step={timing.emphasisStep} />
      </Heading>
      <p className="hero-description" style={{ '--hero-body-entry': `${timing.bodyDuration}ms` } as CSSProperties}>
        <span className="sr-only">{description}</span>
        <MotionWords text={description} className="hero-body-words" delay={timing.bodyDelay} step={timing.bodyStep} />
      </p>
    </>
  )
}
