import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiProblem,
  NetworkError,
  deleteStatement,
  getAuthConfig,
  listStatements,
  uploadStatement,
} from './api.ts'
import { FakeAgent, problemResponse } from './test/fakeAgent.ts'

let agent: FakeAgent

beforeEach(() => {
  agent = new FakeAgent().install()
})
afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('reads the client id, or null with authentication off', async () => {
    expect(await getAuthConfig()).toEqual({ clientId: 'card-test-client' })
    agent.clientId = null
    expect(await getAuthConfig()).toEqual({ clientId: null })
  })

  it('raises a NetworkError, keeping the cause, when fetch itself rejects', async () => {
    const refused = new TypeError('Failed to fetch')
    agent.answerNext('GET /api/statements', refused)
    const error = await listStatements(null).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(NetworkError)
    expect(error).toMatchObject({ cause: refused })
  })

  it('sends the credential as the bearer token, and none without one', async () => {
    await listStatements('token')
    await listStatements(null)
    expect(agent.requests.map((r) => r.authorization)).toEqual(['Bearer token', null])
  })

  it('uploads the file in the multipart part named file', async () => {
    const stored = await uploadStatement('token', new File(['%PDF'], 'a.pdf'))
    expect(stored.fileName).toBe('2026-10.pdf')
    const body = agent.fetch.mock.calls[0][1]?.body as FormData
    expect((body.get('file') as File).name).toBe('a.pdf')
  })

  it('deletes by the encoded file name', async () => {
    await deleteStatement('token', 'דצמבר 1.pdf')
    expect(agent.requests[0]).toMatchObject({
      method: 'DELETE',
      path: `/api/statements/${encodeURIComponent('דצמבר 1.pdf')}`,
    })
  })

  it('raises a refusal with its problem document', async () => {
    const problem = {
      type: 'month-covered', title: 'Bad Request', status: 400, detail: 'x', month: '2026-10',
      file: '2026-10.pdf',
    }
    agent.answerNext('POST /api/statements', problemResponse(problem))
    await expect(uploadStatement(null, new File([''], 'a.pdf'))).rejects.toEqual(
      new ApiProblem(problem),
    )
  })

  it('raises a known refusal type without a field it names as a broken answer', async () => {
    const problem = {
      type: 'month-covered', title: 'Bad Request', status: 400, detail: 'x', file: '2026-10.pdf',
    }
    agent.answerNext('POST /api/statements', problemResponse(problem))
    const failure = await uploadStatement(null, new File([''], 'a.pdf')).catch((e: unknown) => e)
    expect(failure).not.toBeInstanceOf(ApiProblem)
    expect((failure as Error).message).toMatch(/month-covered refusal has no month/)
  })

  it('raises a refusal with only the status when the answer is no problem document', async () => {
    agent.answerNext('GET /api/statements', new Response('<html>', { status: 502 }))
    const refusal = await listStatements(null).catch((e: unknown) => e)
    expect(refusal).toBeInstanceOf(ApiProblem)
    expect((refusal as ApiProblem).problem).toEqual({ status: 502 })
  })
})
