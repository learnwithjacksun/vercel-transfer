import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Footer, GitHubStars } from '../components/GitHub'
import { ThemeToggle } from '../components/ThemeToggle'
import { TokenStatus } from '../components/TokenStatus'
import { Button, Card, CopyButton, Field, Input, SecretInput, Select, Spinner } from '../components/ui'
import {
  type PaidFeatures,
  useAcceptTransfer,
  useCreateTransfer,
  useMe,
  useProjects,
  useTeams,
  useTransferStatus,
} from '../hooks/vercel'
import { useTokens } from '../store/tokens'

const TOKENS_URL = 'https://vercel.com/account/settings/tokens'

const schema = z.object({
  sourceTeamId: z.string(),
  project: z.string().min(1, 'Pick a project to transfer'),
  destTeamId: z.string(),
  newProjectName: z
    .string()
    .max(100, 'At most 100 characters')
    .regex(/^[a-z0-9._-]*$/, 'Lowercase letters, numbers, ".", "_" and "-" only'),
  concurrentBuilds: z.string().regex(/^\d*$/, 'Must be a whole number'),
  passwordProtection: z.boolean(),
  previewDeploymentSuffix: z.boolean(),
})

type FormValues = z.infer<typeof schema>

type Phase =
  | { kind: 'idle' }
  | { kind: 'claim'; claimUrl: string; code: string }
  | { kind: 'transferring'; teamId: string; project: string }

