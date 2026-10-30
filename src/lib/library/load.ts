import { error } from '@sveltejs/kit';
import {
	bookUrl,
	LIBRARY_URL,
	storyUrl,
	type Book,
	type LibraryEntry,
	type Story
} from './books.ts';

async function getJson<T>(fetch: typeof globalThis.fetch, url: string, what: string): Promise<T> {
	const response = await fetch(url);
	if (!response.ok) error(500, `${what} could not be loaded.`);
	return (await response.json()) as T;
}

export const loadLibrary = (fetch: typeof globalThis.fetch) =>
	getJson<LibraryEntry[]>(fetch, LIBRARY_URL, 'The library');

/** A book by slug. Only slugs listed in the library reach the fetch, so a URL can't point elsewhere. */
export async function loadBook(fetch: typeof globalThis.fetch, slug: string): Promise<Book> {
	const library = await loadLibrary(fetch);
	if (!library.some((entry) => entry.slug === slug)) error(404, 'That book isn’t in the library.');
	return getJson<Book>(fetch, bookUrl(slug), 'The book');
}

/** A story of `book`, which must be one of its listed stories. */
export const loadStory = (fetch: typeof globalThis.fetch, book: Book, story: string) =>
	getJson<Story>(fetch, storyUrl(book.slug, story), 'The story');
