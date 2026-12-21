/** One visual vocabulary: angled lanes, connected nodes and clipped corners. */
export function VigoTrack({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 460 400" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <g stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
        <path className="vigo-track-primary" d="M460 40H347L277 110V191L369 283H460M460 58H356L295 119V183L378 266H460M460 76H364L313 127V176L386 248H460" />
        <path className="vigo-track-secondary" d="M460 116H384L349 151V164L406 221H460M460 297H359L257 195V104L335 26H460M460 344H332L209 221V83L293 0" opacity=".48" />
        <path d="M257 195H223L171 247H68M349 151L321 123M295 183L255 223" opacity=".5" strokeDasharray="3 5" />
        <path d="M129 247H68M332 344L301 375H231" strokeLinecap="round" opacity=".85" />
      </g>
      <g fill="currentColor">
        <path d="M277 106L281 110L277 114L273 110ZM349 147L353 151L349 155L345 151ZM68 243L72 247L68 251L64 247Z" />
        <path d="M414 305H436L430 311H408Z" opacity=".75" />
        <path d="M390 305H404L398 311H384Z" opacity=".32" />
      </g>
    </svg>
  )
}

/** Two measured contours on the image edge, not a dense illustration. */
export function HeroContours({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 360 480" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMaxYMid slice">
      <path className="vigo-track-primary" d="M360 65H282L235 112V224L310 299H360" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d="M360 90H293L256 127V212L323 279H360" stroke="currentColor" strokeWidth="1" opacity=".55" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx="235" cy="112" r="3" fill="currentColor" />
    </svg>
  )
}
