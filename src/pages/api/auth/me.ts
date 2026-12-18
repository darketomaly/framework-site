import type { APIRoute } from "astro";
import { getAuthBaseDomain, getSessionConfig } from "../../../lib/auth/config.ts";
import { appendCorsHeaders, getCorsOrigin } from "../../../lib/auth/domain.ts";
import {
	buildExpiredAuthCookieOptions,
	readSessionToken,
	SESSION_COOKIE_NAME,
} from "../../../lib/auth/session.ts";

export const prerender = false;

const createAuthResponse = (
	body: Record<string, unknown>,
	status: number,
	corsOrigin: string | null,
): Response => {
	const headers = new Headers({
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "no-store",
	});

	appendCorsHeaders(headers, corsOrigin);
	return new Response(JSON.stringify(body), { status, headers });
};

const createPreflightResponse = (corsOrigin: string | null, methods: string): Response => {
	const headers = new Headers();
	appendCorsHeaders(headers, corsOrigin);
	headers.set("Access-Control-Allow-Methods", methods);
	headers.set("Access-Control-Allow-Headers", "Content-Type");
	headers.set("Access-Control-Max-Age", "600");
	return new Response(null, { status: 204, headers });
};

export const OPTIONS: APIRoute = async ({ request }) => {
	const baseDomain = getAuthBaseDomain();
	const corsOrigin = getCorsOrigin(request, baseDomain);
	return createPreflightResponse(corsOrigin, "GET, OPTIONS");
};

export const GET: APIRoute = async ({ request, cookies }) => {
	try {
		const sessionConfig = getSessionConfig();
		const corsOrigin = getCorsOrigin(request, sessionConfig.baseDomain);
		const sessionToken = cookies.get(SESSION_COOKIE_NAME)?.value;

		if (!sessionToken) {
			return createAuthResponse({ authenticated: false }, 200, corsOrigin);
		}

		const user = readSessionToken(sessionToken, sessionConfig.sessionSecret, sessionConfig.sessionVersion);
		if (!user) {
			cookies.set(SESSION_COOKIE_NAME, "", buildExpiredAuthCookieOptions(sessionConfig));
			return createAuthResponse({ authenticated: false }, 200, corsOrigin);
		}

		return createAuthResponse({
			authenticated: true,
			user,
		}, 200, corsOrigin);
	} catch (error) {
		console.error("Unable to read auth session.", error);
		const corsOrigin = getCorsOrigin(request, getAuthBaseDomain());
		return createAuthResponse({
			authenticated: false,
			error: "Unable to read auth session right now.",
		}, 500, corsOrigin);
	}
};
