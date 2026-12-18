import type { CookieConfig } from "./config";
import { createSignedToken, readSignedToken } from "./token.ts";
import { DEFAULT_SESSION_VERSION, hasCurrentSessionVersion } from "./session-version.ts";

export const SESSION_COOKIE_NAME = "darketomaly_session";
export const OAUTH_STATE_COOKIE_NAME = "darketomaly_oauth_state";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
export const OAUTH_STATE_TTL_SECONDS = 60 * 10;

export interface AuthUser {
	id: number
	login: string
	name: string | null
	email: string | null
	avatarUrl: string | null
}

interface SessionTokenPayload {
	iat: number
	exp: number
	version?: number
	user: AuthUser
	notificationContact?: VerifiedNotificationContact
}

interface OAuthStateTokenPayload {
	iat: number
	exp: number
	version?: number
	state: string
	returnTo: string
}

export interface VerifiedNotificationContact {
	email: string | null
	checkedAt: number
}

interface SessionTokenOptions {
	version: number
	notificationContact?: VerifiedNotificationContact | null
}

export const buildAuthCookieOptions = (config: CookieConfig, maxAge: number) => ({
	httpOnly: true,
	secure: config.cookieSecure,
	sameSite: "lax" as const,
	path: "/",
	maxAge,
	...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
});

export const buildExpiredAuthCookieOptions = (config: CookieConfig) => ({
	...buildAuthCookieOptions(config, 0),
	expires: new Date(0),
});

export const createSessionToken = (
	user: AuthUser,
	sessionSecret: string,
	options: SessionTokenOptions = { version: DEFAULT_SESSION_VERSION },
	nowMs = Date.now(),
): string => {
	const issuedAt = Math.floor(nowMs / 1000);
	return createSignedToken<SessionTokenPayload>({
		iat: issuedAt,
		exp: issuedAt + SESSION_TTL_SECONDS,
		version: options.version,
		user,
		...(options.notificationContact ? { notificationContact: options.notificationContact } : {}),
	}, sessionSecret);
};

const isAuthUser = (value: unknown): value is AuthUser => {
	if (!value || typeof value !== "object") return false;

	const candidate = value as Record<string, unknown>;
	return (
		typeof candidate.id === "number"
		&& typeof candidate.login === "string"
		&& (typeof candidate.name === "string" || candidate.name === null)
		&& (typeof candidate.email === "string" || candidate.email === null)
		&& (typeof candidate.avatarUrl === "string" || candidate.avatarUrl === null)
	);
};

export const readSessionToken = (
	token: string,
	sessionSecret: string,
	requiredVersion = DEFAULT_SESSION_VERSION,
	nowMs = Date.now(),
): AuthUser | null => {
	const payload = readSignedToken<SessionTokenPayload>(token, sessionSecret);
	if (!payload || !isAuthUser(payload.user) || !hasCurrentSessionVersion(payload.version, requiredVersion)) {
		return null;
	}

	const currentUnix = Math.floor(nowMs / 1000);
	if (payload.exp <= currentUnix) {
		return null;
	}

	return payload.user;
};

export const createOAuthStateToken = (
	state: string,
	returnTo: string,
	sessionSecret: string,
	version = DEFAULT_SESSION_VERSION,
	nowMs = Date.now(),
): string => {
	const issuedAt = Math.floor(nowMs / 1000);
	return createSignedToken<OAuthStateTokenPayload>({
		iat: issuedAt,
		exp: issuedAt + OAUTH_STATE_TTL_SECONDS,
		version,
		state,
		returnTo,
	}, sessionSecret);
};

const isOAuthStatePayload = (value: unknown): value is OAuthStateTokenPayload => {
	if (!value || typeof value !== "object") return false;
	const candidate = value as Record<string, unknown>;

	return (
		typeof candidate.iat === "number"
		&& typeof candidate.exp === "number"
		&& typeof candidate.state === "string"
		&& typeof candidate.returnTo === "string"
	);
};

export const readOAuthStateToken = (
	token: string,
	sessionSecret: string,
	requiredVersion = DEFAULT_SESSION_VERSION,
	nowMs = Date.now(),
): OAuthStateTokenPayload | null => {
	const payload = readSignedToken<OAuthStateTokenPayload>(token, sessionSecret);
	if (!payload || !isOAuthStatePayload(payload) || !hasCurrentSessionVersion(payload.version, requiredVersion)) {
		return null;
	}

	const currentUnix = Math.floor(nowMs / 1000);
	if (payload.exp <= currentUnix) {
		return null;
	}

	return payload;
};