export function TransferPage() {
  const { sourceToken, destToken, setSourceToken, setDestToken } = useTokens()
  const [projectSearch, setProjectSearch] = useState('')
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      sourceTeamId: '',
      project: '',
      destTeamId: '',
      newProjectName: '',
      concurrentBuilds: '',
      passwordProtection: false,
      previewDeploymentSuffix: false,
    },
  })
  const sourceTeamId = useWatch({ control, name: 'sourceTeamId' })

  const sourceMe = useMe(sourceToken)
  const sourceTeams = useTeams(sourceToken)
  const projects = useProjects(sourceMe.data ? sourceToken : '', sourceTeamId, projectSearch)
  const destMe = useMe(destToken)
  const destTeams = useTeams(destToken)

  const createTransfer = useCreateTransfer()
  const acceptTransfer = useAcceptTransfer()
  const status = useTransferStatus(
    destToken,
    phase.kind === 'transferring' ? phase.teamId : undefined,
    phase.kind === 'transferring' ? phase.project : null,
  )

  const busy = createTransfer.isPending || acceptTransfer.isPending
  const useApiAccept = Boolean(destToken)

  const onSubmit = async (v: FormValues) => {
    if (!sourceMe.data) return toast.error('Connect a valid source token first')
    if (useApiAccept && !destMe.data) return toast.error('The destination token is not valid')
    setPhase({ kind: 'idle' })

    try {
      const { code, claimUrl } = await createTransfer.mutateAsync({
        token: sourceToken,
        teamId: v.sourceTeamId,
        project: v.project,
        returnUrl: window.location.origin,
      })

      if (!useApiAccept) {
        setPhase({ kind: 'claim', claimUrl, code })
        toast.success('Transfer request created')
        return
      }

      const paidFeatures: PaidFeatures = {}
      if (v.concurrentBuilds) paidFeatures.concurrentBuilds = Number(v.concurrentBuilds)
      if (v.passwordProtection) paidFeatures.passwordProtection = true
      if (v.previewDeploymentSuffix) paidFeatures.previewDeploymentSuffix = true

      const accepted = await acceptTransfer.mutateAsync({
        token: destToken,
        code,
        teamId: v.destTeamId,
        newProjectName: v.newProjectName,
        paidFeatures,
      })
      const sourceName = projects.data?.find((p) => p.id === v.project)?.name ?? v.project
      setPhase({
        kind: 'transferring',
        teamId: v.destTeamId,
        project: accepted.projectName || v.newProjectName || sourceName,
      })
      toast.success('Transfer accepted. Waiting for Vercel to finish…')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const destTeam = destTeams.data?.find((t) => t.id === (phase.kind === 'transferring' ? phase.teamId : ''))
  const done = phase.kind === 'transferring' && status.data?.done

  return (
    <div className="min-h-screen bg-zinc-50 transition-colors dark:bg-zinc-950">
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
        <GitHubStars />
        <ThemeToggle />
      </div>
      <div className="mx-auto max-w-2xl px-4 pt-20 pb-12">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Vercel Project Transfer</h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Move a project from a team in one Vercel account to a team in another. Tokens stay in this browser tab's
            memory and are only forwarded to the Vercel API.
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

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card step={1} title="Source">
            <Field label="Source account token" hint="You must be an owner of the source team.">
              <SecretInput
                placeholder="Paste a Vercel access token"
                value={sourceToken}
                onChange={setSourceToken}
                copyLabel="Source token"
              />
            </Field>
            <TokenStatus me={sourceMe} />

            {sourceMe.data && (
              <>
                <Field label="Source team">
                  <Select
                    {...register('sourceTeamId', {
                      onChange: () => setValue('project', ''),
                    })}
                  >
                    <option value="">Personal account ({sourceMe.data.username})</option>
                    {sourceTeams.data?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Project" error={errors.project?.message}>
                  <div className="space-y-2">
                    <Input
                      placeholder="Search projects…"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                    />
                    <Select {...register('project')} disabled={projects.isFetching && !projects.data}>
                      <option value="">
                        {projects.isFetching
                          ? 'Loading projects…'
                          : projects.data?.length
                            ? 'Select a project'
                            : 'No projects found'}
                      </option>
                      {projects.data?.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.framework ? ` · ${p.framework}` : ''}
                        </option>
                      ))}
                    </Select>
                    {projects.error && (
                      <p className="text-xs text-red-600 dark:text-red-400">{projects.error.message}</p>
                    )}
                  </div>
                </Field>
              </>
            )}
          </Card>

          <Card step={2} title="Destination">
            <Field
              label="Destination account token (optional)"
              hint="With a token, the transfer is accepted automatically. Without one, you get a claim link to open in the destination account."
            >
              <SecretInput
                placeholder="Paste a Vercel access token"
                value={destToken}
                onChange={setDestToken}
                copyLabel="Destination token"
              />
            </Field>
            <TokenStatus me={destMe} />

            {destMe.data && (
              <>
                <Field label="Destination team" hint="You must be a member of this team.">
                  <Select {...register('destTeamId')}>
                    <option value="">Personal account ({destMe.data.username})</option>
                    {destTeams.data?.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.slug})
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label="New project name (optional)"
                  hint="Leave empty to keep the current name."
                  error={errors.newProjectName?.message}
                >
                  <Input placeholder="my-project" {...register('newProjectName')} />
                </Field>

                <fieldset className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
                  <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Paid features on destination (optional)
                  </legend>
                  <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" {...register('passwordProtection')} /> Password Protection
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" {...register('previewDeploymentSuffix')} /> Preview Deployment Suffix
                    </label>
                    <Field label="Concurrent builds" error={errors.concurrentBuilds?.message}>
                      <Input inputMode="numeric" placeholder="Leave empty to skip" {...register('concurrentBuilds')} />
                    </Field>
                  </div>
                </fieldset>
              </>
            )}
          </Card>

          <Card step={3} title="Transfer">
            <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-600 dark:text-zinc-400">
              <li>Deployments, env vars, domains, Git link, cron jobs and settings move with the project.</li>
              <li>Integrations, logs, monitoring data, usage and log drains do not transfer.</li>
              <li>Env vars defined in vercel.json (env / build.env) are not transferred.</li>
              <li>The destination team needs a valid payment method on paid plans.</li>
              <li>A transfer request code expires after 24 hours.</li>
            </ul>
            <Button type="submit" disabled={busy || !sourceMe.data} className="w-full">
              {busy && <Spinner />}
              {createTransfer.isPending
                ? 'Creating transfer request…'
                : acceptTransfer.isPending
                  ? 'Accepting transfer…'
                  : useApiAccept
                    ? 'Start transfer'
                    : 'Create claim link'}
            </Button>

            {phase.kind === 'claim' && (
              <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-900/60 dark:bg-amber-950/40">
                <p className="font-medium text-amber-900 dark:text-amber-200">
                  Open this link while logged into the destination account, choose a team, then click Transfer. It
                  expires in 24 hours. Anyone with this link can claim the project.
                </p>
                <div className="relative">
                  <Input readOnly value={phase.claimUrl} onFocus={(e) => e.target.select()} className="pr-11" />
                  <CopyButton
                    value={phase.claimUrl}
                    label="Claim link"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2"
                  />
                </div>
                <a className="text-xs text-amber-900 underline dark:text-amber-200" href={phase.claimUrl} target="_blank" rel="noreferrer">
                  Open claim link
                </a>
              </div>
            )}

            {phase.kind === 'transferring' && (
              <div
                className={`rounded-lg border p-4 text-sm ${
                  done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
                }`}
              >
                {done ? (
                  <p>
                    Transfer complete. <strong>{phase.project}</strong> is now in{' '}
                    {destTeam ? destTeam.name : 'the destination account'}.{' '}
                    <a
                      className="underline"
                      href={`https://vercel.com/${destTeam?.slug ?? destMe.data?.username}/${phase.project}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open in Vercel
                    </a>
                  </p>
                ) : (
                  <p className="flex items-center gap-2">
                    <Spinner /> Transferring <strong>{phase.project}</strong>. This can take 10 seconds to 10 minutes.
                  </p>
                )}
                {status.error && (
                  <p className="mt-2 text-xs text-red-600 dark:text-red-400">{status.error.message}</p>
                )}
              </div>
            )}
          </Card>
        </form>
        <Footer />
      </div>
    </div>
  )
}
