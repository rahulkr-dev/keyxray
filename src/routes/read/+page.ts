import { error } from '@sveltejs/kit';
import { bookUrl, FREE_BOOK_SLUG, type Book } from '#lib/library/books.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch(bookUrl(FREE_BOOK_SLUG));
	if (!response.ok) error(500, 'The book could not be loaded.');
	return { book: (await response.json()) as Book };
};
