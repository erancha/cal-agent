import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ApiProblem,
  deleteStatement,
  getAuthConfig,
  listStatements,
  type StoredFile,
  uploadStatement,
} from './api.ts'
import { AppHeader, type Person } from './AppHeader.tsx'
import { loadedGoogleIdentity } from './google.ts'
import { failureText, isExpectedFailure } from './i18n/failureText.tsx'
import { PROVIDER_URL } from './i18n/index.ts'
import { withData } from './i18n/rich.tsx'
import { SignInLanding } from './SignInLanding.tsx'
import { StatementsList } from './StatementsList.tsx'
import { type Status, StatusLine } from './StatusLine.tsx'
import { UploadForm } from './UploadForm.tsx'

/** The person a Google ID token names; it carries the name and the address only for the scopes
 * the button asks, and the subject always. */
function personOf(credential: string): Person {
  const payload = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  // atob yields one character per byte, and a name may be Hebrew, so the bytes are read as UTF-8.
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
  const claims = JSON.parse(new TextDecoder().decode(bytes)) as {
    name?: string
    email?: string
    sub: string
  }
  return { name: claims.name ?? claims.email ?? claims.sub, email: claims.email ?? null }
}

/**
 * The statements page: a person signs in with Google, then lists, loads and deletes their own
 * statement files.
 *
 * Core responsibilities:
 * - Asks the agent for its Google client id on start, then shows the landing page, or the folder
 *   at once when authentication is off (one shared folder, the person anonymous)
 * - Holds the person's Google ID token in memory only, sent as the bearer token of every call; an
 *   answer of 401 to a signed-in call drops it and returns to the landing page
 * - `run` makes every call, so each failure lands on the status line in the page's language
 */
export function App() {
  const { t } = useTranslation()
  // The agent's Google client id: undefined until the agent answers, null with authentication off.
  const [clientId, setClientId] = useState<string | null | undefined>(undefined)
  // The signed-in person; null while nobody is signed in.
  const [person, setPerson] = useState<Person | null>(null)
  const [statements, setStatements] = useState<StoredFile[] | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  // The signed-in person's Google ID token; null until they sign in, and again after a 401 or a
  // sign-out. It is never stored.
  const credential = useRef<string | null>(null)

  const signOut = useCallback(() => {
    credential.current = null
    setPerson(null)
    setStatements(null)
    setStatus(null)
  }, [])

  const showFailure = useCallback((error: unknown) => {
    if (!isExpectedFailure(error)) console.error('unexpected failure', error)
    setStatus({ kind: 'err', text: () => failureText(error) })
  }, [])

  /** Makes a call; a 401 to a signed-in call signs the person out, and any other failure shows
   * on the status line. Resolves to the call's result, or undefined when it failed. */
  const run = useCallback(
    async <T,>(call: (token: string | null) => Promise<T>): Promise<T | undefined> => {
      try {
        return await call(credential.current)
      } catch (error) {
        const expired = error instanceof ApiProblem && error.problem.status === 401
        if (expired && credential.current !== null) signOut()
        else showFailure(error)
        return undefined
      }
    },
    [signOut, showFailure],
  )

  const refresh = useCallback(async () => {
    const listed = await run(listStatements)
    if (listed !== undefined) setStatements(listed)
  }, [run])

  useEffect(() => {
    let current = true
    getAuthConfig().then((config) => {
      if (!current) return
      setClientId(config.clientId)
      if (config.clientId === null) void refresh()
    }, (error: unknown) => current && showFailure(error))
    return () => {
      current = false
    }
  }, [refresh, showFailure])

  const onCredential = useCallback(
    (token: string) => {
      credential.current = token
      setPerson(personOf(token))
      void refresh()
    },
    [refresh],
  )

  const load = async (file: File): Promise<boolean> => {
    setStatus({ text: () => withData('status.loading', { file: file.name }) })
    const stored = await run((token) => uploadStatement(token, file))
    if (stored === undefined) return false
    setStatus({ kind: 'ok', text: () => withData('status.loaded', { file: stored.fileName }) })
    await refresh()
    return true
  }

  const remove = async (fileName: string) => {
    const deleted = await run((token) => deleteStatement(token, fileName).then(() => true))
    if (deleted === undefined) return
    setStatus({ kind: 'ok', text: () => withData('status.deleted', { file: fileName }) })
    await refresh()
  }

  if (typeof clientId === 'string' && person === null) {
    return <SignInLanding clientId={clientId} onCredential={onCredential} />
  }
  return (
    <>
      <AppHeader
        appName={t('card.name')}
        person={person}
        onSignOut={() => {
          loadedGoogleIdentity().disableAutoSelect()
          signOut()
        }}
      />
      <main>
        <h1>{t('statements.heading')}</h1>
        <p className="lead">
          {t('statements.lead')}{' '}
          <a href={PROVIDER_URL} target="_blank" rel="noreferrer">
            {t('statements.providerLink')}
          </a>
        </p>
        {clientId === undefined ? (
          status !== null && <StatusLine status={status} />
        ) : (
          <>
            <UploadForm
              status={status}
              listed={statements === null ? null : statements.map(({ fileName }) => fileName)}
              onChoose={() => setStatus(null)}
              onLoad={load}
            />
            <StatementsList statements={statements} onDelete={remove} />
          </>
        )}
      </main>
    </>
  )
}
