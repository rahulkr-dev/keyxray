import { describe, expect, it } from 'vitest';
import { LAYOUTS, seededRandom } from '#lib/engine/index.ts';
import { lessonWords, newLettersOn, PROGRAM_DAYS, unlockedLetters, unlockOrder } from './program';

describe('unlockOrder', () => {
	it('starts with the new layout’s home row', () => {
		expect(unlockOrder(LAYOUTS.colemak).slice(0, 10)).toEqual([...'arstdhneio']);
		expect(unlockOrder(LAYOUTS.dvorak).slice(0, 10)).toEqual([...'aoeuidhtns']);
	});

	it('covers the whole alphabet once', () => {
		expect([...unlockOrder(LAYOUTS.colemak)].sort().join('')).toBe('abcdefghijklmnopqrstuvwxyz');
	});
});

describe('unlockedLetters', () => {
	it('stays on the home row at first, then grows to the full alphabet', () => {
		const counts = Array.from(
			{ length: PROGRAM_DAYS },
			(_, i) => unlockedLetters(LAYOUTS.colemak, i + 1).length
		);

		expect(counts.slice(0, 3)).toEqual([10, 10, 10]);
		expect(counts.slice(-3)).toEqual([26, 26, 26]);
		expect(counts.every((n, i) => !i || n >= counts[i - 1])).toBe(true);
	});

	it('introduces each letter exactly once', () => {
		const introduced = Array.from({ length: PROGRAM_DAYS }, (_, i) =>
			newLettersOn(LAYOUTS.dvorak, i + 1)
		).flat();

		expect(introduced).toHaveLength(16);
		expect(new Set(introduced).size).toBe(16);
	});
});

describe('lessonWords', () => {
	it('uses only unlocked letters, in real words', () => {
		const letters = unlockedLetters(LAYOUTS.colemak, 1);
		const words = lessonWords(letters, seededRandom(2));

		expect(words).toHaveLength(50);
		expect(words.every((w) => [...w].every((c) => letters.includes(c)))).toBe(true);
	});
});
