import { describe, expect, it } from 'vitest';
import { compareWithPast } from './comparison';

const run = (wpm: number, charKeystrokes = 300) => ({ wpm, charKeystrokes });

describe('compareWithPast', () => {
	it('has nothing to say on a first test', () => {
		expect(compareWithPast(run(50), [])).toBeNull();
	});

	it('compares with the most recent test', () => {
		expect(compareWithPast(run(50), [run(70), run(47)])).toBe('+3 vs last test');
		expect(compareWithPast(run(50), [run(40), run(52)])).toBe('−2 vs last test');
		expect(compareWithPast(run(50.2), [run(70), run(49.8)])).toBe('Same as last test');
	});

	it('calls out a new best only when it beats every earlier test', () => {
		expect(compareWithPast(run(60), [run(58), run(40)])).toBe('New best · +20 vs last test');
		expect(compareWithPast(run(58), [run(58), run(40)])).toBe('+18 vs last test');
	});

	it('ignores abandoned tests on either side', () => {
		expect(compareWithPast(run(58), [run(50), run(2, 12)])).toBe('New best · +8 vs last test');
		expect(compareWithPast(run(58), [run(2, 12)])).toBeNull();
		expect(compareWithPast(run(2, 12), [run(50)])).toBeNull();
	});
});
