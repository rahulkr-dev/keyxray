import { error } from '@sveltejs/kit';
import {
	bookUrl,
	FREE_BOOK_SLUG,
	nextPart,
	storyUrl,
	type Book,
	type Story
} from '#lib/library/books.ts';
import type { PageLoad } from './$types';

const PREVIEW_WORDS = 16;

export const load: PageLoad = async ({ params, fetch }) => {
	const bookResponse = await fetch(bookUrl(FREE_BOOK_SLUG));
	if (!bookResponse.ok) error(500, 'The book could not be loaded.');
	const book = (await bookResponse.json()) as Book;

	// Only known slugs reach the fetch, so the URL can't point anywhere else.
	const summary = book.stories.find((s) => s.slug === params.story);
	const number = Number(params.part);
	if (!summary || !Number.isInteger(number) || number < 1 || number > summary.parts) {
		error(404, 'That part of the book doesn’t exist.');
	}

	const storyResponse = await fetch(storyUrl(book.slug, summary.slug));
	if (!storyResponse.ok) error(500, 'The story could not be loaded.');
	const story = (await storyResponse.json()) as Story;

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
