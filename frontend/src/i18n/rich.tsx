/**
 * Locale text turned into React nodes, for the two things a plain translated string cannot carry.
 *
 * Core building blocks:
 * - `withBold`: fixed page text with its spans in double asterisks set in bold
 * - `withData`: a translated sentence with each value it names isolated in a bdi element
 * - `isolated`: a value isolated by Unicode marks, for plain text that takes no element
 */
import { Fragment, type ReactNode } from 'react'
import { i18n } from './index.ts'

/** A span wrapped in double asterisks, as Markdown marks bold. */
const BOLD = /\*\*(.+?)\*\*/gs

/** A line of fixed page text with its **marked** spans in bold; nothing else is read. */
export function withBold(text: string): ReactNode[] {
  // split puts each captured span at an odd index, between the plain runs around it.
  return text
    .split(BOLD)
    .map((part, index) =>
      index % 2 === 0 ? (
        <Fragment key={index}>{part}</Fragment>
      ) : (
        <strong key={index}>{part}</strong>
      ),
    )
}

// Stands in for a value while the text is translated; the invisible separator cannot occur in a
// locale file, so splitting on it finds exactly the values.
const MARK = '⁣'

/**
 * The text of `key` with each value (a file name, a month, an address) in a bdi element, so a
 * Latin file name in a Hebrew sentence, or a Hebrew one in an English sentence, keeps its own
 * direction without reordering the words around it. The values are rendered as text, never
 * parsed.
 */
export function withData(key: string, values: Record<string, string>): ReactNode[] {
  const names = Object.keys(values)
  const marked = Object.fromEntries(names.map((name, index) => [name, `${MARK}${index}${MARK}`]))
  // split puts each value's index at an odd position, between the text runs around it.
  return i18n
    .t(key, marked)
    .split(MARK)
    .map((part, index) =>
      index % 2 === 0 ? (
        <Fragment key={index}>{part}</Fragment>
      ) : (
        <bdi key={index}>{values[names[Number(part)]]}</bdi>
      ),
    )
}

/** A value isolated for plain text, where no element can be used: a dialog's message. */
export function isolated(value: string): string {
  return `⁨${value}⁩`
}
