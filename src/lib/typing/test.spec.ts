import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TypingTest } from './test.svelte';

let clock = 0;

function makeTest(text = 'one two', durationMs = 1000) {
	return new TypingTest({ durationMs, makeText: () => text, now: () => clock });
}

/** Types `input` one key every 100 ms, advancing the clock. `\b` is Backspace. */
function typeInto(test: TypingTest, input: string) {
	for (const char of input) {
		if (char === '\b') test.backspace('Backspace', clock);
		else test.type(char, '', clock);
		clock += 100;
		vi.advanceTimersByTime(100);
	}
}

beforeEach(() => {
	clock = 0;
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('TypingTest', () => {
	it('waits for the first keystroke before starting the countdown', () => {
		const test = makeTest();
		vi.advanceTimersByTime(5000);

		expect(test.phase).toBe('ready');
		expect(test.remainingMs).toBe(1000);

		typeInto(test, 'o');
		expect(test.phase).toBe('running');
	});

	it('mirrors character states and the cursor from the session', () => {
		const test = makeTest();
		typeInto(test, 'ox');

		expect(test.states.slice(0, 3)).toEqual(['correct', 'error', 'pending']);
		expect(test.cursor).toBe(2);
	});

	it('counts down and finishes when time runs out', () => {
		const test = makeTest('a long text that will not be finished');
		typeInto(test, 'a long');
		expect(test.remainingMs).toBe(400);

		clock += 400;
		vi.advanceTimersByTime(400);

		expect(test.phase).toBe('finished');
		expect(test.stats?.durationMs).toBe(1000);
	});

	it('ignores keystrokes stamped after the deadline even before the timer fires', () => {
		const test = makeTest('abcdef');
		test.type('a', '', 0);
		test.type('b', '', 1000);

		expect(test.phase).toBe('finished');
		expect(test.log).toHaveLength(1);
	});

	it('finishes early when the whole text is typed', () => {
		const test = makeTest('hi');
		typeInto(test, 'hi');

		expect(test.phase).toBe('finished');
		expect(test.stats?.durationMs).toBe(100);
	});

	it('mirrors every state a keystroke changes, such as skipped indentation', () => {
		const test = new TypingTest({
			durationMs: null,
			makeText: () => 'a\n  b',
			now: () => clock,
			autoIndent: true
		});
		typeInto(test, 'a\n');

		expect(test.states).toEqual(['correct', 'correct', 'auto', 'auto', 'pending']);
		expect(test.cursor).toBe(4);
	});

	it('deletes back to the start of the word', () => {
		const test = makeTest('one two three');
		typeInto(test, 'one tw');
		test.backspace('Backspace', clock, true);

		expect(test.cursor).toBe(4);

		test.backspace('Backspace', clock, true);
		expect(test.cursor).toBe(0);
	});

	it('restarts with fresh text and state', () => {
		let n = 0;
		const test = new TypingTest({
			durationMs: 1000,
			makeText: () => `text ${n++}`,
			now: () => clock
		});
		typeInto(test, 'tex');
		test.restart();

		expect(test.chars.join('')).toBe('text 1');
		expect(test.phase).toBe('ready');
		expect(test.cursor).toBe(0);
		expect(test.states.every((s) => s === 'pending')).toBe(true);

		vi.advanceTimersByTime(5000);
		expect(test.remainingMs).toBe(1000);
	});

	it('runs untimed when there is no duration, ending only with the text', () => {
		const test = new TypingTest({ durationMs: null, makeText: () => 'hi there', now: () => clock });
		typeInto(test, 'hi th');
		clock += 120_000;
		vi.advanceTimersByTime(120_000);

		expect(test.phase).toBe('running');
		expect(test.elapsedMs).toBe(clock - 0);

		test.type('e', '', clock);
		test.type('r', '', clock);
		test.type('e', '', clock);

		expect(test.phase).toBe('finished');
		expect(test.stats?.durationMs).toBe(clock);
	});
});
