import { error } from '@sveltejs/kit';
import { partContext } from '#lib/library/books.ts';
import { loadBook, loadStory } from '#lib/library/load.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => {
	const book = await loadBook(fetch, params.book);

	const summary = book.stories.find((s) => s.slug === params.story);
	const number = Number(params.part);
	if (!summary || !Number.isInteger(number) || number < 1 || number > summary.parts) {
		error(404, 'That part of the book doesn’t exist.');
	}
	const story = await loadStory(fetch, book, summary.slug);

	return {
		book,
		story: summary,
		part: story.parts[number - 1],
		...partContext(book, story, number)
	};
};
