import { useTranslation } from 'react-i18next'
import { type Language, useLanguage } from './index.ts'

/** Each language's short name, written in that language, so it reads the same in either one. */
const LABELS: Record<Language, string> = { en: 'EN', he: 'עב' }

/**
 * Two joined buttons, EN and עב, the current language's one filled, the way RENTracker and
 * Summaries.AI show it. The pair keeps EN on the left in both directions.
 */
export function LanguageSwitcher() {
  const { t } = useTranslation()
  const { language, setLanguage } = useLanguage()
  return (
    <div className="language-switcher" role="group" aria-label={t('language.label')}>
      {(Object.keys(LABELS) as Language[]).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === language}
          onClick={() => setLanguage(option)}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  )
}
