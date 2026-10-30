import type { CharState, KeystrokeEvent } from './session';

/** Gaps longer than this are treated as the typist pausing, not typing. */
export const PAUSE_MS = 2000;

export interface SessionStats {
	durationMs: number;
	/** Correct characters left on screen, per minute, at 5 characters per word. */
	wpm: number;
	/** Every character keystroke, right or wrong, per minute. */
	rawWpm: number;
	/** Only characters typed correctly on the first attempt count. */
	trueWpm: number;
	/** Share of character keystrokes that were correct when typed. */
	accuracy: number;
	charKeystrokes: number;
	errorKeystrokes: number;
	backspaces: number;
	/** Time spent on wrong keystrokes, backspaces, and retyping corrected characters. */
	correctionMs: number;
}

function perMinute(chars: number, durationMs: number): number {
	return durationMs > 0 ? chars / 5 / (durationMs / 60_000) : 0;
}

/**
 * Speed and accuracy for a session. `matches` decides whether a keystroke was right; pass
 * the session's own when it is lenient, such as about accents.
 */
export function computeStats(
	log: readonly KeystrokeEvent[],
	states: readonly CharState[],
	durationMs: number,
	matches: (key: string, expected: string) => boolean = (key, expected) => key === expected
): SessionStats {
	let charKeystrokes = 0;
	let errorKeystrokes = 0;
	let backspaces = 0;
	let correctionMs = 0;
	const wrongBefore = new Set<number>();

	log.forEach((event, i) => {
		const gap = i === 0 ? 0 : Math.min(event.t - log[i - 1].t, PAUSE_MS);

		if (event.kind === 'backspace') {
			backspaces++;
			correctionMs += gap;
			return;
		}

		charKeystrokes++;
		if (!matches(event.key, event.expected)) {
			errorKeystrokes++;
			wrongBefore.add(event.index);
			correctionMs += gap;
		} else if (wrongBefore.has(event.index)) {
			correctionMs += gap;
		}
	});

	const correctChars = states.filter((s) => s === 'correct' || s === 'corrected').length;
	const firstTryChars = states.filter((s) => s === 'correct').length;

	return {
		durationMs,
		wpm: perMinute(correctChars, durationMs),
		rawWpm: perMinute(charKeystrokes, durationMs),
		trueWpm: perMinute(firstTryChars, durationMs),
		accuracy: charKeystrokes > 0 ? (charKeystrokes - errorKeystrokes) / charKeystrokes : 1,
		charKeystrokes,
		errorKeystrokes,
		backspaces,
		correctionMs
	};
}
