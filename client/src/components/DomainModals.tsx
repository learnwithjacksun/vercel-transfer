import { AlertTriangle, ExternalLink, Globe, Mail, PartyPopper } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useDomainAliases, type MoveWatch } from '../hooks/vercel'
import { celebrate } from '../lib/confetti'
import { buttonClass } from '../lib/styles'
import { Modal, Step } from './Modal'
import { Button, Input, Spinner } from './ui'

export type MovePlan = {
  token: string
  teamId: string
  domain: string
  /** What is sent to Vercel: a team or user id when we know it, otherwise what the user typed. */
  destination: string
  destinationName: string
  /** Whether the source account is in the destination team, which decides if the move is instant. */
  member: boolean
  watch: MoveWatch
  domainsUrl?: string
}

const strong = 'text-zinc-900 dark:text-zinc-100'

function Notice({ tone, children }: { tone: 'red' | 'amber' | 'neutral'; children: ReactNode }) {
  const tones = {
    red: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200',
    amber: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200',
    neutral: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300',
  }
  return <div className={`rounded-lg border p-3 text-xs ${tones[tone]}`}>{children}</div>
}

function NameList({ names }: { names: string[] }) {
  return (
    <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto font-mono">
      {names.map((name) => (
        <li key={name} className="break-all">
          {name}
        </li>
      ))}
    </ul>
  )
}

function AliasReview({ aliases }: { aliases: ReturnType<typeof useDomainAliases> }) {
  if (aliases.isPending) {
    return (
      <Notice tone="neutral">
        <span className="flex items-center gap-2">
          <Spinner /> Checking which aliases will be affected…
        </span>
      </Notice>
    )
  }
  if (aliases.error) {
    return (
      <Notice tone="amber">
        Couldn't check this domain's aliases: {aliases.error.message}. Any alias on it that isn't a project domain will
        be removed by the move.
      </Notice>
    )
  }
  const { removed, kept, complete } = aliases.data
  return (
    <>
      {removed.length > 0 ? (
        <Notice tone="red">
          <p className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {removed.length === 1 ? '1 alias' : `${removed.length} aliases`} will be removed immediately
          </p>
          <NameList names={removed} />
        </Notice>
      ) : (
        <Notice tone="neutral">{complete ? 'No aliases will be removed.' : 'No aliases found to remove.'}</Notice>
      )}
      {kept.length > 0 && (
        <Notice tone="neutral">
          <p className="font-medium">These are project domains, so they stay on their current projects:</p>
          <NameList names={kept} />
        </Notice>
      )}
      {!complete && (
        <Notice tone="amber">This team has too many aliases to check them all, so more could be removed.</Notice>
      )}
    </>
  )
}

export function ReviewMoveModal({
  plan,
  open,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  plan: MovePlan
  open: boolean
  busy: boolean
  error?: string
  onClose: () => void
  onConfirm: () => void
}) {
  const [typed, setTyped] = useState('')
  const aliases = useDomainAliases(plan.token, plan.teamId, open ? plan.domain : null)
  const confirmed = typed.trim().toLowerCase() === plan.domain.toLowerCase()
  const ready = confirmed && !busy && !aliases.isFetching

  return (
    <Modal open={open} onClose={onClose} labelledBy="review-move-title">
      <div className="mb-5 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
          <Globe className="h-6 w-6" />
        </div>
        <h2 id="review-move-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Move domain
        </h2>
        <p className="mt-1 text-sm break-all text-zinc-600 dark:text-zinc-400">
          <strong className={strong}>{plan.domain}</strong>
          {' → '}
          <strong className={strong}>{plan.destinationName}</strong>
        </p>
      </div>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onConfirm()
        }}
      >
        <Notice tone={plan.member ? 'neutral' : 'amber'}>
          {plan.member
            ? "You're a member of the destination, so the domain moves immediately."
            : "You don't appear to be a member of the destination, so Vercel will email them. They have 24 hours to accept."}
        </Notice>
        <AliasReview aliases={aliases} />

        <label className="block pt-1">
          <span className="mb-1 block text-sm text-zinc-700 dark:text-zinc-300">
            Type <strong className={`${strong} break-all`}>{plan.domain}</strong> to confirm
          </span>
          <Input
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={typed}
            disabled={busy}
            onChange={(e) => setTyped(e.target.value)}
          />
        </label>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={!ready} className="flex-1">
            {busy && <Spinner />}
            {busy ? 'Moving…' : 'Move domain'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function MoveStatusModal({
  plan,
  open,
  done,
  error,
  onClose,
}: {
  plan: MovePlan
  open: boolean
  done: boolean
  error?: string
  onClose: () => void
}) {
  const celebrated = useRef(false)

  useEffect(() => {
    if (!done) celebrated.current = false
    else if (open && !celebrated.current) {
      celebrated.current = true
      celebrate()
    }
  }, [done, open])

  return (
    <Modal open={open} onClose={onClose} closeLabel={done ? 'Close' : 'Hide'} labelledBy="move-status-title">
      <div className="mb-5 flex flex-col items-center text-center">
        <div
          className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
            done
              ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
          }`}
        >
          {done ? <PartyPopper className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
        </div>
        <h2 id="move-status-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          {done ? 'Domain moved' : 'Waiting for them to accept'}
        </h2>
        <p className="mt-1 text-sm break-all text-zinc-600 dark:text-zinc-400">
          <strong className={strong}>{plan.domain}</strong>
          {done ? ' is now in ' : ' → '}
          <strong className={strong}>{plan.destinationName}</strong>
        </p>
      </div>

      <ol className="space-y-3 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-950">
        <Step state="done">Move request sent</Step>
        <Step state={done ? 'done' : 'active'}>{done ? 'Domain moved' : 'Waiting for the destination to accept'}</Step>
      </ol>

      <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
        {done
          ? 'Add the domain to a project in the destination account to serve it from there.'
          : 'Vercel emailed the destination a link to approve the move. It expires in 24 hours. This page checks every 10 seconds while it stays open.'}
      </p>
      {!done && error && (
        <p className="mt-3 text-center text-xs text-red-600 dark:text-red-400">Couldn't check the status: {error}</p>
      )}

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
          {done ? 'Close' : 'Hide'}
        </Button>
        {done && plan.domainsUrl && (
          <a href={plan.domainsUrl} target="_blank" rel="noreferrer" className={`${buttonClass()} flex-1`}>
            Open in Vercel <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </Modal>
  )
}
