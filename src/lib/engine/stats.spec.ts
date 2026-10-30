import { describe, expect, it } from 'vitest';
import { TypingSession } from './session';
import { computeStats, PAUSE_MS } from './stats';
import { typeInto } from './testing';

function statsFor(text: string, input: string, intervalMs: number, durationMs: number) {
	const session = new TypingSession(text);
	typeInto(session, input, intervalMs);
	return computeStats(session.log, session.states, durationMs);
}

describe('computeStats', () => {
	it('judges keystrokes the way the session did', () => {
		const session = new TypingSession('café', { accentInsensitive: true });
		const end = typeInto(session, 'cafe');
		const stats = computeStats(
			session.log,
			session.states,
			session.elapsedAt(end),
			session.matches
		);

		expect(stats.accuracy).toBe(1);
		expect(stats.errorKeystrokes).toBe(0);
	});

	it('computes 60 WPM for 60 clean characters in 12 seconds', () => {
		const text = 'a'.repeat(60);
		const stats = statsFor(text, text, 200, 12_000);

		expect(stats.wpm).toBeCloseTo(60);
		expect(stats.rawWpm).toBeCloseTo(60);
		expect(stats.trueWpm).toBeCloseTo(60);
		expect(stats.accuracy).toBe(1);
		expect(stats.correctionMs).toBe(0);
	});

	it('keeps corrected characters in WPM but not in true WPM', () => {
		// "cat" with the "a" mistyped then fixed: c, x, Backspace, a, t
		const stats = statsFor('cat', 'cx\bat', 100, 60_000);

		expect(stats.wpm).toBeCloseTo(3 / 5);
		expect(stats.trueWpm).toBeCloseTo(2 / 5);
		expect(stats.rawWpm).toBeCloseTo(4 / 5);
		expect(stats.accuracy).toBeCloseTo(3 / 4);
		expect(stats.errorKeystrokes).toBe(1);
		expect(stats.backspaces).toBe(1);
	});

	it('counts the wrong key, the backspace, and the retype as correction time', () => {
		const stats = statsFor('cat', 'cx\bat', 100, 60_000);

		expect(stats.correctionMs).toBe(300);
	});

	it('leaves uncorrected errors out of WPM', () => {
		const stats = statsFor('cat', 'cxt', 100, 60_000);

		expect(stats.wpm).toBeCloseTo(2 / 5);
		expect(stats.accuracy).toBeCloseTo(2 / 3);
	});

	it('caps long pauses when measuring correction time', () => {
		const session = new TypingSession('ab');
		session.type('x', 'KeyX', 0);
		session.backspace('Backspace', 10_000);
		const stats = computeStats(session.log, session.states, 60_000);

		expect(stats.correctionMs).toBe(PAUSE_MS);
	});

	it('returns zero speeds and full accuracy for an empty session', () => {
		const stats = computeStats([], ['pending'], 0);

		expect(stats).toMatchObject({ wpm: 0, rawWpm: 0, trueWpm: 0, accuracy: 1 });
	});
});
