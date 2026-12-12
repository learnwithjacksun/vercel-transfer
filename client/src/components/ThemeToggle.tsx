import { Moon, Sun } from 'lucide-react'
import { Toaster } from 'sonner'
import { useTheme } from '../store/theme'
import { glass } from './ui'

export function ThemedToaster() {
  const theme = useTheme((s) => s.theme)
  return <Toaster theme={theme} />
}

export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg text-zinc-700 dark:text-zinc-200 ${glass}`}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}
