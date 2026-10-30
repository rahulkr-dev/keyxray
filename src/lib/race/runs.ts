import type { StoredSession } from '#lib/storage/db.ts';

const byWpm = (a: StoredSession, b: StoredSession) => b.stats.wpm - a.stats.wpm;

/**
 * The typist's best X-Ray test, whose text they race. Practice checks are left out:
 * they are half as long, so their speeds aren't comparable.
 */
export function personalBest(sessions: readonly StoredSession[]): StoredSession | null {
	return (
		sessions.filter((s) => s.mode === 'test' && s.source.kind === 'words').sort(byWpm)[0] ?? null
	);
}

/** The fastest run of `text`, the original test or any race of it, for the ghost to replay. */
export function fastestRun(sessions: readonly StoredSession[], text: string): StoredSession | null {
	return (
		sessions
			.filter((s) => (s.mode === 'test' || s.mode === 'race') && s.text === text)
			.sort(byWpm)[0] ?? null
	);
}
