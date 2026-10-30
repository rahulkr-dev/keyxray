import { describe, expect, it } from 'vitest';
import { chapterHints, rankParts, type BookBigrams } from './coverage';

const data: BookBigrams = {
	pairs: ['th', 'he', 'ou'],
	parts: {
		'first/1': [100, 10, 9, 1],
		'first/2': [100, 2, 2, 8],
		'second/1': [200, 4, 4, 8]
	}
};

describe('rankParts', () => {
	it('ranks parts by weighted weak-pair occurrences per 100 letters', () => {
		const ranked = rankParts('book', data, new Map([['ou', 1]]));

		expect(ranked.map((m) => [`${m.ref.story}/${m.ref.part}`, m.score])).toEqual([
			['first/2', 8],
			['second/1', 4],
			['first/1', 1]
		]);
		expect(ranked[0]).toMatchObject({ book: 'book', ref: { story: 'first', part: 2 } });
	});

	it('lists the weak pairs each part is richest in', () => {
		const [best] = rankParts(
			'book',
			data,
			new Map([
				['th', 1],
				['ou', 0.5]
			])
		);

		expect(best.ref).toEqual({ story: 'first', part: 1 });
		expect(best.pairs).toEqual(['th', 'ou']);
	});

	it('returns nothing when none of the pairs were profiled', () => {
		expect(rankParts('book', data, new Map([['qz', 1]]))).toEqual([]);
	});
});

describe('chapterHints', () => {
	it('names chapters well above the book’s typical part, with their pairs', () => {
		const hints = chapterHints(data, new Map([['ou', 1]]));

		expect([...hints]).toEqual([['first', ['ou']]]);
	});

	it('gives no hints when nothing stands out', () => {
		const even: BookBigrams = { pairs: ['ou'], parts: { 'a/1': [100, 5], 'b/1': [100, 5] } };

		expect(chapterHints(even, new Map([['ou', 1]])).size).toBe(0);
	});
});
