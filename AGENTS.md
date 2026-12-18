# AGENT PLAYBOOK (framework-site)

## Product target

Build and maintain darketomaly.com as a modular Astro site that is easy to extend without regressions.

## Engineering rules (non-negotiable)

1. **Every object is a separate file, by responsibility.**
   - Header, page shells, scripts, embeds, forms, and styles should be isolated into focused components/files.
2. **Modular, reusable, future-proof first.**
   - Prefer composition (`layouts` + `components`) and shared utilities/styles over copy-paste.
3. **Avoid repeated code.**
   - If structure/logic/style is reused, extract a shared source (`components`, `layouts`, `styles`).
4. **Keep files small and focused.**
   - If a file grows or mixes concerns, split it.
5. **Preserve existing UX contracts** unless a task explicitly changes behavior.
6. **Propagate changes across all relevant layers.**
   - For feature work, update component/layout composition, behavior scripts, styles, and this file.

## Current architecture map

- `src/layouts/SiteLayout.astro`
  - Shared document shell (head metadata, SEO, fonts, router, header wiring, shared scripts slot), with optional Notes-only `viewportFitCover`.
- `src/components/SiteHeader.astro`
  - Global top navigation, tools dropdown, and social links. The Discord button links to `https://discord.gg/NfPyQrwVMQ`.
- `src/components/ToolsDropdownCloseScript.astro`
  - Shared dropdown close behavior across routes/transitions.
- `src/components/NotesViewportScript.astro`
  - Notes-only focused-iframe visual-viewport sizing/top offset and very-short-keyboard header presentation, with coalesced updates and page/route lifecycle cleanup. Leaves other tools, parent auth inputs and accessibility zoom unchanged.
- `src/components/AuthControls.astro`
  - Global GitHub login/account-menu UI with modal auth trigger, session-aware header state, and explicit JSON POST-based logout submission compatible with HTTPS-terminating reverse proxies, rendered as a plain action (no side-effectful logout link navigation or external-link arrow treatment).
- `src/components/ToolEmbed.astro`
  - Reusable tool-page embed wrapper (splash/loading state + iframe behavior), with optional URL-sync bridge for iframe tools via namespaced `postMessage` contracts, including host URL/title mirroring for board deep-links.
  - Optional `allowClipboardWrite` defaults off. Only the Notes routes opt in to `clipboard-write 'src'`, allowing their user-triggered copy-link button across origins without granting clipboard read or changing other tool embeds.
- `src/components/PlusCanvasBackground.astro`
  - Home-page background visual object.
- `src/components/MouseRevealScript.astro`
  - Home-page pointer reveal behavior.
- `src/components/ContactForm.astro`
  - Contact form UI + direct submission to `https://api.darketomaly.com/contact`; the backend endpoint must apply its `Website` CORS policy so browsers can read success and error responses.
- Sibling `framework-backend`: `src/Integrations/ContactEmailTemplate.cs` and `src/Integrations/EmailTemplates/*.html`
  - Contact email rendering is separate from SMTP2GO delivery. Embedded HTML templates own the layout, transparent outer background with a dark bordered card, email-safe inline styles, optional logo, and Rajdhani web font with Arial/sans-serif fallback for clients that block custom fonts.
- `src/components/SeoHead.astro`
  - Shared SEO/meta/schema output with overridable per-route metadata props.
- `src/styles/site-shared.css`
  - Shared/base styles for global layout, header, auth controls, menu (including dropdown item/icon containment), social links, and scrollbars.
- `src/styles/home.css`
  - Home-page specific visuals/layout.
- `src/styles/tool-embed.css`
  - Tool-page embed/splash styles; Notes-only flex viewport sizing from the actual header, safe areas, wrapped 44-pixel touch controls and reduced-keyboard fixed shell.
- `src/lib/auth/config.ts`
  - Runtime auth/cookie/domain, shared session-version and contact-endpoint environment parsing and validation; Node process values take precedence over build defaults.
