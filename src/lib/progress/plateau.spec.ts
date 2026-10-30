import { describe, expect, it } from 'vitest';
import type { ProgressDay } from './history';
import { detectPlateau } from './plateau';

const DAY = 86_400_000;
const NOW = new Date(2026, 9, 30, 12).getTime();

/** One test a day, `daysAgo` days back, at `wpm`. */
const days = (entries: [daysAgo: number, wpm: number][]): ProgressDay[] =>
	entries
		.map(([ago, wpm]) => ({ day: NOW - ago * DAY, tests: 1, wpm, trueWpm: wpm, accuracy: 1 }))
		.sort((a, b) => a.day - b.day);

const fortnight = (from: number, wpm: (i: number) => number) =>
	Array.from({ length: 6 }, (_, i): [number, number] => [from + i * 2, wpm(i)]);

describe('detectPlateau', () => {
	it('flags speed that has stopped climbing', () => {
		const history = days([...fortnight(1, () => 60), ...fortnight(15, () => 60)]);

		expect(detectPlateau(history, NOW)).toEqual({ recentWpm: 60, previousWpm: 60 });
	});

	it('stays quiet while speed is still rising', () => {
		const history = days([...fortnight(1, () => 64), ...fortnight(15, () => 60)]);

		expect(detectPlateau(history, NOW)).toBeNull();
	});

	it('needs enough test days on both sides', () => {
		const history = days([...fortnight(1, () => 60), [20, 60]]);

		expect(detectPlateau(history, NOW)).toBeNull();
	});
});
