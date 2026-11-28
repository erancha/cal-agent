import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import he from './i18n/he.json'
import { i18n } from './i18n/index.ts'
import { UploadForm } from './UploadForm.tsx'

beforeEach(async () => {
  await i18n.changeLanguage('he')
})

const pdf = new File(['%PDF-1.7'], 'statement.pdf', { type: 'application/pdf' })

describe('UploadForm', () => {
  it('clears the status when a file is chosen and keeps the file after a failed load', async () => {
    const onChoose = vi.fn()
    const onLoad = vi.fn(() => Promise.resolve(false))
    const user = userEvent.setup()
    render(<UploadForm status={null} onChoose={onChoose} onLoad={onLoad} />)
    const input = screen.getByLabelText(he.upload.label) as HTMLInputElement
    expect(input).toHaveAttribute('accept', 'application/pdf,.pdf')
    await user.upload(input, pdf)
    expect(onChoose).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: he.upload.button }))
    expect(onLoad).toHaveBeenCalledWith(pdf)
    expect(input.files?.[0]).toBe(pdf)
    expect(screen.getByRole('button', { name: he.upload.button })).toBeEnabled()
  })

  it('disables Load while a load runs', async () => {
    let finish: (loaded: boolean) => void = () => undefined
    const onLoad = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)))
    const user = userEvent.setup()
    render(<UploadForm status={null} onChoose={vi.fn()} onLoad={onLoad} />)
    await user.upload(screen.getByLabelText(he.upload.label), pdf)
    const load = screen.getByRole('button', { name: he.upload.button })
    await user.click(load)
    expect(load).toBeDisabled()
    finish(true)
    await vi.waitFor(() =>
      expect((screen.getByLabelText(he.upload.label) as HTMLInputElement).value).toBe(''),
    )
    expect(load).toBeDisabled()
  })
})
