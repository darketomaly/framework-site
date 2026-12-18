import type { APIRoute } from "astro";
import { getAuthContactEndpointUrl, getGithubOAuthConfig, getSessionConfig } from "../../../../lib/auth/config.ts";
import { exchangeGithubCodeForToken, fetchGithubUser } from "../../../../lib/auth/github.ts";
import { syncNotificationContact } from "../../../../lib/auth/contact-sync.ts";
import {
	buildAuthCookieOptions,
	buildExpiredAuthCookieOptions,
	createSessionToken,
	OAUTH_STATE_COOKIE_NAME,
	readOAuthStateToken,
	SESSION_COOKIE_NAME,
	SESSION_TTL_SECONDS,
} from "../../../../lib/auth/session.ts";

export const prerender = false;

export const GET: APIRoute = async ({ request, url, cookies, redirect }) => {
	try {
		const sessionConfig = getSessionConfig();
		const githubConfig = getGithubOAuthConfig();
		const requestUrl = new URL(request.url);
		const callbackState = url.searchParams.get("state");
		const code = url.searchParams.get("code");
		const stateCookie = cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

		if (!callbackState || !code || !stateCookie) {
			cookies.set(OAUTH_STATE_COOKIE_NAME, "", buildExpiredAuthCookieOptions(sessionConfig));
			return new Response("Invalid GitHub OAuth callback request.", { status: 400 });
		}

		const oauthState = readOAuthStateToken(stateCookie, sessionConfig.sessionSecret, sessionConfig.sessionVersion);
		if (!oauthState || oauthState.state !== callbackState) {
			cookies.set(OAUTH_STATE_COOKIE_NAME, "", buildExpiredAuthCookieOptions(sessionConfig));
			return new Response("GitHub OAuth state validation failed.", { status: 400 });
		}

		const redirectUri = githubConfig.githubRedirectUri
			?? new URL("/api/auth/github/callback", requestUrl).toString();
		const accessToken = await exchangeGithubCodeForToken(
			githubConfig.githubClientId,
			githubConfig.githubClientSecret,
			code,
			redirectUri,
		);

		const { user, notificationContact } = await fetchGithubUser(accessToken);
		const sessionToken = createSessionToken(user, sessionConfig.sessionSecret, {
			version: sessionConfig.sessionVersion,
			notificationContact,
		});

		cookies.set(
			SESSION_COOKIE_NAME,
			sessionToken,
			buildAuthCookieOptions(sessionConfig, SESSION_TTL_SECONDS),
		);
		cookies.set(OAUTH_STATE_COOKIE_NAME, "", buildExpiredAuthCookieOptions(sessionConfig));

		if (notificationContact) {
			await syncNotificationContact(getAuthContactEndpointUrl(), sessionToken, user.id);
		}

		return redirect(oauthState.returnTo, 302);
	} catch (error) {
		console.error("Unable to complete GitHub OAuth callback.", error);
		return new Response("Unable to complete GitHub login right now.", { status: 500 });
	}
};
