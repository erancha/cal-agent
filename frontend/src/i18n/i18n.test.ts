import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App.tsx'
import { FakeAgent } from '../test/fakeAgent.ts'
import cardEn from './card.en.json'
import cardHe from './card.he.json'
import en from './en.json'
import he from './he.json'
import { i18n, STORAGE_KEY } from './index.ts'
import { LanguageSwitcher } from './LanguageSwitcher.tsx'

function leafKeys(tree: object, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object' ? leafKeys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  )
}

// Re-runs the module's start-up, which reads the stored language, as a page load does.
async function freshStart() {
  document.documentElement.removeAttribute('dir')
  document.documentElement.removeAttribute('lang')
  vi.resetModules()
  await import('./index.ts')
  return import('./LanguageSwitcher.tsx')
}

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('he')
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('translations', () => {
  it('same keys in he and en', () => {
    expect(leafKeys(he).sort()).toEqual(leafKeys(en).sort())
    expect(leafKeys(cardHe).sort()).toEqual(leafKeys(cardEn).sort())
  })

  it('each key has one home: the shared files or the card files', () => {
    const shared = new Set(leafKeys(en))
    expect(leafKeys(cardEn).filter((key) => shared.has(key))).toEqual([])
  })

  it('the card settings that are not text are the same in both card files', () => {
    expect(cardHe.storageKey).toBe(cardEn.storageKey)
    expect(cardHe.accent).toEqual(cardEn.accent)
    expect(cardHe.sourceUrl).toBe(cardEn.sourceUrl)
  })

  it('first visit is Hebrew rtl', async () => {
    await freshStart()
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('he')
  })

  it('stores the choice under the card file storage key', () => {
    expect(STORAGE_KEY).toBe(cardEn.storageKey)
  })

  it('switch to English sets ltr and stores it', async () => {
    render(createElement(LanguageSwitcher))
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem(STORAGE_KEY)).toBe('en')
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('storage unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const fresh = await freshStart()
    expect(document.documentElement.dir).toBe('rtl')
    render(createElement(fresh.LanguageSwitcher))
    await userEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('a stored English choice starts in English ltr', async () => {
    localStorage.setItem(STORAGE_KEY, 'en')
    await freshStart()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('an invalid stored value starts in Hebrew', async () => {
    localStorage.setItem(STORAGE_KEY, 'fr')
    await freshStart()
    expect(document.documentElement.lang).toBe('he')
  })

  it('titles the tab in the page language', async () => {
    expect(document.title).toBe(cardHe.app.title)
    await i18n.changeLanguage('en')
    expect(document.title).toBe(cardEn.app.title)
  })

  it("paints the page in the card's accent", () => {
    const root = document.documentElement.style
    expect(root.getPropertyValue('--accent-light')).toBe(cardEn.accent.light)
    expect(root.getPropertyValue('--accent-dark')).toBe(cardEn.accent.dark)
  })
})

// Names that stay as they are in Hebrew text.
const ALLOWED_WORDS = new Set(['Google', 'GitHub', 'PDF', 'pdf'])

// Google draws its own button, in its own language, over the page's sign-in button; data the
// page shows (an address, a file name) is isolated in a bdi element and is not page text; the
// language switch names each language in its own script.
function englishWords(root: HTMLElement): string[] {
  const page = root.cloneNode(true) as HTMLElement
  page.querySelectorAll('.sign-in-google, bdi, .language-switcher').forEach((element) => element.remove())
  const words = (page.textContent ?? '').match(/[A-Za-z]{3,}/g) ?? []
  return words.filter((word) => !ALLOWED_WORDS.has(word))
}

describe('page text', () => {
  let agent: FakeAgent

  beforeEach(() => {
    agent = new FakeAgent().install()
  })

  it('has no hard-coded English on the signed-out landing page in Hebrew', async () => {
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: he.landing.more }))
    expect(englishWords(document.body)).toEqual([])
    await user.click(screen.getByRole('button', { name: he.signIn.why }))
    expect(englishWords(document.body)).toEqual([])
  })

  it('has no hard-coded English on the statements list in Hebrew', async () => {
    agent.statements = [
      { fileName: '2026-10.pdf', sizeBytes: 20480, modified: '2026-10-14T09:00:00Z' },
    ]
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    await screen.findByText('2026-10.pdf')
    expect(englishWords(document.body)).toEqual([])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: /^מחיקת/ }))
    await screen.findByText(he.list.empty)
    expect(englishWords(document.body)).toEqual([])
  })
})
