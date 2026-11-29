import { createHmac, timingSafeEqual } from "node:crypto";

const encodeBase64Url = (value: string): string => Buffer.from(value, "utf8").toString("base64url");
const decodeBase64Url = (value: string): string => Buffer.from(value, "base64url").toString("utf8");

const signPayload = (payload: string, secret: string): string => {
	return createHmac("sha256", secret).update(payload).digest("base64url");
};

export const createSignedToken = <T>(payload: T, secret: string): string => {
	const encodedPayload = encodeBase64Url(JSON.stringify(payload));
	const signature = signPayload(encodedPayload, secret);
	return `${encodedPayload}.${signature}`;
};

const isSignatureMatch = (signature: string, expectedSignature: string): boolean => {
	const actual = Buffer.from(signature, "utf8");
	const expected = Buffer.from(expectedSignature, "utf8");
	if (actual.length !== expected.length) return false;
	return timingSafeEqual(actual, expected);
};

export const readSignedToken = <T>(token: string, secret: string): T | null => {
	const [encodedPayload, signature, ...remaining] = token.split(".");
	if (!encodedPayload || !signature || remaining.length > 0) {
		return null;
	}

	const expectedSignature = signPayload(encodedPayload, secret);
	if (!isSignatureMatch(signature, expectedSignature)) {
		return null;
	}

	try {
		return JSON.parse(decodeBase64Url(encodedPayload)) as T;
	} catch (error) {
		console.error("Failed to parse signed token payload.", error);
		return null;
	}
};
