import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { FIRST_BOOK_SLUG } from '#lib/library/books.ts';
import { loadBook } from '#lib/library/load.ts';
import type { PageLoad } from './$types';

/**
 * Before the library, the one book's parts lived at /read/<story>/<part>. Those links
 * were shared, so they move to the book's own address.
 */
export const load: PageLoad = async ({ params, fetch }) => {
	const book = await loadBook(fetch, FIRST_BOOK_SLUG);
	const story = book.stories.find((s) => s.slug === params.book);
	if (!story || !/^\d+$/.test(params.story)) error(404, 'That page doesn’t exist.');
	redirect(
		301,
		resolve('/read/[book]/[story]/[part]', {
			book: book.slug,
			story: story.slug,
			part: params.story
		})
	);
};
