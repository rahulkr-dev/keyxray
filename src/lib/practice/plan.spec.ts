import { describe, expect, it } from 'vitest';
import { computeStats, seededRandom, TypingSession } from '#lib/engine/index.ts';
import { typeTimed } from '#lib/engine/testing.ts';
import type { SessionSource, StoredSession } from '#lib/storage/db.ts';
import {
	chooseProtocol,
	drillText,
	planPractice,
	practiceInsight,
	practisedToday,
	reviewDrill,
	weakPairWeights,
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

		expect(plan).toMatchObject({
			targets: ['ou'],
			polishing: false,
			protocol: 'targeted',
			switchedFor: null
		});
	});

	it('works on the slowest pairs when nothing is weak', () => {
		const plan = planPractice([stored(`${TEXT} ${TEXT}`, even)], [], NOW)!;

		expect(plan.polishing).toBe(true);
		expect(plan.targets).toHaveLength(3);
	});
});

describe('weakPairWeights', () => {
	it('weighs weak pairs by their extra cost and always counts the targets', () => {
		const plan = planPractice([stored(TEXT, slowOu)], [], NOW)!;
		const weights = weakPairWeights(plan.profile, plan.targets);

		expect(weights.get('ou')).toBeCloseTo(plan.profile.bigrams[0].score - 1);

		const polishing = planPractice([stored(`${TEXT} ${TEXT}`, even)], [], NOW)!;
		expect([...weakPairWeights(polishing.profile, polishing.targets).values()]).toEqual([
			0.25, 0.25, 0.25
		]);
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

describe('chooseProtocol', () => {
	const plateau = { recentWpm: 60, previousWpm: 60 };
	const drill = (daysAgo: number, protocol?: 'targeted' | 'accuracy' | 'paced') =>
		stored(TEXT, even, {
			startedAt: NOW - daysAgo * DAY,
			source: { kind: 'practice', step: 'drill', targets: ['ou'], protocol }
		});

	it('starts targeted and stays put while speed climbs', () => {
		expect(chooseProtocol([], null, NOW)).toEqual({ protocol: 'targeted', switched: false });
		expect(chooseProtocol([drill(20), drill(1)], null, NOW).protocol).toBe('targeted');
	});

	it('moves on after a week on a protocol without gains', () => {
		const sessions = [drill(10), drill(5), drill(1)];

		expect(chooseProtocol(sessions, plateau, NOW)).toEqual({
			protocol: 'accuracy',
			switched: true
		});
	});

	it('gives a new protocol a week before judging it', () => {
		const sessions = [drill(20), drill(3, 'accuracy'), drill(1, 'accuracy')];

		expect(chooseProtocol(sessions, plateau, NOW)).toEqual({
			protocol: 'accuracy',
			switched: false
		});
	});

	it('cycles back to targeted after paced', () => {
		expect(chooseProtocol([drill(9, 'paced'), drill(1, 'paced')], plateau, NOW).protocol).toBe(
			'targeted'
		);
	});
});
