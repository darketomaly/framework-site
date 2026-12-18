import { parseSessionVersion } from "./session-version.ts";

const readRequiredEnv = (value: string | undefined, key: string): string => {
	const normalized = value?.trim();
	if (!normalized) {
		throw new Error(`${key} is required.`);
	}

	return normalized;
};

const parseBooleanEnv = (value: string | undefined, fallback: boolean): boolean => {
	if (value === undefined || value.trim() === "") {
		return fallback;
	}

	const normalized = value.trim().toLowerCase();
	if (normalized === "true") return true;
	if (normalized === "false") return false;

	throw new Error('AUTH_COOKIE_SECURE must be "true" or "false" when defined.');
};

const isLocalHost = (hostname: string): boolean => (
	hostname === "localhost"
	|| hostname === "127.0.0.1"
	|| hostname === "::1"
);

const normalizeCookieDomain = (value: string): string => {
	const normalized = value.trim().toLowerCase();
	const noLeadingDot = normalized.startsWith(".") ? normalized.slice(1) : normalized;

	if (!noLeadingDot) {
		throw new Error("AUTH_COOKIE_DOMAIN cannot be empty.");
	}

	if (noLeadingDot.includes("/") || noLeadingDot.includes(":") || noLeadingDot.includes(" ")) {
		throw new Error("AUTH_COOKIE_DOMAIN must be a valid hostname without protocol, path, or port.");
	}

	if (isLocalHost(noLeadingDot)) {
		throw new Error("AUTH_COOKIE_DOMAIN must not be localhost. Omit it for local development.");
	}

	return `.${noLeadingDot}`;
};

const resolveCookieDomain = (baseDomain: string): string | undefined => {
	const configuredDomain = (process.env.AUTH_COOKIE_DOMAIN ?? import.meta.env?.AUTH_COOKIE_DOMAIN)?.trim();
	if (configuredDomain) {
		return normalizeCookieDomain(configuredDomain);
	}

	return isLocalHost(baseDomain) ? undefined : `.${baseDomain}`;
};

export interface CookieConfig {
	cookieDomain?: string
	cookieSecure: boolean
	baseDomain: string
}

export interface SessionConfig extends CookieConfig {
	sessionSecret: string
	sessionVersion: number
}

export interface GithubOAuthConfig {
	githubClientId: string
	githubClientSecret: string
	githubRedirectUri?: string
}

export const getAuthBaseDomain = (): string => {
	const baseDomain = (process.env.AUTH_BASE_DOMAIN ?? import.meta.env?.AUTH_BASE_DOMAIN)?.trim().toLowerCase();
	if (!baseDomain) {
		return "darketomaly.com";
	}

	return baseDomain;
};

export const getCookieConfig = (): CookieConfig => {
	const baseDomain = getAuthBaseDomain();
	return {
		baseDomain,
		cookieDomain: resolveCookieDomain(baseDomain),
		cookieSecure: parseBooleanEnv(
			process.env.AUTH_COOKIE_SECURE ?? import.meta.env?.AUTH_COOKIE_SECURE,
			import.meta.env?.PROD ?? process.env.NODE_ENV === "production",
		),
	};
};

export const getSessionConfig = (): SessionConfig => {
	const sessionSecret = readRequiredEnv(
		process.env.AUTH_SESSION_SECRET ?? import.meta.env?.AUTH_SESSION_SECRET,
		"AUTH_SESSION_SECRET",
	);
	if (sessionSecret.length < 32) {
		throw new Error("AUTH_SESSION_SECRET must be at least 32 characters.");
	}

	return {
		...getCookieConfig(),
		sessionSecret,
		sessionVersion: parseSessionVersion(process.env.AUTH_SESSION_VERSION ?? import.meta.env?.AUTH_SESSION_VERSION),
	};
};

export const getGithubOAuthConfig = (): GithubOAuthConfig => ({
	githubClientId: readRequiredEnv(process.env.GITHUB_CLIENT_ID ?? import.meta.env?.GITHUB_CLIENT_ID, "GITHUB_CLIENT_ID"),
	githubClientSecret: readRequiredEnv(
		process.env.GITHUB_CLIENT_SECRET ?? import.meta.env?.GITHUB_CLIENT_SECRET,
		"GITHUB_CLIENT_SECRET",
	),
	githubRedirectUri: (process.env.GITHUB_OAUTH_REDIRECT_URI ?? import.meta.env?.GITHUB_OAUTH_REDIRECT_URI)?.trim() || undefined,
});

export const getAuthContactEndpointUrl = (): string => (
	process.env.AUTH_CONTACTS_API_URL
	?? import.meta.env?.AUTH_CONTACTS_API_URL
	?? "https://api.darketomaly.com/v1/auth/contact"
);