- `src/lib/auth/domain.ts`
  - Trusted-domain checks, return URL safety checks, and CORS origin handling.
- `src/lib/auth/github.ts`
  - GitHub OAuth exchange + GitHub user data fetch helpers; verified-email resolution is separate in `github-email.ts`.
- `src/lib/auth/github-email.ts` and `contact-sync.ts`
  - Bounded verified `/user/emails` lookup and server-to-server synchronization of a signed notification-contact claim to backend-owned storage. Failed lookups do not clear saved contacts; confirmed absence may. Expected failures log without email/token values and do not prevent sign-in.
- `src/lib/auth/session.ts`
  - Signed token session/OAuth-state helpers, notification-contact provenance and cookie option builders. `session-version.ts` owns strict shared version parsing; only the configured version authenticates.
- `src/lib/auth/token.ts`
  - Shared HMAC signing and verification helpers for auth tokens.
- `src/lib/notes-tool-seo.ts`
  - Notes tool metadata builder that derives per-link SEO title/OG URL from query params (`title`, `board`) while keeping a notes-specific description/image.
- `src/pages/index.astro`
  - Home page composition using shared layout + home-specific objects.
- `src/pages/tools/*.astro`
  - Thin route files composed from shared layout + `ToolEmbed`; Notes routes (`/tools/notes`, `/tools/note`) are runtime-rendered for query-aware SEO, with `notes-tool-page` and `viewportFitCover` opt-in.
- `src/pages/api/auth/github/login.ts`
  - Starts GitHub OAuth and persists signed anti-CSRF state.
- `src/pages/api/auth/github/callback.ts`
  - Validates versioned OAuth state, exchanges code, creates the shared auth session cookie and synchronizes a verified notification contact once per sign-in, never per session probe.
- `src/pages/api/auth/me.ts`
  - Returns current auth session data for main site and sub-sites (CORS + credentials).
- `src/pages/api/auth/logout.ts`
  - Clears the shared auth session cookie.

## Page composition patterns

### Tool pages (constructor-like pattern)

Each tool route should stay minimal and only pass config/props:

```astro
---
import ToolEmbed from "../../components/ToolEmbed.astro";
import SiteLayout from "../../layouts/SiteLayout.astro";
---

<SiteLayout showBackLink={true} bodyClass="tool-page">
	<ToolEmbed src="https://your-tool-url.example" title="Tool Title" />
</SiteLayout>
```

### Home page pattern

Compose shared layout with focused objects (background, scripts, feature components) instead of embedding large inline blocks.

## Commands

| Command | Action |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start local dev server |
| `npm run build` | Build site for Node runtime into `dist/` |
| `npm run start` | Start the built server entrypoint |
| `npm run preview` | Preview latest build |
| `npm run bp` | Run build, then preview |
| `npm run astro -- --help` | Show Astro CLI help |
| `npm run test:auth` | Run isolated native Node OAuth/contact/session-version regressions |

## Auth notification contacts and session versions

`AUTH_SESSION_VERSION` defaults to 1 and must match the backend. Unversioned legacy cookies are version 1, but their optional profile email is not contact-verification proof. Increase the number on both services to force global reauthentication without rotating `AUTH_SESSION_SECRET`; never lower/reuse a number or roll back to an unversioned verifier. Existing pages observe revocation on their next authenticated request/session refresh; warn users to save/download unsaved Notes edits before a deliberate bump. Old-version OAuth state must restart. This is not per-device revocation, and no production session is revoked by this source change.

OAuth always requests the existing `read:user user:email` scopes and verifies notification addresses through `/user/emails`, not public profile data. The signed, HttpOnly session carries a separate optional notification-contact observation; the backend accepts that signed claim at `POST /v1/auth/contact` and persists by GitHub user ID. A current self-session may still expose its own existing email field; autocomplete and collaborator rosters never gain address fields. There is no OAuth-token storage, email sending, acceptance flow, or per-probe database write.

