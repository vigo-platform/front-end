import { Link } from 'react-router-dom'

interface LogoProps {
  to?: string
  /** Set when the logo sits on a dark surface. */
  onDark?: boolean
  compact?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: { mark: 'h-7 w-7', word: 'text-[17px]', gap: 'gap-2' },
  md: { mark: 'h-9 w-9', word: 'text-[21px]', gap: 'gap-2.5' },
  lg: { mark: 'h-11 w-11', word: 'text-[26px]', gap: 'gap-3' },
}

/**
 * Vigo identity: a cut-corner tile holding a forward "V" bolt,
 * set next to a tight, lowercase wordmark with a blaze slash.
 */
function Logo({ to = '/', onDark = false, compact = false, size = 'md', className = '' }: LogoProps) {
  const s = sizes[size]

  return (
    <Link to={to} aria-label="Vigo" className={`inline-flex items-center ${s.gap} ${className}`}>
      <span
        className={`relative grid ${s.mark} shrink-0 place-items-center overflow-hidden ${onDark ? 'bg-accent' : 'bg-ink'}`}
        style={{ borderRadius: 9, borderEndEndRadius: 2 }}
      >
        <svg viewBox="0 0 32 32" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <path
            d="M6.5 7.5h5.2l4.6 12.1 4.6-12.1h5.2L18.6 25h-4.6L6.5 7.5Z"
            fill={onDark ? '#0c110e' : '#c9f24d'}
          />
          <path d="M23.5 7.5h3.5l-5.6 13.5h-3.4L23.5 7.5Z" fill="#ff5a2c" />
        </svg>
      </span>
      {!compact && (
        <span
          className={`flex items-baseline ${s.word} font-extrabold tracking-[-0.055em] ${onDark ? 'text-paper' : 'text-ink'}`}
        >
          vigo
          <span
            className="ms-0.5 inline-block h-[0.55em] w-[0.16em] -skew-x-12 translate-y-[-0.06em] bg-blaze"
            aria-hidden="true"
          />
        </span>
      )}
    </Link>
  )
}

export default Logo
