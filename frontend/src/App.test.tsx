import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
import cardEn from './i18n/card.en.json'
import cardHe from './i18n/card.he.json'
import en from './i18n/en.json'
import he from './i18n/he.json'
import { i18n } from './i18n/index.ts'
import { FakeAgent, problemResponse } from './test/fakeAgent.ts'
import { FakeGoogleIdentity, idToken } from './test/fakeGoogle.ts'

let agent: FakeAgent

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('he')
  agent = new FakeAgent().install()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const SEPTEMBER = { fileName: '2026-09.pdf', sizeBytes: 20480, modified: '2026-09-14T09:00:00Z' }
const OCTOBER = { fileName: '2026-10.pdf', sizeBytes: 31744, modified: '2026-10-14T09:00:00Z' }

async function signIn() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
  await screen.findByRole('heading', { name: he.list.heading })
  return user
}

function statusLine(): HTMLElement {
  return screen.getByRole('status')
}

async function chooseAndLoad(user: ReturnType<typeof userEvent.setup>, file: File) {
  await user.upload(screen.getByLabelText(he.upload.label), file)
  // A file that is not listed starts the countdown, which shows on the button after its name.
  await user.click(screen.getByRole('button', { name: new RegExp(`^${he.upload.button}`) }))
}

const pdf = (name: string) => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

