import { randomBytes } from "node:crypto";
import type { APIRoute } from "astro";
import { getGithubOAuthConfig, getSessionConfig } from "../../../../lib/auth/config.ts";
import { resolveSafeReturnTo } from "../../../../lib/auth/domain.ts";
import { buildGithubAuthorizeUrl } from "../../../../lib/auth/github.ts";
import {
	buildAuthCookieOptions,
	createOAuthStateToken,
	OAUTH_STATE_COOKIE_NAME,
	OAUTH_STATE_TTL_SECONDS,
} from "../../../../lib/auth/session.ts";

export const prerender = false;

export const GET: APIRoute = async ({ request, url, cookies, redirect }) => {
	try {
		const sessionConfig = getSessionConfig();
		const githubConfig = getGithubOAuthConfig();
		const requestUrl = new URL(request.url);
		const returnTo = resolveSafeReturnTo(url.searchParams.get("returnTo"), requestUrl, sessionConfig.baseDomain);
		const state = randomBytes(24).toString("base64url");
		const stateToken = createOAuthStateToken(state, returnTo, sessionConfig.sessionSecret, sessionConfig.sessionVersion);

		cookies.set(
			OAUTH_STATE_COOKIE_NAME,
			stateToken,
			buildAuthCookieOptions(sessionConfig, OAUTH_STATE_TTL_SECONDS),
		);

		const redirectUri = githubConfig.githubRedirectUri
			?? new URL("/api/auth/github/callback", requestUrl).toString();

		const githubAuthorizeUrl = buildGithubAuthorizeUrl(
			githubConfig.githubClientId,
			redirectUri,
			state,
		);

		return redirect(githubAuthorizeUrl, 302);
	} catch (error) {
		console.error("Unable to start GitHub OAuth login.", error);
		return new Response("GitHub login is not available right now.", { status: 500 });
	}
};