Apply the backend's additive `20261218_auth_user_contacts.sql` migration and deploy its endpoint first, then deploy this site's callback with matching versions. `AUTH_CONTACTS_API_URL` defaults to the owned HTTPS API and permits HTTP only on loopback; redirects are not followed. Confirmed no-verified-email lookup can clear an older address, while denied/transient/malformed lookup or contact-storage failure logs explicitly and preserves successful sign-in. Backend writes reject older observations, so a replayed older session cannot restore a stale address. Tests live in `tests\auth`, use native Node TypeScript stripping and mock all external calls.

## Notes iframe verification

The companion Notes roadmap has completed **phase 3 through 3F.7; mobile acceptance and the phase-4 preservation handoff are closed under the agreed verification scope on 2026-12-16**. The operator-approved quieter-window verification passes every unchanged startup-median/frame limit without a new runtime fix; original failures and large tails remain. Final reconciliation confirms 183 protected Notes source/test and 149 archived artifact hashes still match; this site's changes since its accepted 3F.4 revision are documentation only. Notes has scoped touch/camera ownership, responsive chrome, composition-safe Done/Bold with temporary caret reveal excluded from canonical camera/preferences/geometry, explicit Select/marquee and approved Move to/Connect/clipboard actions. The operator rejected extra numeric/order/connection-list/automatic-height/zoom-step controls; retain existing drag/resize/organizer behavior instead. `notes\Live sync plan.md` owns the evidence, exact reported Opera/Windows PC and Opera/Galaxy Tab S9 Ultra environments, approved coverage limits and completed handoff. Safari/Chrome and broader supported device/version coverage remain supported but unverified and explicitly nonblocking; do not remove support or invent cross-browser certification. Runtime auth/durability contracts, budgets and independent rollout gates are unchanged. Phase 4 has not started and requires a separate request.

The historical audit's fixed `100dvh - 68px` sizing left **288 x 396** Notes pixels at **320 x 480**, or **448 x 236** in landscape. Both Notes routes now use `viewport-fit=cover` and a Notes-only `100dvh` flex body: the actual wrapping header consumes its intrinsic height and `ToolEmbed` flexes into the safe-area remainder. Header links remain available in ordinary layouts; host touch controls are 44 x 44. When the Notes iframe is focused, viewport scale is approximately 1 and visual height is at least 80px below `innerHeight`, the scoped controller fits the same shell to the parent's visual height/top. Below 320px it temporarily hides the host header to retain editing space; closing the keyboard restores it. Pagehide/route transitions clear state/listeners, and pageshow reinitializes. Other tools and parent auth inputs are unaffected. Accessibility zoom remains native. No iframe reload, protocol, authentication or clipboard-policy change is introduced; board/title URL sync and Notes-only `clipboard-write 'src'` remain active.

Companion `notes\tests\framework-host.e2e.ts` now has **17 actual-built-host cases**: the original deep-link/Home/saving/clipboard, five width/rotation and both-route keyboard/Done/retention cases, plus both-route touch shared-editor/viewer/logout, held/latest acknowledgements/offline/simulated focus loss and image-picker/finalization/failure/Retry/rotation/refresh regressions. The keyboard cases demonstrated the old iframe ending at 840px under a 260px simulated viewport; the corrected shell ends within 261px, restores the header, saves once through Done and retains URL/timeOrigin without reload. Native iframe policy requires clipboard write and denies clipboard read; its write mock never changes the shared clipboard. `NOTES_TEST_HOST_ORIGIN` now upgrades all existing Notes iframe fixtures to this actual built host, not just the dedicated suite. Host auth/Notes APIs remain mocked; viewport/focus simulation and browser-injected files are not OS keyboard/picker or deployed OAuth/cookie proof.

