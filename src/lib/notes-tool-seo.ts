const NOTES_DESCRIPTION = "A visual notes canvas for organizing ideas into connected groups.";
const NOTES_PREVIEW_IMAGE_URL = "https://darketomaly.com/logo.png";
const MAX_TITLE_LENGTH = 100;

export interface NotesToolSeoMetadata {
	title: string;
	socialTitle: string;
	description: string;
	socialDescription: string;
	image: string;
	canonicalUrl: string;
	ogUrl: string;
}

export function createNotesToolSeoMetadata(url: URL): NotesToolSeoMetadata {
	const noteTitle = parseNoteTitleFromUrl(url);
	const socialTitle = noteTitle ? `${noteTitle} | Notes` : "Notes";
	const canonicalUrl = `${url.origin}${url.pathname}`;

	return {
		title: socialTitle,
		socialTitle,
		description: NOTES_DESCRIPTION,
		socialDescription: NOTES_DESCRIPTION,
		image: NOTES_PREVIEW_IMAGE_URL,
		canonicalUrl,
		ogUrl: url.toString(),
	};
}

function parseNoteTitleFromUrl(url: URL): string | null {
	const rawTitle = url.searchParams.get("title");
	if (!rawTitle) {
		return null;
	}

	const withoutPrefix = rawTitle.replace(/^notes\s*\|\s*/i, "");
	const normalized = withoutPrefix
		.replace(/[\u0000-\u001f\u007f]/g, " ")
		.trim();
	if (!normalized) {
		return null;
	}

	if (normalized.length <= MAX_TITLE_LENGTH) {
		return normalized;
	}
	return `${normalized.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;
}
