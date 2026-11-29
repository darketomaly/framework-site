/// <reference types="astro/client" />

interface ImportMetaEnv {
	readonly AUTH_BASE_DOMAIN?: string
	readonly AUTH_COOKIE_DOMAIN?: string
	readonly AUTH_COOKIE_SECURE?: string
	readonly AUTH_SESSION_SECRET?: string
	readonly GITHUB_CLIENT_ID?: string
	readonly GITHUB_CLIENT_SECRET?: string
	readonly GITHUB_OAUTH_REDIRECT_URI?: string
}

interface ImportMeta {
	readonly env: ImportMetaEnv
}
