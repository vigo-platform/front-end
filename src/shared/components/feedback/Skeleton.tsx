import type { HTMLAttributes } from 'react'
import './feedback.css'

type SkeletonProps = HTMLAttributes<HTMLDivElement>

function Skeleton({ className = '', ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`vigo-skeleton rounded-lg ${className}`.trim()}
      {...props}
    />
  )
}

export default Skeleton
