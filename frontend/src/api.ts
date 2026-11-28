/**
 * The card agent's statements API, as the page calls it.
 *
 * Core building blocks:
 * - `getAuthConfig`: the Google client id the page signs in with, or null with authentication off
 * - `listStatements`, `uploadStatement`, `deleteStatement`: the person's statement files, each
 *   call carrying the Google ID token as its bearer token when there is one
 * - `ApiProblem`: any answer that is not a success, holding its problem document, or only its
 *   status when the answer is no problem document; a refusal of a known type that lacks a field
 *   its type names is a broken answer, raised as a plain error
 * - `NetworkError`: a call that got no answer at all, because fetch itself rejected
 */
const API = '/api/statements'
const AUTH_CONFIG = '/api/auth/config'

/** A refusal as the agent answers it (RFC 9457). `type` names the refusal; `file` and `month`
 * are present for the refusal types that name them. */
export interface Problem {
  type?: string
  title?: string
  status: number
  detail?: string
  file?: string
  month?: string
}

export interface StoredFile {
  fileName: string
  sizeBytes: number
  /** ISO 8601 date and time. */
  modified: string
}

export class ApiProblem extends Error {
  readonly problem: Problem

  constructor(problem: Problem) {
    super(problem.detail ?? `HTTP ${problem.status}`)
    this.problem = problem
  }
}

/** The call never got an answer, as when the agent cannot be reached; the rejection of fetch is
 * kept as the cause. */
export class NetworkError extends Error {
  constructor(url: string, cause: unknown) {
    super(`no answer from ${url}`, { cause })
  }
}

/** The fields of the problem document that each refusal type carries; the page words a refusal
 * by its type with these fields, and words any other type by its detail. */
export const REFUSAL_FIELDS: Readonly<Record<string, readonly ('file' | 'month')[]>> = {
  'not-a-pdf': ['file'],
  'unreadable-statement': ['file'],
  'month-covered': ['month', 'file'],
  'folder-unusable': ['file'],
  'no-such-statement': ['file'],
  'file-too-large': [],
  'bad-upload': [],
  'not-signed-in': [],
}

async function problemOf(response: Response): Promise<Problem> {
  const contentType = response.headers.get('Content-Type')
  if (contentType === null || !contentType.includes('json')) return { status: response.status }
  const problem = (await response.json()) as Problem
  const fields = problem.type === undefined ? [] : (REFUSAL_FIELDS[problem.type] ?? [])
  for (const field of fields) {
    if (problem[field] === undefined) throw new Error(`the ${problem.type} refusal has no ${field}`)
  }
  return problem
}

/** The answer when it is a success; otherwise its refusal, raised. */
async function checked(response: Response): Promise<Response> {
  if (!response.ok) throw new ApiProblem(await problemOf(response))
  return response
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (error) {
    throw new NetworkError(url, error)
  }
}

function headers(credential: string | null): Record<string, string> {
  return credential === null ? {} : { Authorization: `Bearer ${credential}` }
}

export async function getAuthConfig(): Promise<{ clientId: string | null }> {
  return (await checked(await request(AUTH_CONFIG))).json()
}

export async function listStatements(credential: string | null): Promise<StoredFile[]> {
  return (await checked(await request(API, { headers: headers(credential) }))).json()
}

export async function uploadStatement(credential: string | null, file: File): Promise<StoredFile> {
  const form = new FormData()
  form.append('file', file)
  const response = await request(API, { method: 'POST', body: form, headers: headers(credential) })
  return (await checked(response)).json()
}

export async function deleteStatement(credential: string | null, fileName: string): Promise<void> {
  const url = `${API}/${encodeURIComponent(fileName)}`
  await checked(await request(url, { method: 'DELETE', headers: headers(credential) }))
}
