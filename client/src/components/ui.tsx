import { Check, ClipboardPaste, Copy, Eye, EyeOff } from 'lucide-react'
import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'
import { toast } from 'sonner'

export const glass =
  'border border-white/60 bg-white/50 shadow-lg shadow-zinc-900/5 backdrop-blur-md backdrop-saturate-150 transition-colors hover:bg-white/70 dark:border-white/10 dark:bg-zinc-900/40 dark:shadow-black/30 dark:hover:bg-zinc-800/60'

export function Card({ title, step, children }: { title: string; step: number; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">
          {step}
        </span>
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: ReactNode
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">{hint}</span>
      ) : null}
    </label>
  )
}

const control =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:bg-zinc-100 disabled:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-100/10 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500'

export function Input({ ref, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={`${control} ${className}`} {...props} />
}

const iconButton =
  'rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

export function CopyButton({ value, label = 'Copy', className = '' }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success(`${label === 'Copy' ? 'Copied' : label + ' copied'}`)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy to clipboard')
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      disabled={!value}
      title={label}
      aria-label={label}
      className={`${iconButton} disabled:pointer-events-none disabled:opacity-40 ${className}`}
    >
      {copied ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-4 w-4" />}
    </button>
  )
}

function PasteButton({ label, onPaste }: { label: string; onPaste: (text: string) => void }) {
  const [pasted, setPasted] = useState(false)
  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim()
      if (!text) return toast.error('Clipboard is empty')
      onPaste(text)
      setPasted(true)
      toast.success(`${label} pasted`)
      setTimeout(() => setPasted(false), 1500)
    } catch {
      toast.error('Clipboard access was blocked. Paste with Ctrl+V instead.')
    }
  }
  return (
    <button type="button" onClick={paste} title="Paste" aria-label={`Paste ${label.toLowerCase()}`} className={iconButton}>
      {pasted ? <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <ClipboardPaste className="h-4 w-4" />}
    </button>
  )
}

export function SecretInput({
  value,
  onChange,
  label = 'Token',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
  label?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-20 font-mono"
      />
      <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          title={visible ? 'Hide' : 'Show'}
          aria-label={visible ? 'Hide token' : 'Show token'}
          aria-pressed={visible}
          className={iconButton}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
        <PasteButton label={label} onPaste={onChange} />
      </div>
    </div>
  )
}

export function Select({ ref, className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  return <select ref={ref} className={`${control} ${className}`} {...props} />
}

export function Button({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  )
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
}
