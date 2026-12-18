import type { VerifiedNotificationContact } from "./session";

const EMAIL_LOOKUP_TIMEOUT_MS = 10_000;

interface GithubEmailEntry {
	email: string
	primary: boolean
	verified: boolean
}

const isEmailEntry = (value: unknown): value is GithubEmailEntry => {
	if (!value || typeof value !== "object") return false;
	return "email" in value && typeof value.email === "string"
		&& value.email.length <= 320 && /^[^@\s]+@[^@\s]+$/.test(value.email)
		&& "primary" in value && typeof value.primary === "boolean"
		&& "verified" in value && typeof value.verified === "boolean";
};

export const fetchVerifiedGithubContact = async (
	accessToken: string,
): Promise<VerifiedNotificationContact | null> => {
	try {
		const response = await fetch("https://api.github.com/user/emails", {
			headers: {
				Authorization: `Bearer ${accessToken}`,
				Accept: "application/vnd.github+json",
				"User-Agent": "darketomaly-auth",
			},
			signal: AbortSignal.timeout(EMAIL_LOOKUP_TIMEOUT_MS),
		});
		if (!response.ok) {
			console.error("GitHub verified-email lookup failed.", { status: response.status });
			return null;
		}

		const entries: unknown = await response.json();
		if (!Array.isArray(entries) || !entries.every(isEmailEntry)) {
			console.error("GitHub verified-email lookup returned an invalid response.");
			return null;
		}

		const selected = entries.find((entry) => entry.primary && entry.verified)
			?? entries.find((entry) => entry.verified);
		return { email: selected?.email ?? null, checkedAt: Date.now() };
	} catch (error) {
		if (!(error instanceof TypeError || error instanceof SyntaxError
			|| (error instanceof DOMException && ["AbortError", "TimeoutError"].includes(error.name)))) {
			throw error;
		}
		console.error("GitHub verified-email lookup could not complete.", { reason: error.name });
		return null;
	}
};
