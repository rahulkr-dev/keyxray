import { describe, expect, it } from 'vitest';
import type { SessionStats } from '#lib/engine/index.ts';
import type { SessionMode, SessionSource, StoredSession } from '#lib/storage/db.ts';
import { practiceDays, progressByDay, wpmChange, type ProgressDay } from './history';

const DAY = 86_400_000;
const START = new Date(2026, 9, 1, 9).getTime();

function session(
	dayOffset: number,
	wpm: number,
	{ mode = 'test' as SessionMode, source = { kind: 'words' } as SessionSource, hour = 0 } = {}
): StoredSession {
	return {
		id: crypto.randomUUID(),
		startedAt: START + dayOffset * DAY + hour * 3_600_000,
		mode,
		layout: 'qwerty',
		source,
		text: '',
		stats: { wpm, trueWpm: wpm - 5, accuracy: 0.95 } as SessionStats,
		log: [],
		synced: 0
	};
}

const check = { kind: 'practice', step: 'check' } as const;

describe('progressByDay', () => {
	it('averages each day’s tests, oldest first', () => {
		const days = progressByDay([session(1, 60), session(0, 40), session(0, 50, { hour: 3 })]);

		expect(days.map((d) => [d.tests, d.wpm])).toEqual([
			[2, 45],
			[1, 60]
		]);
		expect(days[0].day).toBe(new Date(2026, 9, 1).getTime());
		expect(days[0].trueWpm).toBe(40);
	});

	it('leaves out drills and passages', () => {
		const days = progressByDay([
			session(0, 50),
			session(0, 90, { mode: 'drill' }),
			session(0, 30, { mode: 'reading' })
		]);

		expect(days).toHaveLength(1);
		expect(days[0].wpm).toBe(50);
	});
});

describe('practiceDays', () => {
	it('counts distinct days with a finished practice in the last week', () => {
		const sessions = [
			session(0, 50, { source: check }),
			session(5, 50, { source: check }),
			session(5, 50, { source: check, hour: 4 }),
			session(6, 50),
			session(9, 50, { source: check })
		];

		expect(practiceDays(sessions, START + 9 * DAY)).toBe(2);
	});
});

describe('wpmChange', () => {
	const day = (offset: number, wpm: number, tests = 1): ProgressDay => ({
		day: START + offset * DAY,
		tests,
		wpm,
		trueWpm: wpm,
		accuracy: 1
	});

	it('compares the latest week with the first, weighting days by tests', () => {
		const days = [day(0, 40, 3), day(2, 50, 1), day(20, 60, 1), day(22, 70, 1)];

		expect(wpmChange(days)).toEqual({ from: 42.5, to: 65 });
	});

	it('is null until the first and latest weeks are separate', () => {
		expect(wpmChange([day(0, 40)])).toBeNull();
		expect(wpmChange([day(0, 40), day(5, 60)])).toBeNull();
	});
});
