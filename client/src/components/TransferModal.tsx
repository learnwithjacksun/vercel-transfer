import { ExternalLink, PartyPopper } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { celebrate } from '../lib/confetti'
import { buttonClass } from '../lib/styles'
import { Modal, Step } from './Modal'
import { Button, Spinner } from './ui'

type Props = {
  open: boolean
  onClose: () => void
  project: string
  destinationName: string
  projectUrl: string
  done: boolean
  error?: string
}

function formatElapsed(s: number) {
  const m = Math.floor(s / 60)
  return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`
}

function useElapsed(running: boolean) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!running) return
    const start = Date.now()
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(id)
  }, [running])
  return seconds
}

export function TransferModal({ open, onClose, project, destinationName, projectUrl, done, error }: Props) {
  const elapsed = useElapsed(open && !done)
  const celebrated = useRef(false)

  useEffect(() => {
    if (!done) celebrated.current = false
    else if (open && !celebrated.current) {
      celebrated.current = true
      celebrate()
    }
  }, [done, open])

  return (
    <Modal open={open} onClose={onClose} closeLabel={done ? 'Close' : 'Hide progress'} labelledBy="transfer-modal-title">
      <div className="mb-5 flex flex-col items-center text-center">
        <div
          className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
            done
              ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
              : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
          }`}
        >
          {done ? <PartyPopper className="h-6 w-6" /> : <Spinner />}
        </div>
        <h2 id="transfer-modal-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          {done ? 'Transfer complete' : 'Transferring project'}
        </h2>
        <p className="mt-1 text-sm break-all text-zinc-600 dark:text-zinc-400">
          <strong className="text-zinc-900 dark:text-zinc-100">{project}</strong>
          {done ? ' is now in ' : ' → '}
          <strong className="text-zinc-900 dark:text-zinc-100">{destinationName}</strong>
        </p>
      </div>

      <ol className="space-y-3 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-950">
        <Step state="done">Transfer request created</Step>
        <Step state="done">Accepted by destination</Step>
        <Step state={done ? 'done' : 'active'}>
          {done ? 'Project moved' : `Moving project… ${formatElapsed(elapsed)}`}
        </Step>
      </ol>

      {!done && (
        <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
          This usually takes 10 seconds to 10 minutes. You can hide this window; the transfer keeps running on Vercel.
        </p>
      )}
      {error && <p className="mt-3 text-center text-xs text-red-600 dark:text-red-400">{error}</p>}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
          {done ? 'Close' : 'Hide'}
        </Button>
        {done && (
          <a href={projectUrl} target="_blank" rel="noreferrer" className={`${buttonClass()} flex-1`}>
            Open in Vercel <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </Modal>
  )
}