describe('App', () => {
  it('signed out shows landing', async () => {
    render(<App />)
    const heading = await screen.findByRole('heading', { level: 1, name: cardHe.card.name })
    expect(heading).toBeInTheDocument()
    expect(screen.getByText(cardHe.landing.tagline)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: he.upload.heading })).not.toBeInTheDocument()
    // Google's button is drawn only once the page has set Google up with the client id.
    await screen.findByRole('button', { name: 'Sign in with Google' })
    expect(FakeGoogleIdentity.current().clientIds).toEqual(['card-test-client'])
    expect(agent.requests.map((r) => r.path)).toEqual(['/api/auth/config'])
  })

  it('lists statements by month', async () => {
    agent.statements = [SEPTEMBER, OCTOBER]
    await signIn()
    const rows = await screen.findAllByRole('row')
    expect(rows.map((row) => within(row).queryAllByRole('cell')[0]?.textContent)).toEqual([
      undefined,
      '2026-09.pdf',
      '2026-10.pdf',
    ])
    expect(within(rows[1]).getByText('20 ק״ב')).toBeInTheDocument()
    expect(within(rows[2]).getByText('31 ק״ב')).toBeInTheDocument()
    expect(screen.queryByText(he.list.empty)).not.toBeInTheDocument()
    const list = agent.requests.find((r) => r.path === '/api/statements')
    expect(list?.authorization).toBe(`Bearer ${FakeGoogleIdentity.credential}`)
  })

  it('says when no statement is loaded', async () => {
    await signIn()
    expect(await screen.findByText(he.list.empty)).toBeInTheDocument()
  })

  it('offers Load only once a file is chosen, and loads it', async () => {
    const user = await signIn()
    const load = screen.getByRole('button', { name: he.upload.button })
    expect(load).toBeDisabled()
    await chooseAndLoad(user, pdf('statement.pdf'))
    expect(await within(screen.getByRole('table')).findByText('2026-10.pdf')).toBeInTheDocument()
    expect(statusLine()).toHaveTextContent(he.status.loaded.replace('{{file}}', '2026-10.pdf'))
    expect(statusLine()).toHaveClass('ok')
    expect((screen.getByLabelText(he.upload.label) as HTMLInputElement).value).toBe('')
    expect(load).toBeDisabled()
  })

  it('upload refused not-a-pdf shows translated text', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', problemResponse({
      type: 'not-a-pdf', title: 'Bad Request', status: 400, detail: 'the file is not a PDF',
      file: 'notes.txt',
    }))
    await chooseAndLoad(user, pdf('notes.txt'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    expect(statusLine()).toHaveTextContent(
      he.refusals['not-a-pdf'].replace('{{file}}', 'notes.txt'),
    )
    expect(statusLine()).not.toHaveTextContent('the file is not a PDF')
    expect(screen.getByRole('button', { name: he.upload.button })).toBeEnabled()
  })

  it('hebrew file name', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', problemResponse({
      type: 'unreadable-statement', title: 'Bad Request', status: 400,
      detail: 'the file could not be read as a statement', file: 'דצמבר.pdf',
    }))
    await chooseAndLoad(user, pdf('דצמבר.pdf'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    const isolated = statusLine().querySelector('bdi')
    expect(isolated?.textContent).toBe('דצמבר.pdf')
  })

  it('unknown refusal type shows detail fallback', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', problemResponse({
      type: 'about:blank', title: 'Bad Request', status: 400, detail: 'something new went wrong',
    }))
    await chooseAndLoad(user, pdf('x.pdf'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    expect(statusLine()).toHaveTextContent(
      he.refusals.unknown.replace('{{detail}}', 'something new went wrong'),
    )
  })

  it('a failure without a problem document names the status', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', new Response('bad gateway', { status: 502 }))
    await chooseAndLoad(user, pdf('x.pdf'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    expect(statusLine()).toHaveTextContent(he.refusals.noDetail.replace('{{status}}', '502'))
  })

  it('an agent that does not answer shows the network text', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', new TypeError('Failed to fetch'))
    await chooseAndLoad(user, pdf('x.pdf'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    expect(statusLine()).toHaveTextContent(he.errors.network)
  })

  it('delete asks then removes', async () => {
    agent.statements = [SEPTEMBER, OCTOBER]
    const user = await signIn()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const remove = await screen.findByRole('button', {
      name: he.list.delete.replace('{{file}}', '2026-09.pdf'),
    })
    await user.click(remove)
    expect(confirm).toHaveBeenLastCalledWith(
      he.list.confirmDelete.replace('{{file}}', '⁨2026-09.pdf⁩'),
    )
    expect(agent.requests.some((r) => r.method === 'DELETE')).toBe(false)
    await user.click(remove)
    const table = within(screen.getByRole('table'))
    await vi.waitFor(() => expect(table.queryByText('2026-09.pdf')).not.toBeInTheDocument())
    expect(table.getByText('2026-10.pdf')).toBeInTheDocument()
    expect(statusLine()).toHaveTextContent(he.status.deleted.replace('{{file}}', '2026-09.pdf'))
    expect(statusLine()).toHaveClass('ok')
    const deleted = agent.requests.find((r) => r.method === 'DELETE')
    expect(deleted?.path).toBe('/api/statements/2026-09.pdf')
    expect(deleted?.authorization).toBe(`Bearer ${FakeGoogleIdentity.credential}`)
  })

  it('a refused delete shows the translated refusal', async () => {
    agent.statements = [SEPTEMBER]
    const user = await signIn()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    agent.answerNext('DELETE /api/statements/2026-09.pdf', problemResponse({
      type: 'no-such-statement', title: 'Bad Request', status: 400, detail: 'x',
      file: '2026-09.pdf',
    }))
    await user.click(await screen.findByRole('button', { name: /^מחיקת/ }))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('err'))
    expect(statusLine()).toHaveTextContent(
      he.refusals['no-such-statement'].replace('{{file}}', '2026-09.pdf'),
    )
  })

  it('an expired sign-in returns to the landing page', async () => {
    const user = await signIn()
    agent.answerNext('POST /api/statements', problemResponse({
      type: 'not-signed-in', title: 'Unauthorized', status: 401, detail: 'token expired',
    }))
    await chooseAndLoad(user, pdf('x.pdf'))
    expect(await screen.findByText(cardHe.landing.tagline)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: he.list.heading })).not.toBeInTheDocument()
  })

  it('heads the page with the card name and a menu holding the person, language and sign-out', async () => {
    const user = await signIn()
    const header = document.querySelector('header.app-header') as HTMLElement
    expect(within(header).getByText(cardHe.card.name)).toHaveClass('app-name')
    const menuButton = within(header).getByRole('button', { name: 'person@example.com' })
    expect(menuButton.querySelector('.avatar')).toHaveTextContent('P')
    expect(screen.queryByRole('group', { name: he.language.label })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: he.session.signOut })).not.toBeInTheDocument()

    await user.click(menuButton)
    const menu = document.getElementById('app-menu') as HTMLElement
    expect(within(menu).getByText('person@example.com')).toHaveClass('menu-user-name')
    expect(within(menu).getByRole('group', { name: he.language.label })).toHaveTextContent('ENעב')
    expect(within(menu).getByRole('button', { name: he.session.signOut })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(document.getElementById('app-menu')).toBeNull()
  })

  it('names the person by the name their token carries, with the address under it', async () => {
    FakeGoogleIdentity.credential = idToken({ name: 'Dana', email: 'dana@example.com', sub: '1002' })
    try {
      const user = await signIn()
      await user.click(screen.getByRole('button', { name: 'Dana' }))
      const menu = document.getElementById('app-menu') as HTMLElement
      expect(within(menu).getByText('Dana')).toHaveClass('menu-user-name')
      expect(within(menu).getByText('dana@example.com')).toHaveClass('menu-user-email')
    } finally {
      FakeGoogleIdentity.credential = idToken({ email: 'person@example.com', sub: '1001' })
    }
  })

  it('signing out returns to the landing page and stops automatic sign-in', async () => {
    const user = await signIn()
    await user.click(screen.getByRole('button', { name: 'person@example.com' }))
    await user.click(screen.getByRole('button', { name: he.session.signOut }))
    expect(await screen.findByText(cardHe.landing.tagline)).toBeInTheDocument()
    expect(FakeGoogleIdentity.current().autoSelectDisabled).toBe(1)
  })

  it('with authentication off, lists the shared folder without a sign-in', async () => {
    agent.clientId = null
    agent.statements = [OCTOBER]
    render(<App />)
    expect(await screen.findByText('2026-10.pdf')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: he.upload.heading })).toBeInTheDocument()
    expect(screen.queryByText(cardHe.landing.tagline)).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: he.menu.open }))
    expect(screen.getByRole('group', { name: he.language.label })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: he.session.signOut })).not.toBeInTheDocument()
    expect(agent.requests.find((r) => r.path === '/api/statements')?.authorization).toBeNull()
  })

  it('shows why the page could not start', async () => {
    agent.answerNext('GET /api/auth/config', new TypeError('Failed to fetch'))
    render(<App />)
    expect(await screen.findByRole('status')).toHaveTextContent(he.errors.network)
  })

  it('logs an unexpected error once, however often the status line renders', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // A refusal whose JSON body is null makes the page's own code throw a TypeError reading it.
    const json = { 'Content-Type': 'application/json' }
    agent.answerNext('GET /api/auth/config', new Response('null', { status: 500, headers: json }))
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole('status')).toHaveTextContent(he.errors.unexpected)
    await user.click(screen.getByRole('button', { name: he.menu.open }))
    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(statusLine()).toHaveTextContent(en.errors.unexpected)
    expect(logged).toHaveBeenCalledExactlyOnceWith('unexpected failure', expect.any(TypeError))
  })

  it('the status line follows a language switch', async () => {
    const user = await signIn()
    await chooseAndLoad(user, pdf('statement.pdf'))
    await vi.waitFor(() => expect(statusLine()).toHaveClass('ok'))
    await user.click(screen.getByRole('button', { name: 'person@example.com' }))
    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(statusLine()).toHaveTextContent(en.status.loaded.replace('{{file}}', '2026-10.pdf'))
    const heading = screen.getByRole('heading', { level: 1, name: en.statements.heading })
    expect(heading).toBeInTheDocument()
    expect(screen.getByText(cardEn.statements.lead, { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: cardEn.statements.providerLink })).toHaveAttribute(
      'href',
      cardEn.providerUrl,
    )
  })
})
