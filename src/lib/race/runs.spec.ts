import { describe, expect, it } from 'vitest';
import type { SessionStats } from '#lib/engine/index.ts';
import type { SessionMode, SessionSource, StoredSession } from '#lib/storage/db.ts';
import { fastestRun, personalBest } from './runs';

function run(
	wpm: number,
	text: string,
	mode: SessionMode = 'test',
	source: SessionSource = { kind: 'words' }
): StoredSession {
	return {
		id: `${mode}-${wpm}`,
		startedAt: 0,
		mode,
		layout: 'qwerty',
		source,
		text,
		stats: { wpm } as SessionStats,
		log: [],
		synced: 0
	};
}

describe('personalBest', () => {
	it('is the fastest X-Ray test, ignoring practice checks and races', () => {
		const sessions = [
			run(50, 'a'),
			run(62, 'b'),
			run(80, 'c', 'test', { kind: 'practice', step: 'check' }),
			run(90, 'b', 'race', { kind: 'race', ghost: 'test-62' })
		];

		expect(personalBest(sessions)?.id).toBe('test-62');
	});

	it('is null before any test', () => {
		expect(personalBest([])).toBeNull();
	});
});

describe('fastestRun', () => {
	it('picks the quickest run of the same text, races included', () => {
		const sessions = [run(62, 'b'), run(66, 'b', 'race'), run(70, 'other')];

		expect(fastestRun(sessions, 'b')?.id).toBe('race-66');
	});
});
