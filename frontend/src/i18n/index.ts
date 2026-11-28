/**
 * Translation set-up for the statements page: Hebrew by default, English on a switch.
 *
 * Core responsibilities:
 * - Initializes i18next with the shared locale files merged with the card's own (`card.*.json`,
 *   the only files that differ between the card agents), in the stored language
 * - Keeps `<html lang dir>` and the tab's title in step with the language (Hebrew is right to
 *   left)
 * - Paints the page in the card's accent colour
 * - `useLanguage` reads and changes the language; the choice is stored under the card file's
 *   `storageKey`, so each card agent remembers its own
 * - `listOf` reads a list from the locale files
 */
import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import cardEn from './card.en.json'
import cardHe from './card.he.json'
import en from './en.json'
import he from './he.json'

export type Language = 'he' | 'en'

// The card settings that are not text; both card files carry the same ones, and the English
// file's are read.
const { storageKey, accent, sourceUrl, providerUrl } = cardEn

function textsOf(card: typeof cardEn): object {
  const { storageKey: _key, accent: _accent, sourceUrl: _source, providerUrl: _provider, ...texts } =
    card
  return texts
}

export const STORAGE_KEY = storageKey
export const SOURCE_URL = sourceUrl
/** The card issuer's site, where a person downloads their statement PDFs. */
export const PROVIDER_URL = providerUrl

/** Each key lives in either the shared files or the card files, never both, so the merge only
 * joins the two trees. */
function merged(shared: object, card: object): Record<string, unknown> {
  const tree: Record<string, unknown> = { ...shared }
  for (const [key, value] of Object.entries(card)) {
    const existing = tree[key]
    if (existing === undefined) tree[key] = value
    else if (typeof existing === 'object' && typeof value === 'object' && !Array.isArray(value)) {
      tree[key] = merged(existing as object, value as object)
    } else throw new Error(`locale key ${key} is defined in both the shared and the card files`)
  }
  return tree
}

const DIRECTIONS: Record<Language, 'rtl' | 'ltr'> = { he: 'rtl', en: 'ltr' }

function isLanguage(value: string | null | undefined): value is Language {
  return value === 'he' || value === 'en'
}

function asLanguage(value: string | undefined): Language {
  if (!isLanguage(value)) throw new Error(`unsupported language: ${value}`)
  return value
}

// Storage can be blocked (private mode, site settings); the page then starts in Hebrew.
function readStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isLanguage(stored) ? stored : 'he'
  } catch {
    return 'he'
  }
}

function storeLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // The choice then lasts until the page reloads.
  }
}

function applyToDocument(language: Language) {
  document.documentElement.lang = language
  document.documentElement.dir = DIRECTIONS[language]
  document.title = i18n.t('app.title', { lng: language })
}

// The stylesheet picks the light or the dark one by the colour scheme.
document.documentElement.style.setProperty('--accent-light', accent.light)
document.documentElement.style.setProperty('--accent-dark', accent.dark)

i18n.on('languageChanged', (language) => applyToDocument(asLanguage(language)))
void i18n.use(initReactI18next).init({
  resources: {
    he: { translation: merged(he, textsOf(cardHe)) },
    en: { translation: merged(en, textsOf(cardEn)) },
  },
  lng: readStoredLanguage(),
  supportedLngs: ['he', 'en'],
  interpolation: { escapeValue: false },
})

export { i18n }

/** The locale that formats dates and numbers for a language, as Israeli readers expect them. */
export function localeOf(language: Language): string {
  return language === 'he' ? 'he-IL' : 'en-IL'
}

export function useLanguage(): { language: Language; setLanguage: (language: Language) => void } {
  const { i18n: instance } = useTranslation()
  return {
    language: asLanguage(instance.resolvedLanguage),
    setLanguage: (next) => {
      storeLanguage(next)
      void instance.changeLanguage(next)
    },
  }
}

/** A list in the locale files in the current language. It is not reactive: the caller
 * re-renders through `useTranslation`. */
export function listOf(key: string): string[] {
  const list: unknown = i18n.t(key, { returnObjects: true })
  if (!Array.isArray(list)) throw new Error(`not a list: ${key}`)
  return list as string[]
}
