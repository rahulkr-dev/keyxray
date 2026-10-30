import type { PartRef } from './books.ts';

/** A book's letter-pair profiles, as `scripts/build-books.ts` writes them. */
export interface BookBigrams {
	/** The book's most common letter pairs. */
	pairs: string[];
	/** By `story/part`: the part's letter count, then a count for each of `pairs`. */
	parts: Record<string, number[]>;
}

export const bigramsUrl = (book: string) => `/books/${book}/bigrams.json`;

export interface PartMatch {
	book: string;
	ref: PartRef;
	/** Weighted weak-pair occurrences per 100 letters. */
	score: number;
	/** The weak pairs the part is richest in, most frequent first. */
	pairs: string[];
}

/**
 * Ranks a book's parts by how much they exercise the given pairs. `weights` says how
 * much each pair matters, such as how much slower than usual the typist is on it.
 * Pairs the book wasn't profiled for are skipped.
 */
export function rankParts(
	book: string,
	data: BookBigrams,
	weights: ReadonlyMap<string, number>
): PartMatch[] {
	const tracked = data.pairs.flatMap((pair, i) => {
		const weight = weights.get(pair);
		return weight ? [{ pair, column: i + 1, weight }] : [];
	});
	if (!tracked.length) return [];

	return Object.entries(data.parts)
		.map(([key, [letters, ...counts]]) => {
			const slash = key.lastIndexOf('/');
			const found = tracked
				.map((t) => ({ ...t, count: counts[t.column - 1] }))
				.filter((t) => t.count > 0)
				.sort((a, b) => b.count - a.count);
			const weighted = found.reduce((sum, t) => sum + t.count * t.weight, 0);
			return {
				book,
				ref: { story: key.slice(0, slash), part: Number(key.slice(slash + 1)) },
				score: letters ? (weighted / letters) * 100 : 0,
				pairs: found.slice(0, 3).map((t) => t.pair)
			};
		})
		.sort((a, b) => b.score - a.score);
}
