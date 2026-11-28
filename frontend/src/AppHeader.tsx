import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher } from './i18n/LanguageSwitcher.tsx'

/** The person the header names; email is null when Google sent none. */
export interface Person {
  name: string
  email: string | null
}

interface Props {
  appName: string
  /** Null while nobody is signed in, as on a page that runs with authentication off. */
  person: Person | null
  onSignOut: () => void
}

const MENU_ID = 'app-menu'

/**
 * The statements page's top bar, the same as RENTracker's and Summaries.AI's: the icon and the
 * app's name at one end, the menu button at the other.
 *
 * - The button shows the person's initial and name, and opens a panel under itself holding the
 *   name and email, the language switch and sign-out
 * - With nobody signed in, the button shows three lines and the panel holds only the language
 *   switch
 * - A press outside the button and its panel, or Escape, closes the panel
 */
export function AppHeader({ appName, person, onSignOut }: Props) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (!trigger.current!.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const avatar = person !== null && (
    <span className="avatar" aria-hidden="true">
      {person.name.charAt(0).toUpperCase()}
    </span>
  )
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-brand">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span className="app-name">{appName}</span>
        </div>
        <div className="menu-trigger" ref={trigger}>
          <button
            type="button"
            className="secondary user-pill"
            aria-label={person?.name ?? t('menu.open')}
            aria-expanded={open}
            aria-controls={MENU_ID}
            onClick={() => setOpen(!open)}
          >
            {person !== null ? (
              <>
                {avatar}
                <bdi className="user-name">{person.name}</bdi>
              </>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {open && (
            <div id={MENU_ID} className="menu-panel">
              {person !== null && (
                <div className="menu-user">
                  {avatar}
                  <div>
                    <bdi className="menu-user-name">{person.name}</bdi>
                    {person.email !== null && person.email !== person.name && (
                      <bdi className="menu-user-email">{person.email}</bdi>
                    )}
                  </div>
                </div>
              )}
              <div className="menu-language">
                <span>{t('language.label')}</span>
                <LanguageSwitcher />
              </div>
              {person !== null && (
                <button
                  type="button"
                  className="sign-out"
                  onClick={() => {
                    setOpen(false)
                    onSignOut()
                  }}
                >
                  {t('session.signOut')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
