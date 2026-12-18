import assert from "node:assert/strict";
import { test } from "node:test";
import { createContext } from "astro/middleware";
import { GET as callback } from "../../src/pages/api/auth/github/callback.ts";
import { GET as me } from "../../src/pages/api/auth/me.ts";
import {
	createOAuthStateToken,
	createSessionToken,
	OAUTH_STATE_COOKIE_NAME,
	readSessionToken,
	SESSION_COOKIE_NAME,
} from "../../src/lib/auth/session.ts";
import { readSignedToken } from "../../src/lib/auth/token.ts";

const secret = "test-session-secret-that-is-at-least-32-characters";
const user = { id: 777, login: "test-user", name: null, email: "verified@example.test", avatarUrl: null };

for (const outcome of ["stored", "unavailable", "timeout", "email-lookup-failed", "no-verified-email"]) {
	test(`OAuth completes without widening trust when contact outcome is ${outcome}`, async (t) => {
		const changes = {
			AUTH_SESSION_SECRET: secret,
			AUTH_SESSION_VERSION: "2",
			GITHUB_CLIENT_ID: "unit-client",
			GITHUB_CLIENT_SECRET: "unit-client-secret",
			AUTH_CONTACTS_API_URL: "https://api.example.test/v1/auth/contact",
		};
		for (const [key, value] of Object.entries(changes)) {
			const previous = process.env[key];
			process.env[key] = value;
			t.after(() => {
				if (previous === undefined) delete process.env[key];
				else process.env[key] = previous;
			});
		}
		const errors: unknown[][] = [];
		t.mock.method(console, "error", (...args: unknown[]) => { errors.push(args); });
		let contactRequests = 0;
		t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			if (url === "https://github.com/login/oauth/access_token") {
				return Response.json({ access_token: "unit-access-token" });
			}
			if (url === "https://api.github.com/user") return Response.json({ ...user, email: "public@example.test" });
			if (url === "https://api.github.com/user/emails") {
				if (outcome === "email-lookup-failed") return new Response(null, { status: 403 });
				return Response.json(outcome === "no-verified-email" ? [] : [
					{ email: user.email, primary: true, verified: true },
				]);
			}
			assert.equal(url, changes.AUTH_CONTACTS_API_URL);
			contactRequests++;
			const token = new Headers(init?.headers).get("Cookie")?.slice(`${SESSION_COOKIE_NAME}=`.length);
			assert.ok(token);
			assert.equal(readSessionToken(token, secret, 2)?.id, user.id);
			const payload = readSignedToken<{ notificationContact: { email: string | null } }>(token, secret);
			assert.equal(payload?.notificationContact.email, outcome === "no-verified-email" ? null : user.email);
			if (outcome === "timeout") throw new DOMException("deadline", "TimeoutError");
			return new Response(null, { status: outcome === "unavailable" ? 503 : 204 });
		});
		const state = createOAuthStateToken("csrf-state", "/tools/notes?board=test", secret, 2);
		const context = createContext({
			request: new Request("https://darketomaly.com/api/auth/github/callback?state=csrf-state&code=unit-code", {
				headers: { Cookie: `${OAUTH_STATE_COOKIE_NAME}=${state}` },
			}),
			defaultLocale: "en",
		});
		const response = await callback(context);
		assert.equal(response.status, 302);
		assert.equal(response.headers.get("Location"), "/tools/notes?board=test");
		const token = context.cookies.get(SESSION_COOKIE_NAME)?.value;
		assert.ok(token);
		assert.equal(readSessionToken(token, secret, 2)?.id, user.id);
		assert.equal(contactRequests, outcome === "email-lookup-failed" ? 0 : 1);
		assert.equal(errors.length > 0, ["unavailable", "timeout", "email-lookup-failed"].includes(outcome));
		assert.doesNotMatch(JSON.stringify(errors), /verified@example|unit-access-token/);
	});
}

test("the session endpoint rejects an older version without refreshing or storing contacts", async (t) => {
	const previousSecret = process.env.AUTH_SESSION_SECRET;
	const previousVersion = process.env.AUTH_SESSION_VERSION;
	process.env.AUTH_SESSION_SECRET = secret;
	process.env.AUTH_SESSION_VERSION = "2";
	t.after(() => {
		if (previousSecret === undefined) delete process.env.AUTH_SESSION_SECRET;
		else process.env.AUTH_SESSION_SECRET = previousSecret;
		if (previousVersion === undefined) delete process.env.AUTH_SESSION_VERSION;
		else process.env.AUTH_SESSION_VERSION = previousVersion;
	});
	t.mock.method(globalThis, "fetch", async () => { throw new Error("Session probes must not call external services."); });
	const context = createContext({
		request: new Request("https://darketomaly.com/api/auth/me", {
			headers: { Cookie: `${SESSION_COOKIE_NAME}=${createSessionToken(user, secret, { version: 1 })}` },
		}),
		defaultLocale: "en",
	});
	const response = await me(context);
	assert.deepEqual(await response.json(), { authenticated: false });
	assert.equal(context.cookies.get(SESSION_COOKIE_NAME)?.value, "");

	const current = createContext({
		request: new Request("https://darketomaly.com/api/auth/me", {
			headers: { Cookie: `${SESSION_COOKIE_NAME}=${createSessionToken(user, secret, {
				version: 2,
				notificationContact: { email: user.email, checkedAt: Date.now() },
			})}` },
		}),
		defaultLocale: "en",
	});
	const currentResponse = await me(current);
	assert.deepEqual(await currentResponse.json(), { authenticated: true, user });
});
