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
- `AUTH_COOKIE_DOMAIN` (set to `.darketomaly.com` in production)
- `AUTH_COOKIE_SECURE` (`true`/`false`, defaults to `true` in production)
- `AUTH_BASE_DOMAIN` (defaults to `darketomaly.com`)

Session API for sub-sites and iframe apps:

- `GET /api/auth/me` with `credentials: "include"` returns `{ authenticated: false }` or `{ authenticated: true, user }`.
- `POST /api/auth/logout` with `credentials: "include"` clears the shared session cookie.
