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
  - Runtime auth/cookie/domain environment parsing and validation.
- `src/lib/auth/domain.ts`
  - Trusted-domain checks, return URL safety checks, and CORS origin handling.
- `src/lib/auth/github.ts`
  - GitHub OAuth exchange + GitHub user data fetch helpers.
- `src/lib/auth/session.ts`
  - Signed token session/OAuth-state helpers and cookie option builders.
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
  - Validates OAuth state, exchanges code, and creates the shared auth session cookie.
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

## Notes iframe verification

The companion Notes roadmap has completed **3A.1-3D.1 locally**, including native editing/keyboard UX while preserving working renaming. Notes has scoped touch/camera ownership, responsive chrome and composition-safe Done/Bold with temporary caret reveal excluded from canonical camera/preferences/geometry. `notes\Live sync plan.md` owns evidence and physical-device gaps; **3E.1/3F.1 and live phase 4 remain unstarted**. The user confirmed Notes LAN access through `npm run bph`, which does not prove authenticated iframe or native mobile clipboard/keyboard behavior.

The historical audit's fixed `100dvh - 68px` sizing left **288 x 396** Notes pixels at **320 x 480**, or **448 x 236** in landscape. Both Notes routes now use `viewport-fit=cover` and a Notes-only `100dvh` flex body: the actual wrapping header consumes its intrinsic height and `ToolEmbed` flexes into the safe-area remainder. Header links remain available in ordinary layouts; host touch controls are 44 x 44. When the Notes iframe is focused, viewport scale is approximately 1 and visual height is at least 80px below `innerHeight`, the scoped controller fits the same shell to the parent's visual height/top. Below 320px it temporarily hides the host header to retain editing space; closing the keyboard restores it. Pagehide/route transitions clear state/listeners, and pageshow reinitializes. Other tools and parent auth inputs are unaffected. Accessibility zoom remains native. No iframe reload, protocol, authentication or clipboard-policy change is introduced; board/title URL sync and Notes-only `clipboard-write 'src'` remain active.

Companion `notes\tests\framework-host.e2e.ts` has nine actual-built-host cases: two deep-link/Home/saving/clipboard, five width/rotation and two Notes-route keyboard/Done/retention regressions. The keyboard cases demonstrated the old iframe ending at 840px under a 260px simulated viewport; the corrected shell ends within 261px, restores the header, saves once through Done and retains URL/timeOrigin without reload. Native iframe policy requires clipboard write and denies clipboard read; its write mock never changes the shared clipboard. Host auth/Notes APIs are mocked, not production OAuth/cookie evidence. Viewport simulation is not OS keyboard proof. Physical iOS/iPadOS Safari and Android keyboard/autocorrect/clipboard/file and authenticated host sign-off remain 3F.1.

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
    npm.cmd exec -- playwright test mobile-editing.e2e.ts responsive-chrome.e2e.ts framework-host.e2e.ts --workers=1
}
```

The variable enables all nine host cases; without it they explicitly skip. Stop only the owned helper before rebuilding or when verification ends; cached server modules must not refer to assets removed by an intervening build. Deploy/rebuild the site alongside Notes for responsive/keyboard iframe sizing and Notes-only clipboard delegation. No new dependency/configuration is required. The historical runtime audit reported **seven findings (four moderate, three high)** across then-current Astro/CSS-selector, undici, Vite and Zod dependencies; those are historical advisory counts, not newly verified application exploits. Supported remediation and renewed checks remain production-readiness work, not an automatic forced downgrade. `Live sync plan.md` owns the handoff; live transport is not started.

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
