import type { StoredSession } from '#lib/storage/db.ts';
import { partKey, type PartRef } from './books.ts';

/** Reading progress for one book, kept in this browser until accounts exist. */
export interface ReadingProgress {
	completed: string[];
	lastCompleted: PartRef | null;
}

const EMPTY: ReadingProgress = { completed: [], lastCompleted: null };
const storageKey = (book: string) => `keyxray:reading:${book}`;

// Storage can be unavailable (private windows, blocked site data), so every access is guarded.

export function loadProgress(book: string): ReadingProgress {
	try {
		const stored = JSON.parse(localStorage.getItem(storageKey(book)) ?? 'null');
		if (stored && Array.isArray(stored.completed)) return stored as ReadingProgress;
	} catch {
		// Fall back to no progress.
	}
	return EMPTY;
}

export function markCompleted(book: string, ref: PartRef): ReadingProgress {
	const progress = loadProgress(book);
	const key = partKey(ref);
	const next: ReadingProgress = {
		completed: progress.completed.includes(key) ? progress.completed : [...progress.completed, key],
		lastCompleted: ref
	};
	try {
		localStorage.setItem(storageKey(book), JSON.stringify(next));
	} catch {
		// Progress just won't persist in this browser.
	}
	return next;
}

/**
 * The book of the latest reading session, from sessions ordered oldest first. Passages
 * practice picked out of reading order don't count as reading the book.
 */
export function lastReadBook(sessions: readonly StoredSession[]): string | null {
	const source = sessions.findLast((s) => s.source.kind === 'book' && !s.source.adaptive)?.source;
	return source?.kind === 'book' ? source.book : null;
}
