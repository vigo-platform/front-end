import type { ReactNode } from 'react'

interface CoachPublicLayoutProps {
  children: ReactNode
  title: string
  wide?: boolean
}

export default function CoachPublicLayout({ children, title, wide = false }: CoachPublicLayoutProps) {
  return (
    <div className={wide ? 'w-full' : 'px-4 pt-6 pb-5 sm:px-7 sm:pt-8'}>
      <div className={wide ? 'w-full' : 'mx-auto w-full max-w-[1224px]'}>
        <p className="sr-only">{title}</p>
        {children}
      </div>
    </div>
  )
}
