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

// Follows Vercel's `until` cursor. `complete` is false if there were more pages than we read.
async function listAll(api, path, key, params, maxPages = 50) {
  const items = []
  let until
  for (let page = 0; page < maxPages; page++) {
    const { data } = await api.get(path, { params: { ...params, limit: 100, ...(until ? { until } : {}) } })
    items.push(...data[key])
    until = data.pagination?.next
    if (!until) return { items, complete: true }
  }
  return { items, complete: false }
}

const domainName = z
  .string()
  .toLowerCase()
  .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, 'Not a valid domain name')

router.get('/domains', async (req, res) => {
  const { items } = await listAll(client(req), '/v5/domains', 'domains', teamParam(req.query.teamId))
  res.json(items.map((d) => ({ name: d.name })))
})

const domainQuerySchema = z.object({
  teamId: z.string().optional(),
  domain: domainName,
})

// Moving a domain deletes its aliases, except the ones that are project domains.
// This lists both groups so they can be reviewed before the move.
router.get('/domains/aliases', async (req, res) => {
  const { teamId, domain } = parse(domainQuerySchema, req.query)
  const api = client(req)

  const { items, complete } = await listAll(api, '/v4/aliases', 'aliases', teamParam(teamId))
  // Match on a dot boundary, so example.com doesn't pick up myexample.com.
  const aliases = items.filter((a) => a.alias === domain || a.alias.endsWith(`.${domain}`))

  const projectDomains = new Set()
  for (const id of new Set(aliases.map((a) => a.projectId).filter(Boolean))) {
    try {
      const path = `/v9/projects/${encodeURIComponent(id)}/domains`
      const result = await listAll(api, path, 'domains', teamParam(teamId))
      for (const d of result.items) projectDomains.add(d.name)
    } catch (err) {
      // A project that no longer exists has no domains to keep.
      if (err.response?.status !== 404) throw err
    }
  }

  const names = [...new Set(aliases.map((a) => a.alias))].sort()
  res.json({
    removed: names.filter((name) => !projectDomains.has(name)),
    kept: names.filter((name) => projectDomains.has(name)),
    complete,
  })
})

const moveSchema = z.object({
  teamId: z.string().optional(),
  domain: domainName,
  destination: z.string().trim().min(1, 'Destination is required'),
})

router.post('/domains/move', async (req, res) => {
  const { teamId, domain, destination } = parse(moveSchema, req.body)
  // Same call that `vercel domains move` makes.
  const { data } = await client(req).patch(
    `/v4/domains/${encodeURIComponent(domain)}`,
    { op: 'move-out', destination },
    { params: teamParam(teamId) },
  )
  // Only pass on `moved`: the response can also carry a move token.
  res.json({ moved: String(data.moved) === 'true' })
})

export default router
