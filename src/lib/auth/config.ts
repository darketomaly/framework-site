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
	const configuredDomain = import.meta.env.AUTH_COOKIE_DOMAIN?.trim();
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
}

export interface GithubOAuthConfig {
	githubClientId: string
	githubClientSecret: string
	githubRedirectUri?: string
}

export const getAuthBaseDomain = (): string => {
	const baseDomain = import.meta.env.AUTH_BASE_DOMAIN?.trim().toLowerCase();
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
		cookieSecure: parseBooleanEnv(import.meta.env.AUTH_COOKIE_SECURE, import.meta.env.PROD),
	};
};

export const getSessionConfig = (): SessionConfig => {
	const sessionSecret = readRequiredEnv(import.meta.env.AUTH_SESSION_SECRET, "AUTH_SESSION_SECRET");
	if (sessionSecret.length < 32) {
		throw new Error("AUTH_SESSION_SECRET must be at least 32 characters.");
	}

	return {
		...getCookieConfig(),
		sessionSecret,
	};
};

export const getGithubOAuthConfig = (): GithubOAuthConfig => ({
	githubClientId: readRequiredEnv(import.meta.env.GITHUB_CLIENT_ID, "GITHUB_CLIENT_ID"),
	githubClientSecret: readRequiredEnv(import.meta.env.GITHUB_CLIENT_SECRET, "GITHUB_CLIENT_SECRET"),
	githubRedirectUri: import.meta.env.GITHUB_OAUTH_REDIRECT_URI?.trim() || undefined,
});
