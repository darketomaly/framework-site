import type { AuthUser } from "./session";

const GITHUB_OAUTH_URL = "https://github.com/login/oauth/authorize";
const GITHUB_OAUTH_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_USER_URL = "https://api.github.com/user";
const GITHUB_USER_EMAILS_URL = "https://api.github.com/user/emails";
const USER_AGENT = "darketomaly-auth";

interface AccessTokenResponse {
	access_token?: string
	error?: string
	error_description?: string
}

interface GithubUserResponse {
	id?: number
	login?: string
	name?: string | null
	email?: string | null
	avatar_url?: string | null
}

interface GithubEmailEntry {
	email?: string
	primary?: boolean
	verified?: boolean
}

const readJsonBody = async <T>(response: Response): Promise<T> => {
	try {
		return await response.json() as T;
	} catch (error) {
		throw new Error(`Failed to parse GitHub response JSON. ${(error as Error).message}`);
	}
};

const fetchGithubEmails = async (accessToken: string): Promise<string | null> => {
	const emailsResponse = await fetch(GITHUB_USER_EMAILS_URL, {
		headers: {
			Authorization: `Bearer ${accessToken}`,
			Accept: "application/vnd.github+json",
			"User-Agent": USER_AGENT,
		},
	});

	if (!emailsResponse.ok) {
		return null;
	}

	const emailEntries = await readJsonBody<GithubEmailEntry[]>(emailsResponse);
	const primaryVerified = emailEntries.find((entry) => entry.primary && entry.verified && entry.email);
	if (primaryVerified?.email) return primaryVerified.email;

	const anyVerified = emailEntries.find((entry) => entry.verified && entry.email);
	return anyVerified?.email ?? null;
};

export const buildGithubAuthorizeUrl = (clientId: string, redirectUri: string, state: string): string => {
	const githubAuthorizeUrl = new URL(GITHUB_OAUTH_URL);
	githubAuthorizeUrl.searchParams.set("client_id", clientId);
	githubAuthorizeUrl.searchParams.set("redirect_uri", redirectUri);
	githubAuthorizeUrl.searchParams.set("scope", "read:user user:email");
	githubAuthorizeUrl.searchParams.set("state", state);
	return githubAuthorizeUrl.toString();
};

export const exchangeGithubCodeForToken = async (
	clientId: string,
	clientSecret: string,
	code: string,
	redirectUri: string,
): Promise<string> => {
	const tokenResponse = await fetch(GITHUB_OAUTH_TOKEN_URL, {
		method: "POST",
		headers: {
			Accept: "application/json",
			"Content-Type": "application/x-www-form-urlencoded",
			"User-Agent": USER_AGENT,
		},
		body: new URLSearchParams({
			client_id: clientId,
			client_secret: clientSecret,
			code,
			redirect_uri: redirectUri,
		}),
	});

	if (!tokenResponse.ok) {
		throw new Error(`GitHub token exchange failed with status ${tokenResponse.status}.`);
	}

	const tokenData = await readJsonBody<AccessTokenResponse>(tokenResponse);
	if (!tokenData.access_token) {
		const errorSummary = tokenData.error_description || tokenData.error || "No access token was returned by GitHub.";
		throw new Error(`GitHub token exchange failed. ${errorSummary}`);
	}

	return tokenData.access_token;
};

export const fetchGithubUser = async (accessToken: string): Promise<AuthUser> => {
	const userResponse = await fetch(GITHUB_USER_URL, {
		headers: {
			Authorization: `Bearer ${accessToken}`,
			Accept: "application/vnd.github+json",
			"User-Agent": USER_AGENT,
		},
	});

	if (!userResponse.ok) {
		throw new Error(`GitHub user lookup failed with status ${userResponse.status}.`);
	}

	const userData = await readJsonBody<GithubUserResponse>(userResponse);
	if (typeof userData.id !== "number" || typeof userData.login !== "string") {
		throw new Error("GitHub user response is missing required fields.");
	}

	const profileEmail = typeof userData.email === "string" ? userData.email : null;
	const email = profileEmail ?? await fetchGithubEmails(accessToken);

	return {
		id: userData.id,
		login: userData.login,
		name: typeof userData.name === "string" ? userData.name : null,
		email,
		avatarUrl: typeof userData.avatar_url === "string" ? userData.avatar_url : null,
	};
};
