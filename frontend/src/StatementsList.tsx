import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { StoredFile } from './api.ts'
import { localeOf, useLanguage } from './i18n/index.ts'
import { isolated } from './i18n/rich.tsx'

interface Props {
  /** The person's statements, or null until the first list arrives. */
  statements: StoredFile[] | null
  /** Deletes the file; resolves once the delete and the refresh after it are done. */
  onDelete: (fileName: string) => Promise<void>
}

/** The Loaded statements section: a row per stored file, with its size, the time it was stored
 * and a delete button, or a hint that nothing is loaded. */
export function StatementsList({ statements, onDelete }: Props) {
  const { t } = useTranslation()
  const { language } = useLanguage()
  return (
    <section>
      <h2>{t('list.heading')}</h2>
      <table>
        <thead>
          <tr>
            <th>{t('list.file')}</th>
            <th>{t('list.size')}</th>
            <th>{t('list.modified')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {statements?.map((statement) => (
            <tr key={statement.fileName}>
              <td>
                <bdi>{statement.fileName}</bdi>
              </td>
              <td className="num">
                {t('list.sizeValue', { size: (statement.sizeBytes / 1024).toFixed(0) })}
              </td>
              <td>{new Date(statement.modified).toLocaleString(localeOf(language))}</td>
              <td className="actions">
                <DeleteButton fileName={statement.fileName} onDelete={onDelete} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {statements?.length === 0 && <p className="hint">{t('list.empty')}</p>}
    </section>
  )
}

function DeleteButton({ fileName, onDelete }: { fileName: string; onDelete: Props['onDelete'] }) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState(false)
  const label = t('list.delete', { file: fileName })

  const remove = async () => {
    if (!window.confirm(t('list.confirmDelete', { file: isolated(fileName) }))) return
    setDeleting(true)
    try {
      await onDelete(fileName)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      disabled={deleting}
      onClick={() => void remove()}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
      </svg>
    </button>
  )
}
