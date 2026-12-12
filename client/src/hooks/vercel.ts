import { useMutation, useQuery } from '@tanstack/react-query'
import { api, query } from '../lib/api'

export type User = { id: string; username: string; email: string; name?: string }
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
