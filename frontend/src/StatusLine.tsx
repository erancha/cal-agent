import type { ReactNode } from 'react'

/** A message on the status line. Its text is rendered when shown, so it follows a language
 * switch. */
export interface Status {
  /** Absent for a message about a call still running. */
  kind?: 'ok' | 'err'
  text: () => ReactNode
}

/** The line under the upload that reports the last load or delete: green when it worked, red
 * when it failed. It keeps its height while empty, so the page does not jump. */
export function StatusLine({ status }: { status: Status | null }) {
  return (
    <p id="status" role="status" className={status?.kind}>
      {status?.text()}
    </p>
  )
}
