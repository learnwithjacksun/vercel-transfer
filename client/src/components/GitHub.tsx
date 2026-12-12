import { useQuery } from '@tanstack/react-query'
import { glass } from './ui'

const REPO = import.meta.env.VITE_GITHUB_REPO?.trim() || ''
const OWNER = REPO.split('/')[0] || ''

function GitHubIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`fill-current ${className}`}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n))

export function GitHubStars() {
  const { data: stars } = useQuery({
    queryKey: ['github-stars', REPO],
    queryFn: async () => {
      const res = await fetch(`https://api.github.com/repos/${REPO}`)
      if (!res.ok) throw new Error('GitHub request failed')
      const data = (await res.json()) as { stargazers_count: number }
      return data.stargazers_count
    },
    enabled: Boolean(REPO),
    staleTime: 10 * 60 * 1000,
    retry: false,
  })

  if (!REPO) return null

  return (
    <a
      href={`https://github.com/${REPO}`}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex shrink-0 items-center overflow-hidden rounded-lg text-sm font-medium text-zinc-800 dark:text-zinc-200 ${glass}`}
      aria-label={`Star ${REPO} on GitHub`}
    >
      <span className="flex items-center gap-1.5 px-3 py-1.5">
        <GitHubIcon className="h-4 w-4" />
        Star
      </span>
      {stars !== undefined && (
        <span className="flex items-center gap-1 border-l border-zinc-900/10 bg-white/30 px-3 py-1.5 tabular-nums dark:border-white/10 dark:bg-white/5">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-amber-400">
            <path d="M8 .25a.75.75 0 01.67.42l1.88 3.81 4.2.61a.75.75 0 01.42 1.28l-3.04 2.96.72 4.19a.75.75 0 01-1.09.79L8 12.33l-3.76 1.98a.75.75 0 01-1.09-.79l.72-4.19L.83 6.37a.75.75 0 01.42-1.28l4.2-.61L7.33.67A.75.75 0 018 .25z" />
          </svg>
          {formatCount(stars)}
        </span>
      )}
    </a>
  )
}

export function Footer() {
  return (
    <footer className="mt-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
      Created by{' '}
      {OWNER ? (
        <a
          href={`https://github.com/${OWNER}`}
          target="_blank"
          rel="noreferrer"
          className="text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          Gift Jacksun
        </a>
      ) : (
        <span className="text-zinc-500 dark:text-zinc-400">Gift Jacksun</span>
      )}
    </footer>
  )
}
