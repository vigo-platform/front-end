import type { SVGProps } from 'react'

export type IconName =
  | 'grid'
  | 'athlete'
  | 'coach'
  | 'workout'
  | 'library'
  | 'builder'
  | 'search'
  | 'arrow-right'
  | 'arrow-left'
  | 'arrow-up-right'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-left'
  | 'check'
  | 'close'
  | 'menu'
  | 'globe'
  | 'logout'
  | 'user'
  | 'mail'
  | 'phone'
  | 'lock'
  | 'eye'
  | 'eye-off'
  | 'spark'
  | 'clock'
  | 'calendar'
  | 'plus'
  | 'minus'
  | 'trash'
  | 'filter'
  | 'alert'
  | 'info'
  | 'shield'
  | 'flame'
  | 'activity'
  | 'trend'
  | 'layers'
  | 'target'
  | 'dumbbell'
  | 'play'
  | 'star'
  | 'external'
  | 'refresh'
  | 'file'
  | 'settings'
  | 'bell'
  | 'draft'

const paths: Record<IconName, React.ReactNode> = {
  grid: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </>
  ),
  athlete: (
    <>
      <circle cx="12" cy="6.5" r="3.2" />
      <path d="M4.5 20.5c.6-3.9 3.4-6.2 7.5-6.2s6.9 2.3 7.5 6.2" />
    </>
  ),
  coach: (
    <>
      <path d="M4 19.5h16" />
      <path d="M6.5 16V8.5m5.5 7.5V4.5m5.5 11.5V11" />
    </>
  ),
  workout: (
    <>
      <path d="M6.5 7.5v9M17.5 7.5v9" />
      <path d="M3.5 10v4M20.5 10v4" />
      <path d="M6.5 12h11" />
    </>
  ),
  library: (
    <>
      <path d="M4 19.5V6a1.5 1.5 0 0 1 1.5-1.5H9v15H5.5A1.5 1.5 0 0 1 4 19.5Z" />
      <path d="M9 4.5h5.5V19.5H9" />
      <path d="m14.5 5 3.4-.9 3.6 14.2-3.4.9" />
    </>
  ),
  builder: (
    <>
      <path d="M4 6h9M4 12h13M4 18h6" />
      <path d="M18 4v6M15 7h6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  'arrow-right': <path d="M4 12h15m-5.5-5.5L19 12l-5.5 5.5" />,
  'arrow-left': <path d="M20 12H5m5.5-5.5L5 12l5.5 5.5" />,
  'arrow-up-right': <path d="M6 18 18 6M8.5 6H18v9.5" />,
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  'chevron-right': <path d="m9.5 6 6 6-6 6" />,
  'chevron-left': <path d="m14.5 6-6 6 6 6" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c4.5 4.7 4.5 12.3 0 17M12 3.5c-4.5 4.7-4.5 12.3 0 17" />
    </>
  ),
  logout: (
    <>
      <path d="M14.5 8V5.5A1.5 1.5 0 0 0 13 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H13a1.5 1.5 0 0 0 1.5-1.5V16" />
      <path d="M10 12h10m-3.5-3.5L20 12l-3.5 3.5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20.5c.7-4 3.6-6.2 7.5-6.2s6.8 2.2 7.5 6.2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m3.8 7 7.4 5.6a1.4 1.4 0 0 0 1.6 0L20.2 7" />
    </>
  ),
  phone: <path d="M7.2 3.8 9.6 4.5l1 4-2 1.4a11 11 0 0 0 5.5 5.5l1.4-2 4 1 .7 2.4a2 2 0 0 1-2.2 2.4C10.4 18.6 5.4 13.6 4.8 6A2 2 0 0 1 7.2 3.8Z" />,
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M4 4 20 20" />
      <path d="M9.6 6.3A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.6 3.3M6.4 7.9A16.5 16.5 0 0 0 2.5 12S6 18 12 18c1.1 0 2.1-.2 3-.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  spark: <path d="M12 2.5 14.2 9l6.3 3-6.3 3L12 21.5 9.8 15 3.5 12l6.3-3L12 2.5Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: (
    <>
      <path d="M4.5 7h15M9 7V5.2A1.2 1.2 0 0 1 10.2 4h3.6A1.2 1.2 0 0 1 15 5.2V7" />
      <path d="M6.5 7 7.6 19a1.5 1.5 0 0 0 1.5 1.4h5.8A1.5 1.5 0 0 0 16.4 19L17.5 7" />
    </>
  ),
  filter: <path d="M3.5 5.5h17l-6.6 7.6V19l-3.8 2v-7.9L3.5 5.5Z" />,
  alert: (
    <>
      <path d="M12 4.5 21 20H3L12 4.5Z" />
      <path d="M12 10v4M12 17h.01" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 20 6v6c0 4.4-3.2 7.6-8 9-4.8-1.4-8-4.6-8-9V6l8-2.5Z" />
      <path d="m8.8 12 2.2 2.2 4.2-4.4" />
    </>
  ),
  flame: <path d="M12 21c3.6 0 6-2.4 6-5.6 0-4.3-4.4-6.2-4-12.4-2.6 1-4.4 3.6-4.4 6.1 0 1.4.5 2.3 1.2 3.2-1.7-.3-2.8-1.6-3.1-3.2-1.1 1.4-1.7 3-1.7 4.6C6 18.6 8.4 21 12 21Z" />,
  activity: <path d="M3 12h4l2.5-7 4 14 2.5-7h5" />,
  trend: (
    <>
      <path d="M3.5 17 9 11.5l3.5 3L20.5 6.5" />
      <path d="M15.5 6.5h5v5" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.5 8.5 4.6L12 12.7 3.5 8.1 12 3.5Z" />
      <path d="m3.5 12.5 8.5 4.6 8.5-4.6M3.5 16.9l8.5 4.6 8.5-4.6" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  dumbbell: (
    <>
      <path d="M7.5 8.5v7M4.5 10v4M16.5 8.5v7M19.5 10v4M7.5 12h9" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
  star: <path d="m12 3.8 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 10l6-.8L12 3.8Z" />,
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 11 13" />
      <path d="M18 14v5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V7.5A1.5 1.5 0 0 1 5 6h5" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4v4.5h-4.5" />
    </>
  ),
  file: (
    <>
      <path d="M13.5 3.5H6.5A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9l-5.5-5.5Z" />
      <path d="M13.5 3.5V9H19" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.9 7.8l1.9 1.1M17.2 15.1l1.9 1.1M4.9 16.2l1.9-1.1M17.2 8.9l1.9-1.1" />
    </>
  ),
  bell: (
    <>
      <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 6.5-2.5 8.5h17C20.5 15.5 18 15 18 9Z" />
      <path d="M10 20.5h4" />
    </>
  ),
  draft: (
    <>
      <path d="M12 20.5h8.5" />
      <path d="M16.6 3.9a2.2 2.2 0 0 1 3.1 3.1L8.5 18.2 4 19.5l1.3-4.5L16.6 3.9Z" />
    </>
  ),
}

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
}

function Icon({ name, size = 20, strokeWidth = 1.7, ...rest }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {paths[name]}
    </svg>
  )
}

export default Icon
