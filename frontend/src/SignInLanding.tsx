import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadGoogleIdentity } from './google.ts'
import { LanguageSwitcher } from './i18n/LanguageSwitcher.tsx'
import { i18n, listOf, SOURCE_URL } from './i18n/index.ts'
import { withBold } from './i18n/rich.tsx'

// Google's help page "How Sign in with Google helps you share data safely". It carries no
// language parameter, so Google answers in the visitor's own language.
const GOOGLE_HELP_URL = 'https://support.google.com/accounts/answer/12921417'
/** The mark before the invite link, the same as the invite message's own. */
const INVITE_MARK = '💬'
// The landing's three steps, in order; each is `landing.steps.<name>` in the locale files.
const STEPS = ['signIn', 'load', 'categorize'] as const

interface Props {
  clientId: string
  /** The Google ID token of the person who signed in. */
  onCredential: (credential: string) => void
}

/** The wa.me composer with the invite filled in, in the page's language: its paragraphs are
 * separated by an empty line, and the page's own address closes the message, so it names
 * whichever deployment sent it. */
function whatsAppInviteUrl(): string {
  const paragraphs = [i18n.t('landing.invite.opening'), ...listOf('landing.invite.rest')]
  const message = `${paragraphs.join('\n\n')}\n${location.origin}${location.pathname}`
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

/**
 * The signed-out page: one card that pitches the card agent over the sign-in button, with a
 * toggle that adds the details and one that explains signing in with Google, one of the two open
 * at a time. Links under the card invite a friend or open the source; the language switch sits
 * under them. Its markup is loan-simulator's, which the shared landing.css styles.
 */
export function SignInLanding({ clientId, onCredential }: Props) {
  const { t } = useTranslation()
  const [detailed, setDetailed] = useState(false)
  const [explained, setExplained] = useState(false)
  const explain = (open: boolean) => {
    setExplained(open)
    // Opening the explanation folds the details back, so one subject is open at a time.
    if (open) setDetailed(false)
  }
  return (
    <main className="landing">
      <div className="landing-card">
        <h1 className="app-heading">
          <img className="app-icon" src="favicon.svg" alt="" /> {t('card.name')}
        </h1>
        <p className="app-tagline landing-flash">{t('landing.tagline')}</p>
        <p className="landing-pitch">{withBold(t('landing.pitch'))}</p>
        <ol className="landing-steps">
          {STEPS.map((step) => (
            <li key={step}>
              <span>
                <strong>{t(`landing.steps.${step}.title`)}</strong>:{' '}
                {t(`landing.steps.${step}.text`)}
              </span>
            </li>
          ))}
        </ol>
        {detailed && (
          <ul className="landing-details">
            {listOf('landing.details').map((detail) => (
              <li key={detail}>{withBold(detail)}</li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className="landing-more landing-flash"
          aria-expanded={detailed}
          onClick={() => setDetailed(!detailed)}
        >
          {detailed ? t('landing.less') : t('landing.more')}
        </button>
        <SignInArea
          clientId={clientId}
          onCredential={onCredential}
          explained={explained}
          onExplain={explain}
        />
      </div>
      <footer className="landing-links">
        <a href={whatsAppInviteUrl()} target="_blank" rel="noreferrer">
          <span className="link-mark" aria-hidden="true">
            {INVITE_MARK}
          </span>
          {t('landing.inviteLink')}
        </a>
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">
          {t('landing.sourceLink')}
        </a>
      </footer>
      <div className="page-language">
        <LanguageSwitcher />
      </div>
    </main>
  )
}

interface AreaProps extends Props {
  explained: boolean
  onExplain: (open: boolean) => void
}

/**
 * The sign-in area: the shared sign-in button, as every landing page draws it, with Google's own
 * button laid over it, transparent and stretched to the shared button's box, so the click reaches
 * Google's button and the sign-in stays Google's. Under it, why the Google script failed, if it
 * did, then the toggle that explains signing in with Google; while the explanation is open, the
 * whole area is framed as one panel.
 */
function SignInArea({ clientId, onCredential, explained, onExplain }: AreaProps) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)
  const shared = useRef<HTMLButtonElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const text = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let current = true
    loadGoogleIdentity().then(
      (google) => {
        if (!current) return
        google.initialize({ client_id: clientId, callback: (r) => onCredential(r.credential) })
        google.renderButton(slot.current!, { theme: 'outline', size: 'large', text: 'signin_with' })
      },
      (error: unknown) => {
        console.error(error)
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [clientId, onCredential])

  useLayoutEffect(() => {
    const button = shared.current!
    const cover = overlay.current!
    const google = slot.current!
    // Google draws its button at its own size, so the overlay takes the shared button's box and
    // scales Google's button to fill it; a transform leaves layout alone, so the fit cannot loop.
    const fit = () => {
      cover.style.top = `${button.offsetTop}px`
      cover.style.left = `${button.offsetLeft}px`
      cover.style.width = `${button.offsetWidth}px`
      cover.style.height = `${button.offsetHeight}px`
      // The slot stays empty, with no size to scale, until Google's script has drawn into it.
      if (google.offsetWidth > 0 && google.offsetHeight > 0) {
        const x = button.offsetWidth / google.offsetWidth
        const y = button.offsetHeight / google.offsetHeight
        google.style.transform = `scale(${x}, ${y})`
      }
    }
    const observer = new ResizeObserver(fit)
    observer.observe(button)
    observer.observe(google)
    return () => observer.disconnect()
  }, [])

  // Opening scrolls down to the explanation's last line, which on a phone opens below the fold.
  useEffect(() => {
    if (explained) text.current!.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [explained])

  return (
    <div className={explained ? 'sign-in sign-in-open' : 'sign-in'}>
      {/* Only drawn: Google's button over it is the control that screen readers and the keyboard
          reach, under the same name. */}
      <button
        ref={shared}
        type="button"
        className="sign-in-button"
        aria-hidden="true"
        tabIndex={-1}
      >
        <span className="sign-in-mark" aria-hidden="true">G</span>
        {t('signIn.button')}
      </button>
      <div ref={overlay} className="sign-in-google">
        <div ref={slot} />
      </div>
      {failed && <p role="alert" className="error">{t('signIn.scriptFailed')}</p>}
      <div className="sign-in-why-row">
        <button
          ref={toggle}
          type="button"
          className="sign-in-why"
          aria-expanded={explained}
          onClick={() => onExplain(!explained)}
        >
          {t('signIn.why')}
        </button>
        {explained && (
          <button
            type="button"
            className="sign-in-why-close"
            aria-label={t('signIn.closeExplanation')}
            onClick={() => {
              onExplain(false)
              // The close button leaves with the text, so focus returns to what reopens it.
              toggle.current!.focus()
            }}
          >
            ✕
          </button>
        )}
      </div>
      {explained && (
        <div ref={text} className="sign-in-why-text">
          <p>{withBold(t('signIn.reasonsLead'))}</p>
          <ul className="landing-details">
            {listOf('signIn.reasons').map((reason) => (
              <li key={reason}>{withBold(reason)}</li>
            ))}
          </ul>
          <a
            href={GOOGLE_HELP_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={t('signIn.googleExplanationLabel')}
          >
            {t('signIn.googleExplanation')} <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}
    </div>
  )
}
