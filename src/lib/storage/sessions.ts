import type { LayoutId } from '#lib/engine/index.ts';
import type { TypingTest } from '#lib/typing/test.svelte.ts';
import { localDb, type SessionMode, type SessionSource, type StoredSession } from './db.ts';

export type NewSession = Omit<StoredSession, 'id' | 'synced'>;

// Storage can be unavailable or full (private windows, blocked site data). Losing a
// session's record must never interrupt typing, so failures resolve to empty results.

/** Saves a finished session. Resolves to the stored record, or `null` if it couldn't be saved. */
export async function saveSession(session: NewSession): Promise<StoredSession | null> {
	const db = localDb();
	if (!db) return null;
	const record: StoredSession = { ...session, id: crypto.randomUUID(), synced: 0 };
	try {
		await db.sessions.add(record);
		return record;
	} catch {
		return null;
	}
}

/** Saves a finished `TypingTest`. Does nothing if it hasn't finished. */
export function saveTypingTest(
	test: TypingTest,
	details: { mode: SessionMode; layout: LayoutId; source: SessionSource }
): Promise<StoredSession | null> {
	const { stats } = test;
	if (test.phase !== 'finished' || !stats) return Promise.resolve(null);
	return saveSession({
		...details,
		startedAt: Date.now() - stats.durationMs,
		text: test.chars.join(''),
		stats,
		log: [...test.log]
	});
}

/** How many sessions of `mode` are stored, without loading their logs. */
export async function countSessions(mode: SessionMode): Promise<number> {
	try {
		return (await localDb()?.sessions.where('mode').equals(mode).count()) ?? 0;
	} catch {
		return 0;
	}
}

/** Every stored session, oldest first. */
export async function loadSessions(): Promise<StoredSession[]> {
	try {
		return (await localDb()?.sessions.orderBy('startedAt').toArray()) ?? [];
	} catch {
		return [];
	}
}
