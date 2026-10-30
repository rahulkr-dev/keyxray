import type { Book } from '#lib/library/books.ts';
import type { UserText } from '#lib/storage/db.ts';

/** Reading progress for imported texts is kept apart from the library's books. */
export const textProgressKey = (id: string) => `text:${id}`;

/** An imported text in the library's book shape, for the contents page and the reader. */
export function textAsBook(text: UserText): Book {
	return {
		slug: text.id,
		title: text.title,
		author: '',
		year: 0,
		blurb: '',
		note: '',
		stories: text.stories.map(({ number, slug, title, parts }) => ({
			number,
			slug,
			title,
			parts: parts.length,
			words: parts.reduce((sum, p) => sum + p.words, 0)
		}))
	};
}

/** A title for pasted text that came without one: its opening words. */
export function titleFromText(text: string, words = 6): string {
	const opening = text.trim().split(/\s+/).slice(0, words).join(' ');
	return opening.length < text.trim().length ? `${opening}…` : opening;
}
