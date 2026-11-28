import type { GoogleCredential, GoogleIdentity } from '../google.ts'

/** A Google ID token for the given claims; only its payload is read by the page. */
export function idToken(claims: { name?: string; email?: string; sub: string }): string {
  const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_')
  return `header.${payload.replace(/=+$/, '')}.signature`
}

/**
 * Stand-in for Google Identity Services: renderButton draws a plain button that hands the
 * configured callback a fixed credential, as a person clicking Google's button would.
 */
export class FakeGoogleIdentity implements GoogleIdentity {
  static credential = idToken({ email: 'person@example.com', sub: '1001' })
  clientIds: string[] = []
  autoSelectDisabled = 0
  private callback: ((response: GoogleCredential) => void) | null = null

  initialize(config: { client_id: string; callback: (response: GoogleCredential) => void }) {
    this.clientIds.push(config.client_id)
    this.callback = config.callback
  }

  renderButton(parent: HTMLElement) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Sign in with Google'
    button.addEventListener('click', () => {
      if (this.callback === null) throw new Error('renderButton before initialize')
      this.callback({ credential: FakeGoogleIdentity.credential })
    })
    parent.replaceChildren(button)
  }

  disableAutoSelect() {
    this.autoSelectDisabled += 1
  }

  /** Installs itself as window.google so loadGoogleIdentity never fetches the script. */
  static install(): FakeGoogleIdentity {
    const fake = new FakeGoogleIdentity()
    window.google = { accounts: { id: fake } }
    return fake
  }

  static current(): FakeGoogleIdentity {
    const google = window.google
    if (google === undefined || !(google.accounts.id instanceof FakeGoogleIdentity)) {
      throw new Error('the fake Google identity is not installed')
    }
    return google.accounts.id
  }
}
