import { describe, expect, it } from 'vitest';
import { COMMON_WORDS, randomWords, seededRandom } from './words';

describe('COMMON_WORDS', () => {
	it('contains a large set of lowercase words', () => {
		expect(COMMON_WORDS.length).toBeGreaterThan(500);
		expect(COMMON_WORDS.every((w) => /^[a-z]+$/.test(w))).toBe(true);
	});
});

describe('randomWords', () => {
	it('is reproducible with the same seed', () => {
		expect(randomWords(20, seededRandom(42))).toEqual(randomWords(20, seededRandom(42)));
	});

	it('returns the requested number of words from the list', () => {
		const words = randomWords(50, seededRandom(1));

		expect(words).toHaveLength(50);
		expect(words.every((w) => COMMON_WORDS.includes(w))).toBe(true);
	});

	it('never repeats a word back to back', () => {
		const words = randomWords(200, seededRandom(7), ['a', 'b']);

		expect(words.every((w, i) => i === 0 || w !== words[i - 1])).toBe(true);
	});
});
