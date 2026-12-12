import { Router } from 'express'
import { z } from 'zod'
import { vercelClient } from '../lib/vercel.js'

const router = Router()

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function client(req) {
  const token = req.get('x-vercel-token')
  if (!token) throw new HttpError(401, 'Missing Vercel token')
  return vercelClient(token)
}

function parse(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) {
    throw new HttpError(400, result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
  }
  return result.data
}

const teamParam = (teamId) => (teamId ? { teamId } : {})

router.get('/me', async (req, res) => {
  const { data } = await client(req).get('/v2/user')
  res.json(data.user)
})

router.get('/teams', async (req, res) => {
  const { data } = await client(req).get('/v2/teams', { params: { limit: 100 } })
  res.json(data.teams)
})

router.get('/projects', async (req, res) => {
  const { teamId, search } = req.query
  const { data } = await client(req).get('/v9/projects', {
    params: { ...teamParam(teamId), limit: 100, ...(search ? { search } : {}) },
  })
  res.json(data.projects.map((p) => ({ id: p.id, name: p.name, framework: p.framework })))
})

const requestSchema = z.object({
  teamId: z.string().optional(),
  project: z.string().min(1),
  returnUrl: z.string().url().optional(),
})

router.post('/transfer/request', async (req, res) => {
  const { teamId, project, returnUrl } = parse(requestSchema, req.body)
  const { data } = await client(req).post(
    `/v1/projects/${encodeURIComponent(project)}/transfer-request`,
    {},
    { params: teamParam(teamId) },
  )
  const claimUrl = new URL('https://vercel.com/claim-deployment')
  claimUrl.searchParams.set('code', data.code)
  if (returnUrl) claimUrl.searchParams.set('returnUrl', returnUrl)
  res.json({ code: data.code, claimUrl: claimUrl.toString() })
})

const acceptSchema = z.object({
  code: z.string().min(1),
  teamId: z.string().optional(),
  newProjectName: z.string().max(100).optional(),
  paidFeatures: z
    .object({
      concurrentBuilds: z.number().int().optional(),
      passwordProtection: z.boolean().optional(),
      previewDeploymentSuffix: z.boolean().optional(),
    })
    .optional(),
})

router.post('/transfer/accept', async (req, res) => {
  const { code, teamId, newProjectName, paidFeatures } = parse(acceptSchema, req.body)
  const body = {}
  if (newProjectName) body.newProjectName = newProjectName
  if (paidFeatures && Object.keys(paidFeatures).length) body.paidFeatures = paidFeatures
  const { data } = await client(req).put(
    `/v1/projects/transfer-request/${encodeURIComponent(code)}`,
    body,
    { params: teamParam(teamId) },
  )
  res.status(202).json(data)
})

router.get('/transfer/status', async (req, res) => {
  const { teamId, project } = req.query
  if (!project) throw new HttpError(400, 'project is required')
  try {
    const { data } = await client(req).get(`/v9/projects/${encodeURIComponent(project)}`, {
      params: teamParam(teamId),
    })
    res.json({
      done: Boolean(data.transferCompletedAt),
      transferCompletedAt: data.transferCompletedAt ?? null,
      projectId: data.id,
      name: data.name,
    })
  } catch (err) {
    if (err.response?.status === 404) return res.json({ done: false, transferCompletedAt: null })
    throw err
  }
})

export default router
