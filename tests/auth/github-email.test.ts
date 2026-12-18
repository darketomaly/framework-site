import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchGithubUser } from "../../src/lib/auth/github.ts";
import { fetchVerifiedGithubContact } from "../../src/lib/auth/github-email.ts";
import { syncNotificationContact } from "../../src/lib/auth/contact-sync.ts";

test("sign-in verifies the address even when the profile already exposes another email", async (t) => {
	const calls: string[] = [];
	t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
		calls.push(String(input));
		assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer unit-token");
		return Response.json(String(input).endsWith("/user")
			? { id: 777, login: "test-user", email: "public@example.test" }
			: [
				{ email: "unverified@example.test", primary: true, verified: false },
				{ email: "verified@example.test", primary: false, verified: true },
			]);
	});

	const identity = await fetchGithubUser("unit-token");
	assert.equal(identity.user.email, "verified@example.test");
	assert.equal(identity.notificationContact?.email, "verified@example.test");
	assert.equal(calls.length, 2);
});

test("primary verified email wins over other verified addresses", async (t) => {
	t.mock.method(globalThis, "fetch", async () => Response.json([
		{ email: "other@example.test", primary: false, verified: true },
		{ email: "primary@example.test", primary: true, verified: true },
	]));
	assert.equal((await fetchVerifiedGithubContact("unit-token"))?.email, "primary@example.test");
});

test("a confirmed absence can clear the saved address; failures cannot", async (t) => {
	t.mock.method(console, "error", () => {});
	for (const entries of [[], [{ email: "pending@example.test", primary: true, verified: false }]]) {
		t.mock.method(globalThis, "fetch", async () => Response.json(entries));
		assert.equal((await fetchVerifiedGithubContact("unit-token"))?.email, null);
	}
	for (const response of [
		new Response(null, { status: 403 }),
		new Response(null, { status: 503 }),
		Response.json({ unexpected: true }),
		Response.json([{ email: "invalid", primary: true, verified: true }]),
		new Response("{", { headers: { "Content-Type": "application/json" } }),
	]) {
		t.mock.method(globalThis, "fetch", async () => response);
		assert.equal(await fetchVerifiedGithubContact("unit-token"), null);
	}
	t.mock.method(globalThis, "fetch", async () => { throw new TypeError("fetch failed"); });
	assert.equal(await fetchVerifiedGithubContact("unit-token"), null);
	t.mock.method(globalThis, "fetch", async () => { throw new DOMException("deadline", "TimeoutError"); });
	assert.equal(await fetchVerifiedGithubContact("unit-token"), null);
});

test("contact sync never follows redirects or sends a cookie over public HTTP", async (t) => {
	t.mock.method(console, "error", () => {});
	let calls = 0;
	t.mock.method(globalThis, "fetch", async (_input: RequestInfo | URL, init?: RequestInit) => {
		calls++;
		assert.equal(init?.redirect, "error");
		assert.ok(init?.signal);
		assert.equal(new Headers(init.headers).get("Cookie"), "darketomaly_session=signed-token");
		assert.equal(init.body, undefined);
		return new Response(null, { status: 204 });
	});
	assert.equal(await syncNotificationContact("http://api.example.test/v1/auth/contact", "signed-token", 777), false);
	assert.equal(calls, 0);
	assert.equal(await syncNotificationContact("http://127.0.0.1:4321/v1/auth/contact", "signed-token", 777), true);
	assert.equal(calls, 1);
});
