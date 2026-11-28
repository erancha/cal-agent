import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import en from './i18n/en.json'
import he from './i18n/he.json'
import { i18n } from './i18n/index.ts'
import { StatementsList } from './StatementsList.tsx'

beforeEach(async () => {
  await i18n.changeLanguage('he')
})
afterEach(() => vi.restoreAllMocks())

const OCTOBER = { fileName: '2026-10.pdf', sizeBytes: 31744, modified: '2026-10-14T09:00:00Z' }

describe('StatementsList', () => {
  it('shows size in KB and the modified time in the page language', async () => {
    render(<StatementsList statements={[OCTOBER]} onDelete={vi.fn()} />)
    expect(screen.getByText('31 ק״ב')).toBeInTheDocument()
    expect(screen.getByText(new Date(OCTOBER.modified).toLocaleString('he-IL'))).toBeInTheDocument()
    await i18n.changeLanguage('en')
    const english = new Date(OCTOBER.modified).toLocaleString('en-IL')
    expect(await screen.findByText(english)).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: en.list.file })).toBeInTheDocument()
  })

  it('shows no empty hint before the list arrives', () => {
    render(<StatementsList statements={null} onDelete={vi.fn()} />)
    expect(screen.queryByText(he.list.empty)).not.toBeInTheDocument()
  })

  it('disables a delete button while its delete runs', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    let finish: () => void = () => undefined
    const onDelete = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(<StatementsList statements={[OCTOBER]} onDelete={onDelete} />)
    const remove = screen.getByRole('button', {
      name: he.list.delete.replace('{{file}}', OCTOBER.fileName),
    })
    await userEvent.click(remove)
    expect(onDelete).toHaveBeenCalledWith(OCTOBER.fileName)
    expect(remove).toBeDisabled()
    finish()
    await vi.waitFor(() => expect(remove).toBeEnabled())
  })
})
