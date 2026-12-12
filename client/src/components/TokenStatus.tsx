import type { UseQueryResult } from '@tanstack/react-query'
import type { User } from '../hooks/vercel'
import { Spinner } from './ui'

export function TokenStatus({ me }: { me: UseQueryResult<User> }) {
  if (me.fetchStatus === 'idle' && !me.data && !me.error) return null
  if (me.isFetching) {
    return (
      <p className="flex items-center gap-2 text-xs text-zinc-500">
        <Spinner /> Checking token…
      </p>
    )
  }
  if (me.error) return <p className="text-xs text-red-600">{me.error.message}</p>
  if (me.data) {
    return (
      <p className="text-xs text-emerald-700">
        Connected as <strong>{me.data.username}</strong> ({me.data.email})
      </p>
    )
  }
  return null
}
