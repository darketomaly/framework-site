export const DEFAULT_SESSION_VERSION = 1;
const MAX_SESSION_VERSION = 2_147_483_647;

export const parseSessionVersion = (value: string | undefined): number => {
	const normalized = value?.trim();
	if (!normalized) return DEFAULT_SESSION_VERSION;

	const version = Number(normalized);
	if (!/^[1-9]\d*$/.test(normalized) || !Number.isInteger(version) || version > MAX_SESSION_VERSION) {
		throw new Error("AUTH_SESSION_VERSION must be an integer between 1 and 2147483647.");
	}

	return version;
};

export const hasCurrentSessionVersion = (version: unknown, requiredVersion: number): boolean => (
	(version === undefined ? DEFAULT_SESSION_VERSION : version) === requiredVersion
);
