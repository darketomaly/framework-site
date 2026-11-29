# framework-site

This project uses **`AGENTS.md` as the single source of truth** for:

- architecture and module ownership
- engineering rules and responsibility boundaries
- page composition patterns
- commands and maintenance expectations

See: [`AGENTS.md`](./AGENTS.md)

## GitHub auth runtime env

Global login is powered by GitHub OAuth and session cookies shared across `.darketomaly.com`.

Required environment variables:

- `AUTH_SESSION_SECRET` (min 32 chars)
- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`

Optional environment variables:

- `GITHUB_OAUTH_REDIRECT_URI` (defaults to `https://<host>/api/auth/github/callback`)
- `AUTH_COOKIE_DOMAIN` (defaults to `.AUTH_BASE_DOMAIN` except localhost)
- `AUTH_COOKIE_SECURE` (`true`/`false`, defaults to `true` in production)
- `AUTH_BASE_DOMAIN` (defaults to `darketomaly.com`)

Session API for sub-sites and iframe apps:

- `GET /api/auth/me` with `credentials: "include"` returns `{ authenticated: false }` or `{ authenticated: true, user }`.
- `GET /api/auth/logout?returnTo=<path-or-url>` clears session and redirects.
- `POST /api/auth/logout` with `credentials: "include"` clears the shared session cookie.

## Prompt 2: deployment checklist (GitHub OAuth + production hardening)

1. Create/update a GitHub OAuth App:
   - Homepage URL: `https://darketomaly.com`
   - Authorization callback URL: `https://darketomaly.com/api/auth/github/callback`

2. Set runtime secrets/env in production:
   - `AUTH_SESSION_SECRET=<long-random-secret-min-32-chars>`
   - `GITHUB_CLIENT_ID=<oauth-client-id>`
   - `GITHUB_CLIENT_SECRET=<oauth-client-secret>`
   - `GITHUB_OAUTH_REDIRECT_URI=https://darketomaly.com/api/auth/github/callback`
   - `AUTH_BASE_DOMAIN=darketomaly.com`
   - `AUTH_COOKIE_DOMAIN=.darketomaly.com`
   - `AUTH_COOKIE_SECURE=true`

3. Build/start (Node adapter):
   - `npm run build`
   - `npm run start`

4. Verify cross-subdomain session:
   - Login from `https://darketomaly.com`
   - From a sub-site (for example `notes.darketomaly.com`), request:
     `fetch("https://darketomaly.com/api/auth/me", { credentials: "include" })`
   - Confirm response returns `{ authenticated: true, user: ... }`.
