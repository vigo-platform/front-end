import { getAppLanguage } from '../utils/language'
import { useTranslation } from 'react-i18next'

/** A compact, shared language toggle used by every application shell. */
function LanguageSwitcher({ variant = 'compact' }: { variant?: 'compact' | 'segmented' }) {
  const { t, i18n } = useTranslation()
  const language = getAppLanguage(i18n)
  const nextLanguage = language === 'fa' ? 'en' : 'fa'
  const label = language === 'fa' ? t('language.switchToEnglish') : t('language.switchToPersian')

  if (variant === 'segmented') {
    return (
      <div role="group" aria-label={t('ui.Language selection')} className="mt-auto grid grid-cols-2 gap-2 pt-5">
        {(['fa', 'en'] as const).map(code => (
          <button key={code} type="button" lang={code} aria-pressed={language === code}
            onClick={() => void i18n.changeLanguage(code)}
            className={`min-h-11 w-full rounded-xl border px-3 py-2 text-sm font-semibold ${language === code ? 'border-brand bg-brand text-on-brand' : 'border-border-default bg-surface-subtle text-fg'}`}>
            {code === 'fa' ? t('language.persian') : t('language.english')}
          </button>
        ))}
      </div>
    )
  }

  return (
    <button
      type="button"
      lang={nextLanguage}
      onClick={() => void i18n.changeLanguage(nextLanguage)}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-default bg-surface text-[11px] font-semibold lowercase text-fg transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {nextLanguage}
    </button>
  )
}

export default LanguageSwitcher
