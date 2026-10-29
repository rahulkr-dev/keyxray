import type { RichText } from '#lib/engine/index.ts';

export interface Run {
	text: string;
	code: boolean;
	x: number;
	width: number;
}

export interface Line {
	runs: Run[];
	width: number;
}

/** Width of `text` in the regular font, or in the code font (including its padding). */
export type Measure = (text: string, code: boolean) => number;

interface Token {
	text: string;
	code: boolean;
	/** Whitespace-only tokens are dropped at the start of a line. */
	space: boolean;
}

function tokenize(parts: RichText): Token[] {
	return parts.flatMap((part): Token[] =>
		typeof part === 'string'
			? (part.match(/\s+|\S+/g) ?? []).map((text) => ({ text, code: false, space: !text.trim() }))
			: [{ text: part.code, code: true, space: false }]
	);
}

/**
 * Greedy line breaking for rich text on a canvas. Words and code spans are never
 * split; a token wider than `maxWidth` gets a line of its own.
 */
export function layoutRichText(parts: RichText, measure: Measure, maxWidth: number): Line[] {
	const lines: Line[] = [];
	let line: Line = { runs: [], width: 0 };

	for (const token of tokenize(parts)) {
		if (token.space && !line.runs.length) continue;
		const width = measure(token.text, token.code);

		if (!token.space && line.runs.length && line.width + width > maxWidth) {
			trimTrailingSpace(line);
			lines.push(line);
			line = { runs: [], width: 0 };
		}
		line.runs.push({ text: token.text, code: token.code, x: line.width, width });
		line.width += width;
	}

	trimTrailingSpace(line);
	if (line.runs.length) lines.push(line);
	return lines;
}

function trimTrailingSpace(line: Line): void {
	const last = line.runs.at(-1);
	if (last && !last.code && !last.text.trim()) {
		line.runs.pop();
		line.width -= last.width;
	}
}

/** Plain-text version, for share messages and alt text. */
export function plainText(parts: RichText): string {
	return parts.map((part) => (typeof part === 'string' ? part : part.code)).join('');
}
