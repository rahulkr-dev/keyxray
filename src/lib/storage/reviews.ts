import type { Review } from '#lib/engine/index.ts';
import { localDb } from './db.ts';

// As with sessions, a storage failure must never interrupt practice.

export async function loadReviews(): Promise<Review[]> {
	try {
		return (await localDb()?.reviews.toArray()) ?? [];
	} catch {
		return [];
	}
}

export async function saveReviews(reviews: readonly Review[]): Promise<void> {
	try {
		await localDb()?.reviews.bulkPut([...reviews]);
	} catch {
		// The schedule just won't advance this time.
	}
}
