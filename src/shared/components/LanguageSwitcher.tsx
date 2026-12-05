import { useTranslation } from 'react-i18next'
import Icon from './Icon'

function LanguageSwitcher({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { i18n, t } = useTranslation()
  const language = i18n.resolvedLanguage?.startsWith('fa') ? 'fa' : 'en'
  const dark = tone === 'dark'

  return (
    <div
      role="group"
      aria-label={t('language.switch')}
      className={`inline-flex items-center gap-0.5 rounded-full border p-0.5 ${
        dark ? 'border-white/15 bg-white/[0.06]' : 'border-line bg-paper'
      }`}
    >
      <Icon
        name="globe"
        size={13}
        className={`ms-1.5 me-0.5 ${dark ? 'text-white/40' : 'text-faint'}`}
      />
      {(['en', 'fa'] as const).map((code) => {
        const active = language === code
        return (
          <button
            key={code}
            type="button"
            onClick={() => void i18n.changeLanguage(code)}
            aria-pressed={active}
            title={code === 'en' ? t('language.english') : t('language.persian')}
            className={`h-6 rounded-full px-2.5 text-[10px] font-extrabold uppercase tracking-[0.1em] transition ${
              active
                ? dark
                  ? 'bg-accent text-ink'
                  : 'bg-ink text-paper'
                : dark
                  ? 'text-white/45 hover:text-white'
                  : 'text-muted hover:text-ink'
            }`}
          >
            {code === 'en' ? 'EN' : 'FA'}
          </button>
        )
      })}
    </div>
  )
}

export default LanguageSwitcher
