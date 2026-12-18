import assert from "node:assert/strict";
import { test } from "node:test";
import { createSignedToken } from "../../src/lib/auth/token.ts";
import { parseSessionVersion } from "../../src/lib/auth/session-version.ts";
import {
	createOAuthStateToken,
	createSessionToken,
	readOAuthStateToken,
	readSessionToken,
} from "../../src/lib/auth/session.ts";

const secret = "test-session-secret-that-is-at-least-32-characters";
const now = Date.now();
const user = { id: 777, login: "test-user", name: null, email: null, avatarUrl: null };
const legacyPayload = { iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 3600, user };

test("a session-version bump rejects legacy and old sessions but accepts a new sign-in", () => {
	const legacy = createSignedToken(legacyPayload, secret);
	const old = createSessionToken(user, secret, { version: 1 }, now);
	const renewed = createSessionToken(user, secret, { version: 2 }, now);
	assert.deepEqual(readSessionToken(legacy, secret, 1, now), user);
	assert.equal(readSessionToken(legacy, secret, 2, now), null);
	assert.equal(readSessionToken(old, secret, 2, now), null);
	assert.deepEqual(readSessionToken(renewed, secret, 2, now), user);
	assert.equal(readSessionToken(renewed, secret, 1, now), null);
});

test("malformed versions cannot bypass the configured session version", () => {
	for (const version of [null, "1", 0, -1, 1.5, {}, true]) {
		const token = createSignedToken({ ...legacyPayload, version }, secret);
		assert.equal(readSessionToken(token, secret, 1, now), null);
	}
});

test("version changes also invalidate an in-progress OAuth state", () => {
	const state = createOAuthStateToken("csrf-state", "/tools/notes", secret, 1, now);
	assert.equal(readOAuthStateToken(state, secret, 2, now), null);
	const current = createOAuthStateToken("new-state", "/tools/notes", secret, 2, now);
	assert.equal(readOAuthStateToken(current, secret, 2, now)?.state, "new-state");
});

test("session-version configuration has a strict cross-service integer range", () => {
	for (const value of [undefined, "", " "]) assert.equal(parseSessionVersion(value), 1);
	assert.equal(parseSessionVersion(" 2 "), 2);
	assert.equal(parseSessionVersion("2147483647"), 2147483647);
	for (const value of ["0", "-1", "01", "+2", "2.0", "2e1", "2147483648", "invalid"]) {
		assert.throws(() => parseSessionVersion(value), /AUTH_SESSION_VERSION/);
	}
});
