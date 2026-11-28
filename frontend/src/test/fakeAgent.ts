import { vi } from 'vitest'
import type { Problem, StoredFile } from '../api.ts'

export interface Request {
  method: string
  path: string
  authorization: string | null
}

export function problemResponse(problem: Problem): Response {
  return new Response(JSON.stringify(problem), {
    status: problem.status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/**
 * Stand-in for the card agent's statements API, installed as the global fetch: it keeps one
 * folder of statements, files an upload under `uploadAs`, and answers a route with a response
 * queued by `answerNext` once, in place of its own handling.
 */
export class FakeAgent {
  clientId: string | null = 'card-test-client'
  statements: StoredFile[] = []
  uploadAs = '2026-10.pdf'
  readonly requests: Request[] = []
  private readonly queued = new Map<string, Response | Error>()

  readonly fetch = vi.fn(async (input: string, init: RequestInit = {}): Promise<Response> => {
    const method = init.method ?? 'GET'
    const path = input
    const authorization = new Headers(init.headers).get('Authorization')
    this.requests.push({ method, path, authorization })
    const route = `${method} ${path}`
    const queued = this.queued.get(route)
    if (queued !== undefined) {
      this.queued.delete(route)
      if (queued instanceof Error) throw queued
      return queued
    }
    return this.handle(method, path, init)
  })

  /** Answers the next request to `route` (`METHOD /path`) with `answer`, or rejects with it. */
  answerNext(route: string, answer: Response | Error) {
    this.queued.set(route, answer)
  }

  install(): this {
    vi.stubGlobal('fetch', this.fetch)
    return this
  }

  private handle(method: string, path: string, init: RequestInit): Response {
    if (method === 'GET' && path === '/api/auth/config') return json({ clientId: this.clientId })
    if (method === 'GET' && path === '/api/statements') return json(this.statements)
    if (method === 'POST' && path === '/api/statements') {
      const file = (init.body as FormData).get('file') as File
      const stored = {
        fileName: this.uploadAs,
        sizeBytes: file.size,
        modified: '2026-10-14T09:00:00Z',
      }
      this.statements = [...this.statements, stored]
      return json(stored, 201)
    }
    const deleted = /^\/api\/statements\/(.+)$/.exec(path)
    if (method === 'DELETE' && deleted !== null) {
      const name = decodeURIComponent(deleted[1])
      this.statements = this.statements.filter((s) => s.fileName !== name)
      return new Response(null, { status: 204 })
    }
    throw new Error(`the fake agent has no route ${method} ${path}`)
  }
}
