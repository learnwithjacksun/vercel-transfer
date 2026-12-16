import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Mail } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { MoveStatusModal, type MovePlan, ReviewMoveModal } from '../components/DomainModals'
import { TokenStatus } from '../components/TokenStatus'
import { Button, Card, Field, Input, SecretInput, Select } from '../components/ui'
import { type Team, useDomains, useMe, useMoveAccepted, useMoveDomain, useTeams } from '../hooks/vercel'
import { useTokens } from '../store/tokens'

const schema = z.object({
  sourceTeamId: z.string(),
  domain: z.string().min(1, 'Pick a domain to move'),
  destId: z.string(),
  destination: z.string(),
})

type FormValues = z.infer<typeof schema>

let lastId = 0
const nextId = () => ++lastId

export function DomainPage({ active }: { active: boolean }) {
  const { sourceToken, destToken, setSourceToken, setDestToken } = useTokens()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [review, setReview] = useState<{ id: number; plan: MovePlan } | null>(null)
  const [move, setMove] = useState<{ plan: MovePlan; moved: boolean } | null>(null)
  const [statusOpen, setStatusOpen] = useState(false)
  const closeStatus = useCallback(() => setStatusOpen(false), [])

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { sourceTeamId: '', domain: '', destId: '', destination: '' },
  })
  const sourceTeamId = useWatch({ control, name: 'sourceTeamId' })
  const selectedDomain = useWatch({ control, name: 'domain' })

  const sourceMe = useMe(sourceToken)
  const sourceTeams = useTeams(sourceToken)
  const domains = useDomains(sourceMe.data ? sourceToken : '', sourceTeamId)
  const destMe = useMe(destToken)
  const destTeams = useTeams(destToken)

  const moveDomain = useMoveDomain()
  const { reset: resetMove, isPending: moving } = moveDomain
  const status = useMoveAccepted(move && !move.moved ? move.plan.watch : null)
  const done = Boolean(move && (move.moved || status.accepted))

  const closeReview = useCallback(() => {
    if (!moving) setReview(null)
  }, [moving])

  // The selected domain stays in the list even if the search would hide it.
  const term = search.trim().toLowerCase()
  const options = domains.data?.filter((d) => d.name.includes(term) || d.name === selectedDomain)

  const onSubmit = (v: FormValues) => {
    const me = sourceMe.data
    if (!me) return toast.error('Connect a valid source token first')
    if (!domains.data?.some((d) => d.name === v.domain)) return setError('domain', { message: 'Pick a domain to move' })

    let team: Team | undefined
    let destination: string
    let destinationName: string
    let member: boolean

    if (destToken) {
      if (!destMe.data) return toast.error('The destination token is not valid')
      team = destTeams.data?.find((t) => t.id === v.destId)
      const personal = !team && v.destId === destMe.data.id
      if (!team && !personal) return setError('destId', { message: 'Pick where to move the domain' })
      destination = v.destId
      destinationName = team ? team.name : destMe.data.username
      member = team ? Boolean(sourceTeams.data?.some((t) => t.id === v.destId)) : v.destId === me.id
    } else {
      const typed = v.destination.trim()
      if (!typed) return setError('destination', { message: 'Enter a team slug, username or email' })
      team = sourceTeams.data?.find((t) => t.id === typed || t.slug === typed)
      const self = [me.id, me.username, me.email].includes(typed)
      destination = team?.id ?? (self ? me.id : typed)
      destinationName = team?.name ?? typed
      member = Boolean(team) || self
    }

    const field = destToken ? 'destId' : 'destination'
    if (destination === me.id && me.version === 'northstar') {
      return setError(field, { message: "Vercel doesn't allow moving a domain to this user account. Pick a team." })
    }
    if (destination === (v.sourceTeamId || me.id)) return setError(field, { message: 'The domain is already there' })

    const id = nextId()
    resetMove()
    setReview({
      id,
      plan: {
        token: sourceToken,
        teamId: v.sourceTeamId,
        domain: v.domain,
        destination,
        destinationName,
        member,
        domainsUrl: team ? `https://vercel.com/${team.slug}/~/domains` : undefined,
        // With a destination token we can watch for the domain arriving. Without one, we watch for it leaving.
        watch: destToken
          ? { id, token: destToken, teamId: team?.id ?? '', domain: v.domain, until: 'present' }
          : { id, token: sourceToken, teamId: v.sourceTeamId, domain: v.domain, until: 'absent' },
      },
    })
  }

  const confirmMove = async () => {
    if (!review) return
    const { plan } = review
    try {
      const { moved } = await moveDomain.mutateAsync({
        token: plan.token,
        teamId: plan.teamId,
        domain: plan.domain,
        destination: plan.destination,
      })
      setReview(null)
      setMove({ plan, moved })
      setStatusOpen(true)
      setValue('domain', '')
      queryClient.invalidateQueries({ queryKey: ['domains', plan.token, plan.teamId] })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card step={1} title="Source">
          <Field label="Source account token" hint="You must be able to manage domains in the source team.">
            <SecretInput
              placeholder="Paste a Vercel access token"
              value={sourceToken}
              onChange={setSourceToken}
              label="Source token"
            />
          </Field>
          <TokenStatus me={sourceMe} />

          {sourceMe.data && (
            <>
              <Field label="Source team">
                <Select {...register('sourceTeamId', { onChange: () => setValue('domain', '') })}>
                  <option value="">Personal account ({sourceMe.data.username})</option>
                  {sourceTeams.data?.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.slug})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Domain" error={errors.domain?.message}>
                <div className="space-y-2">
                  <Input placeholder="Search domains…" value={search} onChange={(e) => setSearch(e.target.value)} />
                  <Select {...register('domain')} disabled={domains.isFetching && !domains.data}>
                    <option value="">
                      {domains.isFetching && !domains.data
                        ? 'Loading domains…'
                        : options?.length
                          ? 'Select a domain'
                          : 'No domains found'}
                    </option>
                    {options?.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                  {domains.error && <p className="text-xs text-red-600 dark:text-red-400">{domains.error.message}</p>}
                </div>
              </Field>
            </>
          )}
        </Card>

        <Card step={2} title="Destination">
          <Field
            label="Destination account token (optional)"
            hint="With a token, you can pick the destination from a list. Without one, type it in below."
          >
            <SecretInput
              placeholder="Paste a Vercel access token"
              value={destToken}
              onChange={setDestToken}
              label="Destination token"
            />
          </Field>
          <TokenStatus me={destMe} />

          {!destToken && (
            <Field
              label="Destination team or account"
              hint="A team slug, username or email. If you aren't a member, they get an email to approve the move."
              error={errors.destination?.message}
            >
              <Input placeholder="acme" autoComplete="off" autoCapitalize="off" spellCheck={false} {...register('destination')} />
            </Field>
          )}

          {destToken && destMe.data && (
            <Field label="Destination team" error={errors.destId?.message}>
              <Select {...register('destId')}>
                <option value="">Select a destination</option>
                {destMe.data.version !== 'northstar' && (
                  <option value={destMe.data.id}>Personal account ({destMe.data.username})</option>
                )}
                {destTeams.data?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.slug})
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </Card>

        <Card step={3} title="Move">
          <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
            <li>Root domains only, such as example.com.</li>
            <li>DNS records move with the domain.</li>
            <li>Projects don't move with it. Add the domain to a project in the new account afterwards.</li>
            <li>Aliases that aren't project domains are removed immediately. You'll see them before you confirm.</li>
            <li>If you aren't a member of the destination, they have 24 hours to accept by email.</li>
          </ul>
          <Button type="submit" disabled={!sourceMe.data || moving} className="w-full">
            Review move
          </Button>

          {move && !statusOpen && (
            <Button type="button" variant="secondary" onClick={() => setStatusOpen(true)} className="w-full">
              {done ? (
                <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Mail className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <span className="truncate">
                {done ? `${move.plan.domain} moved. View details` : `Waiting for ${move.plan.domain} to be accepted. View details`}
              </span>
            </Button>
          )}
        </Card>
      </form>

      {review && (
        <ReviewMoveModal
          key={review.id}
          plan={review.plan}
          open={active}
          busy={moving}
          error={moveDomain.error?.message}
          onClose={closeReview}
          onConfirm={confirmMove}
        />
      )}
      {move && (
        <MoveStatusModal
          plan={move.plan}
          open={statusOpen && active}
          done={done}
          error={status.error?.message}
          onClose={closeStatus}
        />
      )}
    </>
  )
}
