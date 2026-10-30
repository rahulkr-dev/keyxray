import { describe, expect, it } from 'vitest';
import { computeStats, seededRandom, TypingSession } from '#lib/engine/index.ts';
import { typeTimed } from '#lib/engine/testing.ts';
import type { SessionSource, StoredSession } from '#lib/storage/db.ts';
import {
	drillText,
	planPractice,
	practiceInsight,
	practisedToday,
	reviewDrill,
	type PracticePlan
} from './plan';

const TEXT = 'you out your our loud round about the quick brown fox jumps over the lazy dog';
const NOW = new Date(2026, 9, 30, 9).getTime();
const DAY = 86_400_000;

const slowOu = (prev: string, next: string) => (prev + next === 'ou' ? 300 : 100);
const even = () => 100;

function stored(
	text: string,
	gapMs: (prev: string, next: string) => number,
	{ startedAt = NOW - DAY, source = { kind: 'words' } as SessionSource } = {}
): StoredSession {
	const session = new TypingSession(text);
	typeTimed(session, text, gapMs);
	return {
		id: crypto.randomUUID(),
		startedAt,
		mode: 'test',
		layout: 'qwerty',
		source,
		text,
		stats: computeStats(session.log, session.states, 60_000),
		log: session.log,
		synced: 0
	};
}

describe('planPractice', () => {
	it('waits until there is enough typing to go on', () => {
		expect(planPractice([], [], NOW)).toBeNull();
	});

	it('targets the weak bigrams in recent typing', () => {
		const plan = planPractice([stored(TEXT, slowOu)], [], NOW)!;

		expect(plan).toMatchObject({ targets: ['ou'], polishing: false });
	});

	it('works on the slowest pairs when nothing is weak', () => {
		const plan = planPractice([stored(`${TEXT} ${TEXT}`, even)], [], NOW)!;

		expect(plan.polishing).toBe(true);
		expect(plan.targets).toHaveLength(3);
	});
});

describe('drillText', () => {
	it('is made of words containing the targets', () => {
		const words = drillText(['ou'], seededRandom(3)).split(' ');

		expect(words.length).toBeGreaterThan(20);
		expect(words.every((w) => w.includes('ou'))).toBe(true);
	});
});

describe('reviewDrill and practiceInsight', () => {
	const plan = planPractice([stored(TEXT, slowOu)], [], NOW) as PracticePlan;
	const drill = drillText(plan.targets, seededRandom(5));

	it('schedules a target that has caught up for a later review', () => {
		const [result] = reviewDrill(plan, stored(drill, even).log, [], NOW);

		expect(result).toMatchObject({ bigram: 'ou', before: { meanMs: 300 }, after: { meanMs: 100 } });
		expect(result.review).toMatchObject({ box: 1, dueAt: NOW + 2 * DAY });
		expect(practiceInsight([result], NOW)).toEqual({
			title: ['Your ', { code: 'ou' }, ' went from 300 ms to 100 ms'],
			detail: ['It comes back ', 'in 2 days', ' to make sure it sticks.'],
			improved: true
		});
	});

	it('brings a target that is still slow back tomorrow', () => {
		const [result] = reviewDrill(plan, stored(drill, slowOu).log, [], NOW);

		expect(result.review).toMatchObject({ box: 0, dueAt: NOW + DAY });
		expect(practiceInsight([result], NOW).title).toEqual([{ code: 'ou' }, ' is still at 300 ms']);
	});
});

describe('practisedToday', () => {
	const check = { kind: 'practice', step: 'check' } as const;

	it('is true once today’s practice reached its final check', () => {
		expect(
			practisedToday([stored(TEXT, even, { startedAt: NOW - 1000, source: check })], NOW)
		).toBe(true);
	});

	it('ignores yesterday’s practice and other sessions today', () => {
		const sessions = [
			stored(TEXT, even, { startedAt: NOW - DAY, source: check }),
			stored(TEXT, even, { startedAt: NOW - 1000 })
		];

		expect(practisedToday(sessions, NOW)).toBe(false);
	});
});
