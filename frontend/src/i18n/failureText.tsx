/**
 * The page's wording of a failed call: a refusal by its stable type, in the current language.
 *
 * Core responsibilities:
 * - `refusalText` words a problem document by `refusals.<type>`, its file and month in bdi; a
 *   type without a translation shows `refusals.unknown` with the agent's own detail
 * - `failureText` words a caught error: a refusal by `refusalText`, a `NetworkError` as
 *   `errors.network`, anything else as `errors.unexpected`; `isExpectedFailure` tells the two
 *   apart, so a caller logs an unexpected error once, not on every render
 */
import type { ReactNode } from 'react'
import { ApiProblem, NetworkError, REFUSAL_FIELDS, type Problem } from '../api.ts'
import { i18n } from './index.ts'
import { withData } from './rich.tsx'

export function refusalText(problem: Problem): ReactNode {
  const { type, detail } = problem
  const fields = type === undefined ? undefined : REFUSAL_FIELDS[type]
  if (fields === undefined) {
    if (detail === undefined) return i18n.t('refusals.noDetail', { status: problem.status })
    return withData('refusals.unknown', { detail })
  }
  // api.ts admits a refusal of a known type only with every field its type names.
  const values = Object.fromEntries(fields.map((field) => [field, problem[field]!]))
  return withData(`refusals.${type}`, values)
}

/** A refusal, or a call that got no answer because the agent cannot be reached. */
export function isExpectedFailure(error: unknown): boolean {
  return error instanceof ApiProblem || error instanceof NetworkError
}

export function failureText(error: unknown): ReactNode {
  if (error instanceof ApiProblem) return refusalText(error.problem)
  if (error instanceof NetworkError) return i18n.t('errors.network')
  return i18n.t('errors.unexpected')
}