The 3F.1 assessment records the boundaries and completed 3F.7 reconciliation makes them the phase-4 preservation contract. Preserve ToolEmbed identity, existing origin/source-checked board/title messages, trusted clipboard/file activation, `clipboard-write 'src'` without read permission, Notes-only viewport/safe-area layout and native parent controls/accessibility zoom. Notes owns gesture arbitration, provisional structural cancellation, native editor/composition and display-only caret reveal; the host must not introduce another gesture/editor model or reload the iframe for layout/auth recovery. The broader iPhone/iPad/Android phone/tablet Safari/Chrome/current-and-previous-major matrix stays supported but unverified, explicitly nonblocking by operator approval; record exact environments when additional testing occurs without claiming it already ran. Native IME certification is excluded; preserve Unicode/composition safeguards and automated tests. The reported deployed Opera PC/tablet passes are accepted evidence, not agent-observed per-route/role/session outcomes; unreported details remain evidence limits. Recheck affected automated and verified PC/tablet cases when changing these boundaries. LAN `bph` alone is not authenticated deployment proof. No deployment, data reset, runtime auth-policy relaxation or backend-contract change is included.

The 3F.1 Windows Edge 159.0.4402.55 verification covers all 267 enabled browser scenarios across the full Notes sweep and focused corrections/rechecks, plus the separate disabled-upload build case, 365 units and strict TypeScript. The original sweep was 262 passes/five stale assertions/one build-gated skip, not a single 268-green run. Actual-host Home checks now baseline completed initial loading and retain iframe timeOrigin; raw drags wait for the real splash to release their hit target. No host/application runtime correction was needed. Three-repeat phone/tablet standalone/actual-host frame checks pass 24 cases, with 15 bounded diagnostic cases also passing, but phone/workspace startup-task and phone/200-item-host/tablet/200-item-standalone DOM medians still miss unchanged limits. Initial misses/outliers, synthetic desktop save/render timings and raw artifacts remain in the Notes roadmap; native/deployed and independent rollout gates stay blocked.

3F.2 adds nine browser-wide CPU/task startup captures plus one separate nine-case unchanged control, using Notes `c5e4493` and this site's `99639a5`. All three startup misses persist (phone/workspace task 68 > 25 ms; phone/200-item-host DOM 396.5 > 381.6 ms; tablet/200-item-standalone DOM 454.3 > 419.5 ms), while frame cases retain DOM and zero view writes. Sampled bundle instruction columns identify Notes' eager grapheme constructor and phone viewport geometry flush before auth, with real 200-item control/DOM/layout work and substantial pre-auth delivery variance. No host/backend rewrite is justified or implemented by this diagnosis. The next 3F.3 scope is bounded Notes startup work with keyboard/compact-transition/gutter preservation; Long Tasks and Playwright-snapshot window limitations remain explicit. CPU captures and the unchanged control are not deployed/device acceptance or evidence that startup budgets passed. The normal builds are restored, temporary test removed and owned helpers stopped.

3F.3 implements those two bounded Notes startup changes, without a host runtime patch. Its fresh nine-case before/after controls clear the phone/workspace observed-task and phone/200-item-host DOM gates, but tablet/200-item DOM remains **423.1 > 419.52 ms**. All 18 frame cases, 45 focused browser regressions (including both actual-host keyboard routes), four reveal units and strict TypeScript pass; three after-only CPU captures are attribution, not replacement gates. Notes now reuses its chrome rectangle for an idle/desktop editing baseline without overwriting active pre-keyboard state, and lazily caches grapheme segmentation for clipped titles. The separate diagnosis/remediation scopes below do not replace 3F.4 or native/deployed acceptance. The normal Notes build is restored, temporary harness removed and owned host stopped; no deployment or broad optimization is performed.

