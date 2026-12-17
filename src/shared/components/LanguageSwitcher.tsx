import { useTranslation } from 'react-i18next'

/** A compact, shared language toggle used by every application shell. */
function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('fa') ? 'fa' : 'en'
  const nextLanguage = language === 'fa' ? 'en' : 'fa'
  const label = language === 'fa' ? t('language.switchToEnglish') : t('language.switchToPersian')

  return (
    <button
      type="button"
      lang={nextLanguage}
      onClick={() => void i18n.changeLanguage(nextLanguage)}
      aria-label={label}
      title={label}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface text-[11px] font-semibold lowercase text-fg transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {nextLanguage}
    </button>
  )
}

export default LanguageSwitcher
