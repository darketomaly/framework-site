import { SESSION_COOKIE_NAME } from "./session.ts";

const CONTACT_SYNC_TIMEOUT_MS = 5_000;

const isLoopback = (hostname: string): boolean => (
	["localhost", "127.0.0.1", "[::1]"].includes(hostname)
);

export const syncNotificationContact = async (
	endpoint: string,
	sessionToken: string,
	userId: number,
): Promise<boolean> => {
	try {
		const url = new URL(endpoint);
		if (url.username || url.password || url.search || url.hash
			|| (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopback(url.hostname)))) {
			console.error("Notification contact endpoint must use HTTPS, or HTTP on loopback.");
			return false;
		}

		const response = await fetch(url, {
			method: "POST",
			headers: { Cookie: `${SESSION_COOKIE_NAME}=${sessionToken}` },
			redirect: "error",
			signal: AbortSignal.timeout(CONTACT_SYNC_TIMEOUT_MS),
		});
		if (response.status !== 204) {
			console.error("Notification contact synchronization failed.", { userId, status: response.status });
			return false;
		}
		return true;
	} catch (error) {
		if (!(error instanceof TypeError
			|| (error instanceof DOMException && ["AbortError", "TimeoutError"].includes(error.name)))) {
			throw error;
		}
		console.error("Notification contact synchronization could not complete.", { userId, reason: error.name });
		return false;
	}
};
