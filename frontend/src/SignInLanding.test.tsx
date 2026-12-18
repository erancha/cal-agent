import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import cardHe from './i18n/card.he.json'
import he from './i18n/he.json'
import { i18n } from './i18n/index.ts'
import { SignInLanding } from './SignInLanding.tsx'
import { FakeGoogleIdentity } from './test/fakeGoogle.ts'

beforeEach(async () => {
  await i18n.changeLanguage('he')
})
afterEach(() => vi.restoreAllMocks())

const renderLanding = (onCredential = vi.fn()) =>
  render(<SignInLanding clientId="card-test-client" onCredential={onCredential} />)

describe('SignInLanding', () => {
  it("pitches the card agent and opens its details under More", async () => {
    const user = userEvent.setup()
    renderLanding()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(cardHe.card.name)
    const bold = cardHe.landing.pitch.split('**')[1]
    expect(screen.getByText(bold)).toHaveProperty('tagName', 'STRONG')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    const more = screen.getByRole('button', { name: he.landing.more })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(more).toHaveTextContent(he.landing.less)
    expect(screen.getAllByRole('listitem')).toHaveLength(3 + cardHe.landing.details.length)
    await user.click(more)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('flashes only the sign-in button, not the tagline or More', () => {
    renderLanding()
    expect(screen.getByText(cardHe.landing.tagline)).not.toHaveClass('landing-flash')
    expect(screen.getByRole('button', { name: he.landing.more })).not.toHaveClass('landing-flash')
  })

  it('explains signing in with Google, folding the details; close hands focus back', async () => {
    const user = userEvent.setup()
    const { container } = renderLanding()
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    await user.click(screen.getByRole('button', { name: he.landing.more }))
    const why = screen.getByRole('button', { name: he.signIn.why })
    await user.click(why)
    expect(why).toHaveAttribute('aria-expanded', 'true')
    const more = screen.getByRole('button', { name: he.landing.more })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelector('.sign-in')).toHaveClass('sign-in-open')
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'smooth', block: 'end' })
    const link = screen.getByRole('link', { name: he.signIn.googleExplanationLabel })
    expect(link).toHaveAttribute('href', 'https://support.google.com/accounts/answer/12921417')
    await user.click(screen.getByRole('button', { name: he.signIn.closeExplanation }))
    expect(why).toHaveAttribute('aria-expanded', 'false')
    expect(container.querySelector('.sign-in')).not.toHaveClass('sign-in-open')
    const close = screen.queryByRole('button', { name: he.signIn.closeExplanation })
    expect(close).not.toBeInTheDocument()
    expect(why).toHaveFocus()
  })

  it("hands on the credential from Google's button", async () => {
    const onCredential = vi.fn()
    const user = userEvent.setup()
    renderLanding(onCredential)
    await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    expect(onCredential).toHaveBeenCalledWith(FakeGoogleIdentity.credential)
  })

  it('invites on WhatsApp in the page language and links the source', () => {
    renderLanding()
    const invite = screen.getByRole('link', { name: he.landing.inviteLink })
    const message = [cardHe.landing.invite.opening, ...he.landing.invite.rest].join('\n\n')
    const page = `${location.origin}${location.pathname}`
    expect(invite).toHaveAttribute(
      'href',
      `https://wa.me/?text=${encodeURIComponent(`${message}\n${page}`)}`,
    )
    // The page itself offers the Google sign-in; the invite leaves it out.
    expect(message).not.toContain('Google')
    expect(screen.getByRole('link', { name: he.landing.sourceLink })).toHaveAttribute(
      'href',
      cardHe.sourceUrl,
    )
  })

  it("says when Google's script did not load", async () => {
    delete window.google
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderLanding()
    const script = document.head.querySelector(
      'script[src="https://accounts.google.com/gsi/client"]',
    )
    script?.dispatchEvent(new Event('error'))
    expect(await screen.findByRole('alert')).toHaveTextContent(he.signIn.scriptFailed)
    expect(logged).toHaveBeenCalledOnce()
  })
})
