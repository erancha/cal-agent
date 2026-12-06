import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type Status, StatusLine } from './StatusLine.tsx'

/** Seconds between choosing a file that is not listed yet and loading it without a click. */
export const AUTO_LOAD_SECONDS = 10

interface Props {
  status: Status | null
  /** The listed file names; null until the folder is first listed. */
  listed: readonly string[] | null
  /** A file was chosen, which clears the status line. */
  onChoose: () => void
  /** Loads the file; resolves true once it is stored, so the form lets go of it. */
  onLoad: (file: File) => Promise<boolean>
}

/** The Load a statement section: a PDF file picker, the Load button, offered once a file is
 * chosen and while no load runs, and the status line under them. A chosen file whose name is not
 * listed loads by itself after a countdown shown on the button; opening the picker again or
 * clicking Load stops the countdown. */
export function UploadForm({ status, listed, onChoose, onLoad }: Props) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [chosen, setChosen] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  // Seconds left before the chosen file loads by itself; null when no countdown runs.
  const [countdown, setCountdown] = useState<number | null>(null)
  const ticker = useRef<number | undefined>(undefined)

  const stopCountdown = () => {
    clearInterval(ticker.current)
    setCountdown(null)
  }

  useEffect(() => () => clearInterval(ticker.current), [])

  const load = async (file: File) => {
    stopCountdown()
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

  const startCountdown = (file: File) => {
    let left = AUTO_LOAD_SECONDS
    setCountdown(left)
    ticker.current = window.setInterval(() => {
      left -= 1
      if (left > 0) setCountdown(left)
      else void load(file)
    }, 1000)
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
        onClick={stopCountdown}
        onChange={(event) => {
          stopCountdown()
          onChoose()
          const file = event.target.files?.[0] ?? null
          setChosen(file)
          if (file !== null && listed !== null && !listed.includes(file.name)) startCountdown(file)
        }}
      />
      <div className="row">
        <button
          type="button"
          disabled={chosen === null || loading}
          onClick={() => void load(chosen!)}
        >
          {countdown === null
            ? t('upload.button')
            : t('upload.buttonCountdown', { seconds: countdown })}
        </button>
      </div>
      <StatusLine status={status} />
    </section>
  )
}
