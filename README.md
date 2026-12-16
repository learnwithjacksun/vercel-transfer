# Vercel Project Transfer

A small web app for moving a Vercel project from a team in one account to a team in another account. Paste a token for each side, pick the team and project from dropdowns, and click **Start transfer**. The app creates the transfer request, accepts it on the destination side and waits until Vercel reports the transfer finished.

If you don't have a token for the destination account, the app gives you a claim link instead. Open it while logged into the destination account to finish the transfer.

The **Domain** tab moves a domain on its own, without a project. See [Moving a domain](#moving-a-domain).

Project transfers are built on Vercel's official transfer API:

- [Transferring projects](https://vercel.com/docs/projects/transferring-projects#starting-a-transfer)
- [Claim deployments](https://vercel.com/docs/deployments/claim-deployments)

## How it works

```
Browser (React)  ──/api──▶  Express server  ──Bearer token──▶  api.vercel.com
```

1. **Create the request** with the source token: `POST /v1/projects/{project}/transfer-request`. Vercel returns a code that is valid for 24 hours.
2. **Accept it** with the destination token: `PUT /v1/projects/transfer-request/{code}`. You can set a new project name and paid features here.
3. **Wait for completion:** the app checks `GET /v9/projects/{name}` every 5 seconds until `transferCompletedAt` is set. A transfer takes between 10 seconds and 10 minutes.

Without a destination token, step 2 happens in the browser instead, through `https://vercel.com/claim-deployment?code=…`.

The Express server is there because browsers can't call `api.vercel.com` directly (CORS). It forwards each request and keeps nothing.

### Domains

1. **Check the aliases** with the source token: `GET /v4/aliases`. Moving a domain deletes its aliases except the ones that are project domains, so the app lists them for review first.
2. **Move the domain** with the source token: `PATCH /v4/domains/{domain}` with `{ "op": "move-out", "destination": "…" }`. This is the call `vercel domains move` makes. Vercel's [REST docs](https://vercel.com/docs/rest-api/reference/endpoints/domains/update-or-move-apex-domain) list the endpoint as `v3` and don't document the `op` value.
3. **Wait for acceptance**, if needed. When the source account isn't a member of the destination, Vercel emails the destination, who has 24 hours to accept. The app checks every 10 seconds until the domain shows up in the destination team (with a destination token) or leaves the source team (without one).

## Requirements

- Node.js 22 or later (the server loads `.env` with Node's built-in `--env-file-if-exists` flag)
- [Bun](https://bun.sh) for the client (npm also works)
- Two Vercel access tokens, created at [vercel.com/account/settings/tokens](https://vercel.com/account/settings/tokens):
  - **Source token:** from an account that is an **owner** of the source team, with access to that team.
  - **Destination token** (optional): from an account that is a **member** of the destination team, with access to that team.

## Getting started

```bash
git clone <this-repo>
cd vercel-transfer

# Server
cd server
cp .env.example .env
npm install
npm run dev          # http://localhost:5000

# Client (in a second terminal)
cd client
cp .env.example .env
bun install
bun run dev          # http://localhost:5173
```

Open http://localhost:5173.

## Configuration

### `server/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port the API server listens on. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Websites allowed to call the server (CORS). Separate several with commas. |

### `client/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | *(empty)* | Base URL of the API server in production, e.g. `https://api.example.com`. Leave it empty in development. |
| `DEV_API_PROXY_TARGET` | `http://localhost:5000` | Where the Vite dev server sends `/api` requests. Used in development only. |
| `VITE_GITHUB_REPO` | *(empty)* | `owner/repo`, shown as a star button in the header. Hidden when empty. |

In development the client calls `/api/...` and Vite forwards those calls to `DEV_API_PROXY_TARGET`. In production, set `VITE_API_URL` to the server's address, and add the client's address to `CLIENT_ORIGIN` on the server.

## Using the app

1. **Source:** paste the source token. The app shows which account it belongs to, then lists its teams and projects. Pick the team and the project.
2. **Destination:** paste the destination token, or leave it empty to get a claim link. Pick the destination team. Optionally set a new project name, and turn on Password Protection, Preview Deployment Suffix or concurrent builds for the destination.
3. **Transfer:** click **Start transfer** (or **Create claim link**). The page shows progress and a link to the project once it has moved.

### Moving a domain

1. **Source:** paste the source token, then pick the team and the domain.
2. **Destination:** paste the destination token and pick a team, or leave it empty and type a team slug, username or email.
3. **Move:** click **Review move**. Check the aliases that will be removed, type the domain name to confirm and click **Move domain**.

Only root domains can be moved. DNS records move with the domain; projects don't. See [Vercel's docs](https://vercel.com/docs/domains/working-with-domains/transfer-your-domain).

### What moves with a project and what doesn't

From [Vercel's docs](https://vercel.com/docs/projects/transferring-projects):

- **Moves:** deployments, environment variables, project settings, domains and aliases, the Git link, cron jobs, preview comments, Web Analytics, Speed Insights and security settings.
- **Doesn't move:** integrations (add them again), logs, monitoring data, usage, log drains, Secure Compute and Static IPs, Blob stores, and environment variables defined in `vercel.json` (`env` / `build.env`).
- While the transfer runs, you can't deploy to the project, change its settings or delete it.
- If the destination team is on a paid plan, it needs a valid payment method.

## Security

- Tokens are kept only in the open browser tab. They are never saved to `localStorage`, cookies or disk.
- Each request sends the token to your own server in an `x-vercel-token` header, and the server forwards it to `api.vercel.com`. The server doesn't store or log tokens.
- A claim link works for anyone who has it until it expires after 24 hours. Share it only with the person who should receive the project.
- Use tokens that expire soon, and delete them once the transfer is done.

## API (server)

All routes need an `x-vercel-token` header.

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/me` | The account the token belongs to |
| `GET` | `/api/teams` | Teams the token can access |
| `GET` | `/api/projects?teamId=&search=` | Projects in a team (or the personal account) |
| `POST` | `/api/transfer/request` | Body `{ teamId?, project, returnUrl? }` → `{ code, claimUrl }` |
| `POST` | `/api/transfer/accept` | Body `{ code, teamId?, newProjectName?, paidFeatures? }` |
| `GET` | `/api/transfer/status?teamId=&project=` | `{ done, transferCompletedAt }` |
| `GET` | `/api/domains?teamId=` | Domains in a team (or the personal account) |
| `GET` | `/api/domains/aliases?teamId=&domain=` | `{ removed, kept, complete }`: what a move would do to the domain's aliases |
| `POST` | `/api/domains/move` | Body `{ teamId?, domain, destination }` → `{ moved }` |

Errors come back as `{ error: { code, message } }` with Vercel's status code.

## Project structure

```
client/                 React 19 + Vite + TypeScript
  src/
    pages/HomePage.tsx       Header and the Project / Domain tabs
    pages/TransferPage.tsx   The project transfer form and progress
    pages/DomainPage.tsx     The domain move form
    hooks/vercel.ts          React Query hooks for the API
    components/              UI parts, GitHub button and footer
    store/tokens.ts          Tokens, kept in memory (zustand)
    lib/api.ts               fetch wrapper
server/                 Express 5 (ES modules, JavaScript)
  src/
    index.js                 App setup, CORS, error handler
    routes/vercel.js         Proxy routes to the Vercel API
    lib/vercel.js            axios client for api.vercel.com
```

Built with Tailwind CSS, React Router, TanStack Query, react-hook-form, zod, zustand and sonner.

## Scripts

| Folder | Command | Description |
| --- | --- | --- |
| `server` | `npm run dev` | Start the server and restart it when files change (nodemon) |
| `server` | `npm start` | Start the server |
| `client` | `bun run dev` | Start the Vite dev server |
| `client` | `bun run build` | Type-check and build to `client/dist` |
| `client` | `bun run lint` | Lint with oxlint |

## Contributing

Issues and pull requests are welcome. Please run `bun run build` and `bun run lint` in `client/` before opening a pull request.

---

Created by Gift Jacksun
