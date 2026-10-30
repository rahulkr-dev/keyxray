import { describe, expect, it } from 'vitest';
import type { SessionSource, StoredSession } from '#lib/storage/db.ts';
import { lastReadBook } from './progress';

const session = (source: SessionSource) => ({ source }) as StoredSession;

describe('lastReadBook', () => {
	it('is the book of the latest reading session', () => {
		const sessions = [
			session({ kind: 'book', book: 'frankenstein', story: 'letter-1', part: 1 }),
			session({ kind: 'book', book: 'treasure-island', story: 'the-voyage', part: 2 }),
			session({ kind: 'words' })
		];

		expect(lastReadBook(sessions)).toBe('treasure-island');
	});

	it('ignores passages practice picked out of reading order', () => {
		const sessions = [
			session({ kind: 'book', book: 'frankenstein', story: 'letter-1', part: 1 }),
			session({
				kind: 'book',
				book: 'treasure-island',
				story: 'the-voyage',
				part: 2,
				adaptive: true
			})
		];

		expect(lastReadBook(sessions)).toBe('frankenstein');
	});

	it('is null before any reading', () => {
		expect(lastReadBook([session({ kind: 'words' })])).toBeNull();
	});
});
