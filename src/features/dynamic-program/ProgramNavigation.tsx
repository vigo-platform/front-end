import { useId, useState, type ReactNode } from 'react'
import { useStripSelection } from './useStripSelection'
import { useTranslation } from 'react-i18next'
import SelectionRail from '../../shared/components/ui/SelectionRail'
import { isPersianLanguage } from '../../shared/utils/language'
import { programNumber, sortDays } from './model'
import './program-navigation.css'

const icons: Record<string, string> = {
  WORKOUT: 'M6 6v12m12-12v12M3 9v6m18-6v6M6 12h12',
  NUTRITION: 'M3 12h18a9 9 0 0 1-18 0Zm6 9h6M10 12C9 6 6 5 4 5c0 3 1 5 3 7Zm2 0c0-6 4-9 9-9 0 4-2 7-5 9',
  SUPPLEMENT: 'M4.6 19.4a5.5 5.5 0 0 1 0-7.8l7-7a5.5 5.5 0 1 1 7.8 7.8l-7 7a5.5 5.5 0 0 1-7.8 0ZM8 8l8 8',
  PROGRAM: 'M5 3h10l4 4v14H5zM9 11h6m-6 4h6',
}
export type ServiceTab = {
  service: string
  detail?: string
  tone?: 'done' | 'pending' | 'draft' | 'error'
}

export function ServiceTabs({ items, value, select, disabled }: {
  items: ServiceTab[]; value?: string; select: (service: string) => void; disabled?: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  if (!items.length) return null
  return <div className="dp-service-tabs" role="group" aria-label={t('dynamicProgram.selectService')}>
    <SelectionRail mode="underline" value={value ?? ''}/>
    {items.map(({ service, detail, tone }, index) => {
      const title = t('dynamicProgram.' + service, { defaultValue: t('dynamicProgram.PROGRAM') })
      return <button type="button" key={service} aria-label={title} aria-pressed={value === service} data-tone={tone}
        disabled={disabled} aria-describedby={detail ? id + index : undefined} onClick={() => select(service)}
        onKeyDown={event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
          if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
          const step = (event.key === 'ArrowRight') !== rtl ? 1 : -1
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
            : (index + step + items.length) % items.length
          event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
          select(items[next].service)
        }}>
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[service] ?? icons.PROGRAM}/></svg>
        <span><b>{title}</b>{detail && <small id={id + index}>{detail}</small>}</span>
      </button>
    })}
  </div>
}

type Day = { day_number: number; title: string }

export function ReaderDays<T extends Day>({ days, children }: { days: T[]; children: (day: T) => ReactNode }) {
  const { t, i18n } = useTranslation()
  const fa = isPersianLanguage(i18n)
  const [picked, pick] = useState<number>()
  const ordered = sortDays(days)
  const all = picked === 0 && days.length > 1
  const active = all ? 0 : ordered.find(day => day.day_number === picked)?.day_number ?? ordered[0]?.day_number
  const strip = useStripSelection(active, days.length)
  return <>
    {days.length > 1 && <div className="dp-strip-row" role="group" aria-label={t('dynamicProgram.dayNavigation')}>
      <div ref={strip} className="dp-week">
        {ordered.map(day => {
          const label = t('dynamicProgram.day', { number: programNumber(day.day_number, fa) })
          return <button type="button" key={day.day_number} aria-pressed={day.day_number === active} onClick={() => pick(day.day_number)}>
            <span>{label}</span>{day.title !== label && <b dir="auto">{day.title}</b>}
          </button>
        })}
      </div>
      <button className="dp-compare-days" type="button" aria-pressed={all} onClick={() => pick(0)}>{t('dynamicProgram.allDays')}</button>
    </div>}
    <div key={active} className="dp-reader-days" data-compare={all}>
      {ordered.filter(day => all || day.day_number === active).map(children)}
    </div>
  </>
}

/** Each service remembers its own day when switching between previews. */
export function ProgramSections({ sections, initial }: {
  sections: { service: string; content: ReactNode }[]; initial?: string
}) {
  const [picked, pick] = useState(initial)
  const active = sections.find(row => row.service === picked)?.service ?? sections[0]?.service
  return <>
    {sections.length > 1 && <ServiceTabs items={sections} value={active} select={pick}/>}
    {sections.map(({service, content}) => <section key={service} hidden={active !== service} className="dp-service-panel">{content}</section>)}
  </>
}
