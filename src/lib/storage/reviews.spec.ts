import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { localDb } from './db';
import { loadReviews, saveReviews } from './reviews';

beforeEach(async () => {
	await localDb()!.reviews.clear();
});

describe('reviews', () => {
	it('keeps one schedule per bigram, replacing it on each save', async () => {
		await saveReviews([
			{ bigram: 'ou', box: 0, dueAt: 1, score: 1.8 },
			{ bigram: 'th', box: 1, dueAt: 2, score: 1.1 }
		]);
		await saveReviews([{ bigram: 'ou', box: 1, dueAt: 3, score: 1.2 }]);

		const reviews = await loadReviews();
		expect(reviews).toHaveLength(2);
		expect(reviews.find((r) => r.bigram === 'ou')).toMatchObject({ box: 1, dueAt: 3 });
	});
});
