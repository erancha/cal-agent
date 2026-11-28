import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type Status, StatusLine } from './StatusLine.tsx'

interface Props {
  status: Status | null
  /** A file was chosen, which clears the status line. */
  onChoose: () => void
  /** Loads the file; resolves true once it is stored, so the form lets go of it. */
  onLoad: (file: File) => Promise<boolean>
}

/** The Load a statement section: a PDF file picker, the Load button, offered once a file is
 * chosen and while no load runs, and the status line under them. */
export function UploadForm({ status, onChoose, onLoad }: Props) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [chosen, setChosen] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)

  const load = async (file: File) => {
    setLoading(true)
    try {
      if (await onLoad(file)) {
        input.current!.value = ''
        setChosen(null)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <section>
      <h2>{t('upload.heading')}</h2>
      <label htmlFor="file">{t('upload.label')}</label>
      <input
        ref={input}
        id="file"
        type="file"
        accept="application/pdf,.pdf"
        onChange={(event) => {
          onChoose()
          setChosen(event.target.files?.[0] ?? null)
        }}
      />
      <div className="row">
        <button
          type="button"
          disabled={chosen === null || loading}
          onClick={() => void load(chosen!)}
        >
          {t('upload.button')}
        </button>
      </div>
      <StatusLine status={status} />
    </section>
  )
}
