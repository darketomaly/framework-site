import type { APIRoute } from "astro";
import { getAuthBaseDomain, getCookieConfig } from "../../../lib/auth/config";
import { appendCorsHeaders, getCorsOrigin, resolveSafeReturnTo } from "../../../lib/auth/domain";
import { buildExpiredAuthCookieOptions, SESSION_COOKIE_NAME } from "../../../lib/auth/session";

export const prerender = false;

const createJsonResponse = (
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

const createPreflightResponse = (corsOrigin: string | null): Response => {
	const headers = new Headers();
	appendCorsHeaders(headers, corsOrigin);
	headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
	headers.set("Access-Control-Allow-Headers", "Content-Type");
	headers.set("Access-Control-Max-Age", "600");
	return new Response(null, { status: 204, headers });
};

export const OPTIONS: APIRoute = async ({ request }) => {
	const baseDomain = getAuthBaseDomain();
	const corsOrigin = getCorsOrigin(request, baseDomain);
	return createPreflightResponse(corsOrigin);
};

export const GET: APIRoute = async ({ request, url, cookies, redirect }) => {
	try {
		const cookieConfig = getCookieConfig();
		const requestUrl = new URL(request.url);
		const returnTo = resolveSafeReturnTo(url.searchParams.get("returnTo"), requestUrl, cookieConfig.baseDomain);
		cookies.set(SESSION_COOKIE_NAME, "", buildExpiredAuthCookieOptions(cookieConfig));
		return redirect(returnTo, 302);
	} catch (error) {
		console.error("Unable to clear auth session.", error);
		return new Response("Unable to log out right now.", { status: 500 });
	}
};

export const POST: APIRoute = async ({ request, cookies }) => {
	try {
		const cookieConfig = getCookieConfig();
		const corsOrigin = getCorsOrigin(request, cookieConfig.baseDomain);
		cookies.set(SESSION_COOKIE_NAME, "", buildExpiredAuthCookieOptions(cookieConfig));

		return createJsonResponse({
			authenticated: false,
			loggedOut: true,
		}, 200, corsOrigin);
	} catch (error) {
		console.error("Unable to clear auth session.", error);
		const corsOrigin = getCorsOrigin(request, getAuthBaseDomain());
		return createJsonResponse({
			authenticated: false,
			error: "Unable to log out right now.",
		}, 500, corsOrigin);
	}
};
