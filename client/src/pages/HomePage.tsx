import { Box, ExternalLink, Globe, KeyRound } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Footer, GitHubStars } from '../components/GitHub'
import { ThemeToggle } from '../components/ThemeToggle'
import { CopyButton } from '../components/ui'
import { DomainPage } from './DomainPage'
import { TransferPage } from './TransferPage'

const TOKENS_URL = 'https://vercel.com/account/settings/tokens'

const tabs = [
  {
    id: 'project',
    label: 'Project',
    Icon: Box,
    title: 'Vercel Project Transfer',
    description: 'Move a project from a team in one Vercel account to a team in another.',
    Panel: TransferPage,
  },
  {
    id: 'domain',
    label: 'Domain',
    Icon: Globe,
    title: 'Vercel Domain Transfer',
    description: 'Move a domain from one Vercel account to another, without moving a project.',
    Panel: DomainPage,
  },
]

export function HomePage() {
  const [params, setParams] = useSearchParams()
  const current = tabs.find((t) => t.id === params.get('tab')) ?? tabs[0]

  return (
    <div className="min-h-screen bg-zinc-50 transition-colors dark:bg-zinc-950">
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
        <GitHubStars />
        <ThemeToggle />
      </div>
      <div className="mx-auto max-w-2xl px-4 pt-20 pb-12">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">{current.title}</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            {current.description} Tokens stay in this browser tab's memory and are only forwarded to the Vercel API.
          </p>
          <div className="mt-4 inline-flex items-stretch overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <a
              href={TOKENS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <KeyRound className="h-4 w-4" />
              Create a Vercel token
              <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
            </a>
            <div className="flex items-center border-l border-zinc-300 px-1 dark:border-zinc-700">
              <CopyButton value={TOKENS_URL} label="Token page link" />
            </div>
          </div>
        </header>

        <div
          role="tablist"
          aria-label="What to move"
          className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={id === current.id}
              aria-controls={`panel-${id}`}
              onClick={() => setParams(id === tabs[0].id ? {} : { tab: id }, { replace: true })}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                id === current.id
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-50'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Both panels stay mounted, so switching tabs doesn't lose a claim link or a transfer in progress. */}
        {tabs.map(({ id, Panel }) => (
          <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={id !== current.id}>
            <Panel active={id === current.id} />
          </div>
        ))}
        <Footer />
      </div>
    </div>
  )
}
