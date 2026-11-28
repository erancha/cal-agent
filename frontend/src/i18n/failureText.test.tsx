import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiProblem, NetworkError, REFUSAL_FIELDS, type Problem } from '../api.ts'
import en from './en.json'
import he from './he.json'
import { failureText, isExpectedFailure, refusalText } from './failureText.tsx'
import { i18n } from './index.ts'

beforeEach(async () => {
  await i18n.changeLanguage('he')
})
afterEach(() => vi.restoreAllMocks())

const refusal = (type: string, fields: Partial<Problem> = {}): Problem => ({
  type, title: 'Bad Request', status: 400, detail: 'English detail', ...fields,
})

// Each refusal type with the fields its problem document carries.
const REFUSALS: Problem[] = [
  refusal('not-a-pdf', { file: 'a.txt' }),
  refusal('unreadable-statement', { file: 'a.pdf' }),
  refusal('month-covered', { month: '2026-10', file: '2026-10.pdf' }),
  refusal('folder-unusable', { file: '2026-09.pdf' }),
  refusal('no-such-statement', { file: 'b.pdf' }),
  refusal('file-too-large'),
  refusal('bad-upload'),
  refusal('not-signed-in', { status: 401 }),
]

function shown(text: ReturnType<typeof refusalText>): HTMLElement {
  return render(<p>{text}</p>).container.querySelector('p')!
}

describe('refusalText', () => {
  it.each(['he', 'en'] as const)('words each refusal in %s, its fields in bdi', async (lng) => {
    await i18n.changeLanguage(lng)
    const texts = { he, en }[lng].refusals as Record<string, string>
    for (const problem of REFUSALS) {
      const line = shown(refusalText(problem))
      const expected = texts[problem.type!]
        .replaceAll('{{file}}', problem.file ?? '')
        .replace('{{month}}', problem.month ?? '')
      expect(line.textContent, problem.type).toBe(expected)
      const isolated = [...line.querySelectorAll('bdi')].map((bdi) => bdi.textContent)
      // One bdi per placeholder, so a file named twice is isolated twice.
      const placeholders = [...texts[problem.type!].matchAll(/{{(file|month)}}/g)]
      expect(isolated.sort(), problem.type).toEqual(
        placeholders.map(([, field]) => problem[field as 'file' | 'month']).sort(),
      )
    }
  })

  it('has a text for every refusal type the agent names', () => {
    const texts = Object.keys(he.refusals).filter((key) => key !== 'unknown' && key !== 'noDetail')
    expect(texts.sort()).toEqual(Object.keys(REFUSAL_FIELDS).sort())
    expect(REFUSALS.map((problem) => problem.type).sort()).toEqual(texts.sort())
  })

  it('falls back to the detail for a type it does not know', () => {
    const line = shown(refusalText(refusal('brand-new', { detail: 'odd thing' })))
    expect(line.textContent).toBe(he.refusals.unknown.replace('{{detail}}', 'odd thing'))
    expect(line.querySelector('bdi')?.textContent).toBe('odd thing')
  })

  it('names the status when there is no problem document', () => {
    expect(shown(refusalText({ status: 502 })).textContent).toBe(
      he.refusals.noDetail.replace('{{status}}', '502'),
    )
  })
})

describe('failureText', () => {
  it('words a refusal, a failed fetch and anything else, without logging', () => {
    expect(shown(failureText(new ApiProblem(refusal('bad-upload')))).textContent).toBe(
      he.refusals['bad-upload'],
    )
    const unanswered = new NetworkError('/api/statements', new TypeError('Failed to fetch'))
    expect(failureText(unanswered)).toBe(he.errors.network)
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(failureText(new Error('boom'))).toBe(he.errors.unexpected)
    expect(logged).not.toHaveBeenCalled()
  })

  it('words a TypeError thrown outside fetch as unexpected', () => {
    const bug = new TypeError("Cannot read properties of null (reading 'clientId')")
    expect(failureText(bug)).toBe(he.errors.unexpected)
    expect(isExpectedFailure(bug)).toBe(false)
    expect(isExpectedFailure(new NetworkError('/api/statements', bug))).toBe(true)
  })
})
