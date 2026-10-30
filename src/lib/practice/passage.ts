import {
	bookUrl,
	continueFrom,
	LIBRARY_URL,
	storyUrl,
	type Book,
	type LibraryEntry,
	type Part,
	type PartRef,
	type Story
} from '#lib/library/books.ts';
import { bigramsUrl, rankParts, type BookBigrams } from '#lib/library/coverage.ts';
import { loadProgress } from '#lib/library/progress.ts';

/** The book part a practice's passage step uses. */
export interface Passage {
	book: string;
	bookTitle: string;
	ref: PartRef;
	storyTitle: string;
	part: Part;
	/**
	 * The weak pairs it was picked for, when practice chose it from across the library
	 * rather than continuing a book. Such passages don't move reading progress.
	 */
	pickedFor?: string[];
}

const getJson = async <T>(url: string) => (await (await fetch(url)).json()) as T;

async function loadPart(slug: string, ref: PartRef, pickedFor?: string[]): Promise<Passage> {
	const book = await getJson<Book>(bookUrl(slug));
	const story = await getJson<Story>(storyUrl(slug, ref.story));
	return {
		book: slug,
		bookTitle: book.title,
		ref,
		storyTitle: story.title,
		part: story.parts[ref.part - 1],
		...(pickedFor ? { pickedFor } : {})
	};
}

// Practice works without a passage step, so loading failures resolve to `null`.

/** The next part of `slug` after this browser's reading progress, or `null` once it's finished. */
export async function loadNextPassage(slug: string): Promise<Passage | null> {
	try {
		const book = await getJson<Book>(bookUrl(slug));
		const ref = continueFrom(book, loadProgress(slug).lastCompleted);
		return ref ? await loadPart(slug, ref) : null;
	} catch {
		return null;
	}
}

/** The part of any book richest in the weighted weak pairs. */
export async function loadAdaptivePassage(
	weights: ReadonlyMap<string, number>
): Promise<Passage | null> {
	try {
		const library = await getJson<LibraryEntry[]>(LIBRARY_URL);
		const best = (
			await Promise.all(
				library.map(
					async (entry) =>
						rankParts(entry.slug, await getJson<BookBigrams>(bigramsUrl(entry.slug)), weights)[0]
				)
			)
		)
			.filter(Boolean)
			.sort((a, b) => b.score - a.score)[0];
		return best ? await loadPart(best.book, best.ref, best.pairs) : null;
	} catch {
		return null;
	}
}