3F.3a changes documentation only: three unchanged-bundle tablet function-coverage loads confirm one render/control instance per item, with 600 cached factory lookups for 200 elements. It establishes a small duplicate scalar-presentation capture/cache overwrite in Notes (400 captures for 200 items), not a repeated full layout or InteractJS initialization. That task retains the original **423.1 > 419.52 ms** tablet failure and scopes the bounded 3F.3b fix below, without claiming a proven latency saving. It makes no new acceptance dataset or host capture/runtime change. Notes artifacts live in session `files\3f3a-tablet-diagnosis`; its normal build/temporary-probe/helper cleanup is complete.

3F.3b implements only Notes' matching creator-registration/post-create fallback, with no host runtime change. Six focused units, 34 retained-rendering/resize/native-editing-history browser cases with actual-host routing, strict TypeScript and builds pass. Separate function coverage confirms 200 captures for 200 items instead of 400. All 18 before/after required frame/DOM-retention/zero-write cases pass, but current startup acceptance does not: tablet DOM median **415.0 <= 419.52 ms** passes, phone/workspace DOM/task **489.7 > 454.68 / 57 > 25 ms** and phone-host DOM **405.6 > 381.6 ms** miss. Original samples and large outliers remain; a count reduction does not isolate elapsed-time causality. 3F.3c's bounded attribution below does not replace those failures or justify a host rewrite. Notes `files\3f3b-presentation-ownership` retains exact bundles, before/after data, reports and regressions; its normal build is restored, temporary counter test removed and owned host stopped. No deployment, device/auth sign-off or phase-4 start.

3F.3c is diagnostic/documentation-only: twelve predeclared paired phone loads verify both frozen delivered Notes bundles, unchanged actual-host geometry/fixtures and zero content PUT/broadcast/storage notices. Paired DOM changes switch sign and associate with load position; real bootstrap/render/control/layout and later scrollbar/paint costs remain in both runtimes. Missing original task stacks and 15 missing/35 inconsistent profiler thread clocks prevent a causal conclusion, not proof that external load alone caused the misses. No new runtime fix is justified by this evidence; instrumented medians do not replace the original gates or explain ordinary-tap outliers. Notes `files\3f3c-phone-attribution` retains declarations, raw traces, exact bundles, reproducible analysis/report and provenance. The normal Notes build is restored, temporary harness removed and owned host stopped. At that stage, operator-approved repeatable measurement conditions and controlled verification were prerequisites to 3F.4; the approval/outcome is recorded below, without a host runtime, budget, native/auth acceptance or phase-4 change.

3F.4 subsequently satisfies that prerequisite after the operator reserves a quieter window and approves controlled verification. Both real-build frozen variants pass one 18-case entry comparison; the unchanged candidate then passes 74 focused cases and a fresh complete actual-host-enabled sweep (269 passes, one intentional disabled-build skip), plus the separate disabled-build case, 367 units, strict TypeScript and fresh builds. Its independent 24-case matrix passes every original startup-median/frame gate, retained DOM and zero view writes. Responsive Notes iframe sizes remain 380 x 738 phone and 758 x 966 tablet; this does not restore the historical fixed-header geometry. No runtime/source/test change or retry is needed. All prior failures, new 2.19-2.26-second startup maxima and ordinary-tap p95/max 100.4/117.2 ms remain recorded; neither isolated tiny-patch savings nor smooth native-device latency is proven. Notes `files\3f4-controlled-verification` owns raw evidence/reports/provenance; normal build restored and owned helpers stopped. Local automated acceptance, subsequent operator 3F.5/3F.6 acceptance and final 3F.7 handoff are complete. No agent deployment, runtime policy relaxation or phase-4 start.

