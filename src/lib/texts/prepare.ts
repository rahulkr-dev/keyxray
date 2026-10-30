import type { Story } from '#lib/library/books.ts';
import { normalizeText, packParts, slugify, UNTYPEABLE } from '#lib/library/text.ts';

/** A chapter as it comes out of a paste, a web page or an e-book, before cleaning. */
export interface RawChapter {
	title: string;
	paragraphs: string[];
}

/** Chapters with fewer words than this, such as covers and contents pages, are left out. */
const MIN_CHAPTER_WORDS = 30;

/**
 * Cleans imported chapters for typing and splits them into parts, as the library's
 * books are. Characters a standard keyboard can't type are dropped, and chapters with
 * almost no text (covers, contents pages) are left out.
 */
export function prepareChapters(chapters: readonly RawChapter[]): Story[] {
	const used = new Set<string>();
	const stories: Story[] = [];
	for (const chapter of chapters) {
		const paragraphs = chapter.paragraphs
			.map((p) => normalizeText(p).replace(UNTYPEABLE, '').replace(/ {2,}/g, ' ').trim())
			.filter(Boolean);
		const words = paragraphs.join(' ').split(' ').length;
		if (!paragraphs.length || words < MIN_CHAPTER_WORDS) continue;

		const title =
			normalizeText(chapter.title).replace(UNTYPEABLE, '').trim() || `Part ${stories.length + 1}`;
		const base = slugify(title) || 'chapter';
		let slug = base;
		for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
		used.add(slug);

		stories.push({ number: stories.length + 1, slug, title, parts: packParts([paragraphs]) });
	}
	return stories;
}

/**
 * Pasted or plain text as one chapter. Paragraphs are separated by blank lines; text
 * without any is split at line breaks instead.
 */
export function chaptersFromPlainText(text: string, title: string): RawChapter[] {
	const normalized = text.replace(/\r\n?/g, '\n').trim();
	const paragraphs = /\n\s*\n/.test(normalized)
		? normalized.split(/\n\s*\n/)
		: normalized.split('\n');
	return [{ title, paragraphs }];
}
