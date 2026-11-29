# framework-site

Personal Astro site for darketomaly.com.

## Commands

| Command | Action |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start local dev server |
| `npm run build` | Build static site into `dist/` |
| `npm run preview` | Preview the latest build |
| `npm run bp` | Run build, then preview |
| `npm run astro -- --help` | Show Astro CLI help |

## Structure

- `src/layouts/SiteLayout.astro`: shared document shell (head, fonts, SEO, router, header).
- `src/components/SiteHeader.astro`: reusable top navigation and social links.
- `src/components/ToolEmbed.astro`: reusable embedded-tool frame with splash loader.
- `src/components/ToolsDropdownCloseScript.astro`: shared dropdown behavior.
- `src/styles/site-shared.css`: base/shared styles used by all pages.
- `src/styles/home.css`: home-page specific styles.
- `src/styles/tool-embed.css`: tool-page specific styles.

## Adding a new tool page

Create a file in `src/pages/tools/` and compose `SiteLayout` + `ToolEmbed`:

```astro
---
import ToolEmbed from "../../components/ToolEmbed.astro";
import SiteLayout from "../../layouts/SiteLayout.astro";
---

<SiteLayout showBackLink={true} bodyClass="tool-page">
	<ToolEmbed src="https://your-tool-url.example" title="Tool Title" />
</SiteLayout>
```
