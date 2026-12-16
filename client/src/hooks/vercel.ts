import { useMutation, useQuery } from '@tanstack/react-query'
import { api, query } from '../lib/api'

export type User = { id: string; username: string; email: string; name?: string; version?: string | null }
export type Team = { id: string; slug: string; name: string }
export type Project = { id: string; name: string; framework?: string | null }

const MIN_TOKEN_LENGTH = 20
const hasToken = (token: string) => token.length >= MIN_TOKEN_LENGTH

export function useMe(token: string) {
  return useQuery({
    queryKey: ['me', token],
    queryFn: () => api<User>('/me', token),
    enabled: hasToken(token),
    retry: false,
  })
}

export function useTeams(token: string) {
  return useQuery({
    queryKey: ['teams', token],
    queryFn: () => api<Team[]>('/teams', token),
    enabled: hasToken(token),
    retry: false,
  })
}

export function useProjects(token: string, teamId: string, search: string) {
  return useQuery({
    queryKey: ['projects', token, teamId, search],
    queryFn: () => api<Project[]>(`/projects${query({ teamId, search })}`, token),
    enabled: hasToken(token),
    retry: false,
  })
}

export function useCreateTransfer() {
  return useMutation({
    mutationFn: (v: { token: string; teamId?: string; project: string; returnUrl: string }) =>
      api<{ code: string; claimUrl: string }>('/transfer/request', v.token, {
        method: 'POST',
        body: { teamId: v.teamId || undefined, project: v.project, returnUrl: v.returnUrl },
      }),
  })
}

export type PaidFeatures = {
  concurrentBuilds?: number
  passwordProtection?: boolean
  previewDeploymentSuffix?: boolean
}

export function useAcceptTransfer() {
  return useMutation({
    mutationFn: (v: {
      token: string
      code: string
      teamId?: string
      newProjectName?: string
      paidFeatures?: PaidFeatures
    }) =>
      api<{ projectName?: string; resourceTransferErrors?: unknown[] }>(
        '/transfer/accept',
        v.token,
        {
          method: 'POST',
          body: {
            code: v.code,
            teamId: v.teamId || undefined,
            newProjectName: v.newProjectName || undefined,
            paidFeatures: v.paidFeatures,
          },
        },
      ),
  })
}

export type Domain = { name: string }
export type DomainAliases = { removed: string[]; kept: string[]; complete: boolean }

export function useDomains(token: string, teamId: string) {
  return useQuery({
    queryKey: ['domains', token, teamId],
    queryFn: () => api<Domain[]>(`/domains${query({ teamId })}`, token),
    enabled: hasToken(token),
    retry: false,
  })
}

export function useDomainAliases(token: string, teamId: string, domain: string | null) {
  return useQuery({
    queryKey: ['domain-aliases', token, teamId, domain],
    queryFn: () => api<DomainAliases>(`/domains/aliases${query({ teamId, domain: domain ?? undefined })}`, token),
    enabled: Boolean(domain) && hasToken(token),
    retry: false,
    // This is shown right before a destructive action, so never reuse an old answer.
    gcTime: 0,
  })
}

export function useMoveDomain() {
  return useMutation({
    mutationFn: (v: { token: string; teamId?: string; domain: string; destination: string }) =>
      api<{ moved: boolean }>('/domains/move', v.token, {
        method: 'POST',
        body: { teamId: v.teamId || undefined, domain: v.domain, destination: v.destination },
      }),
  })
}

/** How to tell that a pending move was accepted: the domain shows up in, or disappears from, a team. */
export type MoveWatch = { id: number; token: string; teamId: string; domain: string; until: 'present' | 'absent' }

export function useMoveAccepted(watch: MoveWatch | null) {
  const accepted = (domains: Domain[] | undefined) =>
    Boolean(watch && domains && domains.some((d) => d.name === watch.domain) === (watch.until === 'present'))
  const q = useQuery({
    queryKey: ['domain-move-watch', watch],
    queryFn: () => api<Domain[]>(`/domains${query({ teamId: watch?.teamId })}`, watch?.token ?? ''),
    enabled: Boolean(watch),
    refetchInterval: (q) => (accepted(q.state.data) ? false : 10_000),
  })
  return { accepted: accepted(q.data), error: q.error }
}

export type TransferStatus = {
  done: boolean
  transferCompletedAt: number | null
  projectId?: string
  name?: string
}

export function useTransferStatus(token: string, teamId: string | undefined, project: string | null) {
  return useQuery({
    queryKey: ['transfer-status', token, teamId, project],
    queryFn: () => api<TransferStatus>(`/transfer/status${query({ teamId, project: project ?? undefined })}`, token),
    enabled: Boolean(project) && hasToken(token),
    refetchInterval: (q) => (q.state.data?.done ? false : 5000),
  })
}
