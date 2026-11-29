const isLocalHost = (hostname: string): boolean => (
	hostname === "localhost"
	|| hostname === "127.0.0.1"
	|| hostname === "::1"
);

export const isTrustedHostname = (hostname: string, baseDomain: string): boolean => {
	const normalizedHost = hostname.trim().toLowerCase();
	const normalizedBase = baseDomain.trim().toLowerCase();

	if (!normalizedHost || !normalizedBase) return false;
	if (normalizedHost === normalizedBase) return true;
	if (normalizedHost.endsWith(`.${normalizedBase}`)) return true;
	return isLocalHost(normalizedHost);
};

const isTrustedProtocol = (protocol: string, hostname: string): boolean => {
	if (protocol === "https:") return true;
	return protocol === "http:" && isLocalHost(hostname);
};

export const resolveSafeReturnTo = (
	rawReturnTo: string | null,
	requestUrl: URL,
	baseDomain: string,
): string => {
	if (!rawReturnTo) return "/";

	let parsedUrl: URL;
	try {
		parsedUrl = new URL(rawReturnTo, requestUrl);
	} catch (error) {
		console.error("Invalid returnTo URL.", error);
		return "/";
	}

	if (parsedUrl.origin === requestUrl.origin) {
		return `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
	}

	if (!isTrustedHostname(parsedUrl.hostname, baseDomain)) {
		return "/";
	}

	if (!isTrustedProtocol(parsedUrl.protocol, parsedUrl.hostname)) {
		return "/";
	}

	return parsedUrl.toString();
};

export const getCorsOrigin = (request: Request, baseDomain: string): string | null => {
	const originHeader = request.headers.get("Origin");
	if (!originHeader) {
		return null;
	}

	let originUrl: URL;
	try {
		originUrl = new URL(originHeader);
	} catch (error) {
		console.error("Invalid Origin header.", error);
		return null;
	}

	if (!isTrustedHostname(originUrl.hostname, baseDomain)) {
		return null;
	}

	if (!isTrustedProtocol(originUrl.protocol, originUrl.hostname)) {
		return null;
	}

	return originUrl.origin;
};

export const appendCorsHeaders = (headers: Headers, corsOrigin: string | null): void => {
	if (!corsOrigin) return;

	headers.set("Access-Control-Allow-Origin", corsOrigin);
	headers.set("Access-Control-Allow-Credentials", "true");

	const vary = headers.get("Vary");
	headers.set("Vary", vary ? `${vary}, Origin` : "Origin");
};
