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
- `POST /api/auth/logout` with `credentials: "include"`, `Content-Type: application/json`, and body `{}` clears the shared session cookie.

Logout uses an explicit JSON POST so Astro does not treat it as a cross-origin form submission when HTTPS terminates at a reverse proxy. Astro's origin checking remains enabled.

## Notes embed URL sync (`/tools/notes` and `/tools/note`)

- Notes tool embeds now mirror board deep-links through URL state using `?board=<boardId>`.
- Parent page (`darketomaly.com/tools/notes` or `/tools/note`) forwards host URL board/title context to the notes iframe and mirrors iframe board changes back into host URL.
- Parent page also mirrors iframe-provided notes page titles into both `document.title` and URL state (`?title=<boardTitle>`) so bookmarks and shared links preserve active group/canvas names.
- Parent page URL sync is board/title only; legacy `workspaceId`/`ownerUserId` query params are stripped from host URL during sync updates.
- Notes tool routes are runtime-rendered and emit notes-specific Open Graph metadata from the current URL query state; links shared from `/tools/notes` now resolve to notes-specific previews instead of the default site profile thumbnail.
- Sync uses namespaced `postMessage` payloads under `notes-canvas-url-sync.v1` and is origin-restricted to `https://notes.darketomaly.com`.

## GitHub OAuth deployment checklist (production hardening)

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

## Notes cloud-sync release handoff

### Repo-specific env focus

- `framework-site` must share the same `AUTH_SESSION_SECRET` as `framework-backend`.
- `AUTH_COOKIE_DOMAIN` should remain `.darketomaly.com` in production.
- `AUTH_BASE_DOMAIN` should remain `darketomaly.com` in production.

### Cross-repo deployment sequence

1. Apply `framework-backend` notes migrations (`20261130_notes_documents.sql`, `20261201_notes_sharing_foundation.sql`, `20261206_notes_sharing_stage3_data_foundation.sql`, `20261207_notes_board_index_foundation.sql`).
2. Deploy `framework-backend` and verify `/v1/auth/session`, `/v1/notes/document`, `/v1/notes/share/grants`, and `/v1/notes/share/resolve-board-link`.
3. Deploy `framework-site` (this repo) with matching auth secret/cookie domain settings.
4. Deploy `notes` frontend.

### Runtime checks from this repo's perspective

- `GET /api/auth/me` still returns authenticated session payload on `darketomaly.com`.
- Calls from `notes.darketomaly.com` include the shared cookie and resolve authenticated session.
- Notes embed host URL round-trips board/title with no `workspaceId`/`ownerUserId` query propagation.
- Logout still clears shared cookie for all sub-sites.

### Rollback guidance

- If notes cloud sync fails, rollback backend/frontend first; keep this repo’s auth deployment unless auth is broken.
- Do not rotate `AUTH_SESSION_SECRET` during incident rollback unless intentionally revoking all sessions.
