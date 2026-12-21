import type { ReactNode } from 'react'

export function SectionTrace({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 172 22" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <path className="section-trace-line" d="M2 20H100L118 2H166" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" pathLength="1" vectorEffect="non-scaling-stroke" />
      <path d="m166 2 3 3-3 3-3-3Z" fill="currentColor" />
      <path d="M2 15H36L43 8H78" stroke="currentColor" strokeWidth=".75" strokeLinecap="round" opacity=".45" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

const featureArtwork: Record<string, ReactNode> = {
  athletes: (
    <>
      <path className="feature-art__panel" d="M53 36H104L124 56V89H33V56Z"/>
      <path d="M53 36L24 15M104 36L134 15M79 89V104M24 15H134" strokeDasharray="3 4" opacity=".5"/>
      <circle cx="79" cy="50" r="13" className="feature-art__panel"/>
      <path d="M58 78C60 66 98 66 100 78" />
      <circle cx="24" cy="15" r="9" className="feature-art__panel"/><circle cx="134" cy="15" r="9" className="feature-art__panel"/>
      <path d="M20 15h8M24 11v8M130 15h8M134 11v8"/>
      <circle cx="79" cy="104" r="3" className="feature-art__dot"/>
    </>
  ),
  plans: (
    <>
      <path d="M38 5H104L127 28V87H38Z" opacity=".45"/>
      <path className="feature-art__panel" d="M23 18H91L115 42V101H23Z"/>
      <path d="M91 18V42H115M35 37H64M35 47H78M35 61H94M35 75H83M35 89H70"/>
      <path d="M124 62H141V91H124M130 77H140M135 72V82"/>
      <path d="M115 62H124V91H115" strokeDasharray="3 4"/>
    </>
  ),
  assessment: (
    <>
      <path className="feature-art__panel" d="M26 10H125V95H26Z"/>
      <path d="M53 4H98V16H53Z" className="feature-art__panel"/>
      <path d="M38 72H113M38 58H113M38 44H113M53 30V81M77 30V81M101 30V81" opacity=".3"/>
      <path d="M38 65H51L61 51L73 68L92 37L103 51H113" strokeWidth="2"/>
      <circle cx="61" cy="51" r="3" className="feature-art__dot"/><circle cx="92" cy="37" r="3" className="feature-art__dot"/>
      <path d="M38 85H60M97 85H113"/>
    </>
  ),
  delivery: (
    <>
      <path className="feature-art__panel" d="M18 10H73L91 28V79H18Z"/>
      <path d="M73 10V28H91M32 29H56M32 40H72M32 51H72"/>
      <path d="M69 56H112L130 74V95H69Z" className="feature-art__panel"/>
      <path d="M112 56V74H130M84 81H113"/>
      <path d="M96 16H142V51M134 43L142 51L150 43" strokeWidth="1.8"/>
      <path d="M35 79V93H61" strokeDasharray="3 4"/>
      <circle cx="96" cy="16" r="3" className="feature-art__dot"/>
    </>
  ),
  subscriptions: (
    <>
      <path className="feature-art__panel" d="M21 21H132V94H21Z"/>
      <path d="M21 38H132M44 11V31M109 11V31M36 51H51M64 51H79M92 51H107M36 64H51M64 64H79M92 64H107" />
      <path d="M36 76H110L121 87H36Z" className="feature-art__accent"/>
      <circle cx="36" cy="81.5" r="3" className="feature-art__dot"/>
      <path d="M121 81H142V58M136 64L142 58L148 64" strokeWidth="1.8"/>
    </>
  ),
  profile: (
    <>
      <path className="feature-art__panel" d="M14 15H124L140 31V91H14Z"/>
      <path d="M124 15V31H140M74 34H116M74 45H105M74 59H120M74 71H98M74 82H110"/>
      <circle cx="44" cy="43" r="13" className="feature-art__accent"/>
      <path d="M25 79V75C25 62 63 62 63 75V79Z" className="feature-art__accent"/>
      <path d="M14 101H60L70 91M140 47H149" strokeDasharray="3 4"/>
      <circle cx="149" cy="47" r="3" className="feature-art__dot"/>
    </>
  ),
}

export function FeatureArtwork({ feature }: { feature: string }) {
  return (
    <svg className="feature-art" viewBox="0 0 156 112" fill="none" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round">
        {featureArtwork[feature]}
      </g>
    </svg>
  )
}

export function PhotoTrace({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 320" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 60V16H83M10 16L26 0M320 260H294L252 302H194" />
        <path d="M10 16H113L138 41H216M294 260L278 244V197" opacity=".55" />
        <path d="M320 280H303L263 320M0 72H26L40 86V128" opacity=".4" strokeDasharray="3 5" />
      </g>
      <path d="M216 37L220 41L216 45L212 41ZM278 193L282 197L278 201L274 197Z" fill="currentColor"/>
    </svg>
  )
}
