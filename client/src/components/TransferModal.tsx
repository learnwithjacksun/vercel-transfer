import confetti from 'canvas-confetti'
import { Check, ExternalLink, PartyPopper, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { buttonClass } from '../lib/styles'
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

function celebrate() {
  const defaults = { disableForReducedMotion: true, zIndex: 100, ticks: 250 }
  confetti({ ...defaults, particleCount: 120, spread: 80, origin: { y: 0.6 } })
  setTimeout(() => confetti({ ...defaults, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 200)
  setTimeout(() => confetti({ ...defaults, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 200)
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

function Step({ state, children }: { state: 'done' | 'active' | 'pending'; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          state === 'done'
            ? 'bg-emerald-500 text-white'
            : state === 'active'
              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
              : 'border border-zinc-300 dark:border-zinc-700'
        }`}
      >
        {state === 'done' ? <Check className="h-3.5 w-3.5" /> : state === 'active' ? <Spinner /> : null}
      </span>
      <span className={state === 'pending' ? 'text-zinc-400 dark:text-zinc-500' : 'text-zinc-800 dark:text-zinc-200'}>
        {children}
      </span>
    </li>
  )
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

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-60 flex items-end justify-center bg-zinc-950/50 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={done ? 'Close' : 'Hide progress'}
          className="absolute top-4 right-4 rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="h-4 w-4" />
        </button>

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
      </div>
    </div>
  )
}
