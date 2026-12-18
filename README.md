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
- `AUTH_SESSION_VERSION` (positive integer, defaults to `1`; must match `framework-backend`)
- `AUTH_CONTACTS_API_URL` (defaults to `https://api.darketomaly.com/v1/auth/contact`; HTTPS, or HTTP on loopback for isolated development)

Auth configuration reads the running Node process environment first, so changing the session version does not require baking a new number into the frontend bundle. Restart/redeploy the affected services to apply environment changes.

Session API for sub-sites and iframe apps:

- `GET /api/auth/me` with `credentials: "include"` returns `{ authenticated: false }` or `{ authenticated: true, user }`.
- `GET /api/auth/logout?returnTo=<path-or-url>` clears session and redirects.
- `POST /api/auth/logout` with `credentials: "include"`, `Content-Type: application/json`, and body `{}` clears the shared session cookie.

Logout uses an explicit JSON POST so Astro does not treat it as a cross-origin form submission when HTTPS terminates at a reverse proxy. Astro's origin checking remains enabled.

### Verified notification contacts and session revocation

GitHub sign-in already requests `read:user user:email`. Each successful sign-in now checks `/user/emails`, selecting the primary verified address or another verified address. A public profile email alone is not verification proof. The callback sends the new signed session's notification-contact claim to the backend once; regular `/api/auth/me` and backend `/v1/auth/session` probes do not write contacts.

The backend owns durable `auth_user_contacts` storage by GitHub user ID. A successful lookup with no verified email clears an older saved address; a failed/denied/malformed lookup does not overwrite it. Contact lookup/synchronization has bounded deadlines and explicit error logging without email/token values; these failures do not prevent signing in. The backend endpoint uses only signed identity/contact claims, never client-supplied user IDs or addresses, and returns no address. Existing self-session email responses remain compatible; autocomplete/collaborator responses do not gain emails. OAuth tokens are not stored. No collaboration email is sent in this phase.

Deploy the additive backend migration `20261218_auth_user_contacts.sql` and the backend endpoint before this site's callback changes. Initially retain `AUTH_SESSION_VERSION=1` on both services: existing cookies without a version are treated as version 1. Old cookies remain valid but cannot populate verified contacts.

To require everyone to sign in again, **increase `AUTH_SESSION_VERSION` to the same new integer on both `framework-site` and `framework-backend`**, then restart/redeploy both. For the first revocation use `2`; use `3`, `4`, etc. for later revocations. No auth-secret rotation or Notes frontend variable is required. Only the exact configured version authenticates; old sessions fail on their next authenticated request/session refresh, and in-progress old-version OAuth state must restart. An OAuth sign-in requests the configured scopes again but cannot guarantee GitHub supplies an email.

Coordinate the rollout: mismatched service versions reject each other's sessions. Ask users to save/download unsaved work before invalidating sessions; this does not add crash recovery for open Notes edits. Never lower/reuse a previous version, which could revive old cookies, or roll back to a build that ignores versions. This is global invalidation, not individual-device session management. No production revocation or migration is performed by adding this code.

Run `npm run test:auth` for isolated Node tests of OAuth, contact synchronization and session versions; GitHub/backend calls are mocked. Node 22.12+ uses built-in TypeScript stripping and the Node test runner.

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
