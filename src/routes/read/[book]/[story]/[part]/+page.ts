import { error } from '@sveltejs/kit';
import { nextPart } from '#lib/library/books.ts';
import { loadBook, loadStory } from '#lib/library/load.ts';
import type { PageLoad } from './$types';

const PREVIEW_WORDS = 16;

export const load: PageLoad = async ({ params, fetch }) => {
	const book = await loadBook(fetch, params.book);

	const summary = book.stories.find((s) => s.slug === params.story);
	const number = Number(params.part);
	if (!summary || !Number.isInteger(number) || number < 1 || number > summary.parts) {
		error(404, 'That part of the book doesn’t exist.');
	}
	const story = await loadStory(fetch, book, summary.slug);

	const ref = { story: story.slug, part: number };
	const next = nextPart(book, ref);
	// A taste of what comes next, when it is in the story already loaded.
	const nextPreview =
		next?.story === story.slug
			? story.parts[next.part - 1].paragraphs[0]
					.split(' ')
					.slice(0, PREVIEW_WORDS)
					.join(' ')
					.replace(/[.,;:!?]+$/, '')
			: null;

	const storiesBefore = book.stories.slice(0, summary.number - 1);
	return {
		book,
		story: summary,
		/** Position across the whole book, 1-based: how far into the book this part is. */
		bookPart: storiesBefore.reduce((sum, s) => sum + s.parts, 0) + number,
		part: story.parts[number - 1],
		ref,
		next,
		nextStoryTitle: book.stories.find((s) => s.slug === next?.story)?.title ?? null,
		nextPreview
	};
};
