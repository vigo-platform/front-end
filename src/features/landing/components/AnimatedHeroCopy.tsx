import { Fragment, useId, type CSSProperties } from 'react'
import { tokenizeLine, type AccentShape } from '../data/heroMotion'

const cutoutPaths: Record<AccentShape, string> = {
  notch: 'M.045 0 H.955 L1 .18 V.76 L.92 1 H.045 L0 .82 V.2 Z',
  shear: 'M.11 0 H1 L.89 1 H0 Z',
  ticket: 'M.06 0 H.91 L1 .28 V.72 L.91 1 H.06 L0 .82 V.18 Z',
}

function CutoutPhrase({ text, shape }: { text: string; shape: AccentShape }) {
  const uid = useId()
  const id = 'vigo-cutout-' + uid.replace(/[^\w-]/g, '')
  const clip = id + '-edge'
  const mask = id + '-letters'

  return (
    <span className={`hero-cutout hero-cutout--${shape}`}>
      {/* The invisible HTML copy preserves natural font metrics and the space it occupies. */}
      <span className="hero-cutout__measure">{text}</span>
      <svg className="hero-cutout__plate" width="100%" height="100%" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={clip} clipPathUnits="objectBoundingBox"><path d={cutoutPaths[shape]} /></clipPath>
          <mask id={mask} x="0" y="0" width="100%" height="100%" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" style={{ maskType: 'luminance' }}>
            <rect width="100%" height="100%" fill="white" />
            <text className="hero-cutout__letters" x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="black" xmlSpace="preserve">{text}</text>
          </mask>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <g className="hero-cutout__wipe">
            <rect width="100%" height="100%" fill="currentColor" mask={`url(#${mask})`} />
            <rect className="hero-cutout__cover" width="100%" height="100%" fill="currentColor" />
          </g>
        </g>
      </svg>
      <svg className="hero-cutout__trace" viewBox="0 0 160 20" fill="none" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path className="hero-trace-path" d="M105 0V5L93 15H35" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
        <path className="hero-trace-end" d="M32 15L35 12L38 15L35 18Z" fill="currentColor" />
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
export function MotionWords({ text, accent, shape = 'notch', delay = 0, step = 42, className = '' }: MotionWordsProps) {
  let wordIndex = 0
  return (
    <span className={`motion-words ${className}`} aria-hidden="true">
      {tokenizeLine(text, accent).map((token, index) => {
        if (token.kind === 'space') return <Fragment key={index}>{token.text}</Fragment>
        const style = { '--word-delay': `${delay + wordIndex++ * step}ms` } as CSSProperties
        return (
          <span key={index} className={`motion-word ${token.kind === 'accent' ? 'motion-word--accent' : ''}`} style={style}>
            {token.kind === 'accent' ? <CutoutPhrase text={token.text} shape={shape} /> : token.text}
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
}

export function AnimatedHeroCopy({ title, emphasis, accent, shape, description, active }: AnimatedHeroCopyProps) {
  const Heading = active ? 'h1' : 'div'
  // Start the next line quickly, but let long translations keep the same rhythm.
  const emphasisDelay = 110 + Math.min(5, tokenizeLine(title).filter(token => token.kind !== 'space').length) * 38
  return (
    <>
      <Heading className="hero-heading" aria-label={`${title} ${emphasis}`}>
        <MotionWords text={title} className="hero-line" delay={60} step={43} />
        <MotionWords text={emphasis} className="hero-line hero-line--emphasis" accent={accent} shape={shape} delay={emphasisDelay} step={48} />
      </Heading>
      <p className="hero-description">
        <span className="sr-only">{description}</span>
        <MotionWords text={description} className="hero-body-words" delay={emphasisDelay + 165} step={13} />
      </p>
    </>
  )
}