3F.5/3F.6 are complete by explicit operator acceptance of the functional/deployment passes on Opera 142.0.6098.32 / Windows 11 Version 26H2 (OS build 26300.10251), and Opera 102.2.5206.90449 / Galaxy Tab S9 Ultra / Android 16 / One UI 8.5. These are reported results, not agent-observed or new automated tests. The operator explicitly confirms on 2026-12-16 that Safari/Chrome and broader supported matrix coverage are unverified, not unsupported, and not blockers for current mobile acceptance or 3F.7. Native IME certification remains excluded/nonblocking; Unicode/composition safeguards stay unchanged. Keyboard/accessory specifics and deployment URL/routes/revisions are not separately supplied; retain those evidence limits without inventing per-case outcomes or requiring duplicate tests. The Notes roadmap owns the exact evidence and approved coverage decision; final 3F.7 reconciliation is complete. This update changes no host runtime, certificate trust, tunnel, deployment or runtime auth policy and does not start phase 4.

3F.7 closes mobile support on Notes `2a41f53` and framework-site `3e89cde`, plus documentation-only handoff changes, without another build/test/benchmark run or runtime patch. All eight archived profiles retain three passing startup/frame/zero-view-write runs; all earlier failures, outliers and approved verification limits remain explicit. Future phase-4 changes must preserve no-reload iframe identity, Notes-only viewport/safe-area sizing, native parent/accessibility input, origin/source-checked board/title sync and clipboard-write-only delegation, alongside Notes' native gesture/editor and acknowledgement contracts. Existing snapshot/auth/schema/tab-sync/private-asset code remains until its approved replacement and stale-client fence are verified. Dependency/provider/coordinated-restore/live-activation rollout gates remain independent; mobile closure does not authorize deployment, a content reset or automatic phase-4 implementation.

From this repository, build and start a separately owned loopback server (background when using agent tools):

```powershell
npm.cmd run build
if ($LASTEXITCODE -eq 0) {
    $env:HOST = '127.0.0.1'
    $env:PORT = '4388'
    node 'dist\server\entry.mjs'
}
```

After verifying readiness, from the Notes repository in another process:

```powershell
$env:NOTES_TEST_HOST_ORIGIN = 'http://127.0.0.1:4388'
npm.cmd run build -- --mode test
if ($LASTEXITCODE -eq 0) {
    npm.cmd exec -- playwright test --grep-invert "touch budget:" --workers=1
}
if ($LASTEXITCODE -eq 0) {
    npm.cmd exec -- playwright test touch-performance.e2e.ts --repeat-each=3 --workers=1
}
```

The variable enables all 17 dedicated host cases and actual-host routing for existing iframe cases; without it, dedicated host cases explicitly skip. Run unpaused performance separately from other suites, preserve sanitized attachments and report unchanged startup/frame gates with outliers; three passing repeats of frame assertions alone are not all startup gates passing. Stop only the owned helper before rebuilding or when verification ends; cached server modules must not refer to assets removed by an intervening build. Deploy/rebuild the site alongside Notes for responsive/keyboard iframe sizing and Notes-only clipboard delegation. No new dependency/configuration is required. Historical dependency advisory counts are not a current security assessment; supported remediation, real-provider asset evidence and coordinated database/object restore remain independent production-rollout gates. `Live sync plan.md` owns the handoff; live transport is not started.

## Development workflow notes

When starting the Astro dev server in agent tasks, use background mode:

```sh
astro dev --background
```

Manage the background server with:

- `astro dev stop`
- `astro dev status`
- `astro dev logs`

## Astro documentation

- Full docs: https://docs.astro.build
- Routing: https://docs.astro.build/en/guides/routing/
- Astro components: https://docs.astro.build/en/basics/astro-components/
- Framework components: https://docs.astro.build/en/guides/framework-components/
- Content collections: https://docs.astro.build/en/guides/content-collections/
- Styling: https://docs.astro.build/en/guides/styling/
- i18n: https://docs.astro.build/en/guides/internationalization/

## Required maintenance rule for agents

**On every feature addition, behavior change, architectural update, or file ownership change, update this file in the same change set.**

At minimum, keep these sections current:
1. `Current architecture map`
2. `Engineering rules` (if conventions evolve)
3. `Page composition patterns` (if route/component patterns change)
4. `Commands` (if scripts change)

Do not leave `AGENTS.md` stale.
