/** Pasted code longer than this is cut at a line break, to keep sessions a few minutes long. */
export const MAX_CODE_CHARS = 3000;

/**
 * Tidies pasted code for typing: Unix line endings, no trailing spaces or blank runs,
 * no characters a standard keyboard can't type, and a sensible length. Indentation,
 * tabs included, is kept; code mode skips it after each newline.
 */
export function prepareCode(raw: string): string {
	const lines = raw
		.replace(/\r\n?/g, '\n')
		.replace(/[^\x20-\x7e\n\t]/g, '')
		.split('\n')
		.map((line) => line.replace(/\s+$/, ''));

	let code = lines
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.replace(/^\n+|\n+$/g, '');
	if (code.length > MAX_CODE_CHARS) {
		const cut = code.lastIndexOf('\n', MAX_CODE_CHARS);
		code = code.slice(0, cut > 0 ? cut : MAX_CODE_CHARS);
	}
	return code;
}
