import {
	bookUrl,
	continueFrom,
	FREE_BOOK_SLUG,
	storyUrl,
	type Book,
	type Part,
	type PartRef,
	type Story
} from '#lib/library/books.ts';
import { loadProgress } from '#lib/library/progress.ts';

/** The book part a practice's passage step continues with. */
export interface Passage {
	book: string;
	ref: PartRef;
	storyTitle: string;
	part: Part;
}

/**
 * The next part of the book after this browser's reading progress, or `null` when the
 * book is finished or can't be loaded. Practice works without a passage step.
 */
export async function loadNextPassage(): Promise<Passage | null> {
	try {
		const book = (await (await fetch(bookUrl(FREE_BOOK_SLUG))).json()) as Book;
		const ref = continueFrom(book, loadProgress(book.slug).lastCompleted);
		if (!ref) return null;
		const story = (await (await fetch(storyUrl(book.slug, ref.story))).json()) as Story;
		return { book: book.slug, ref, storyTitle: story.title, part: story.parts[ref.part - 1] };
	} catch {
		return null;
	}
}
