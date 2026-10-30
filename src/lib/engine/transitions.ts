import type { KeystrokeEvent } from './session';
import { PAUSE_MS } from './stats';

/** A move from one character to the next, with the second typed on its first attempt. */
export interface Transition {
	from: string;
	to: string;
	/** When `to` was typed, in milliseconds since the session's first keystroke. */
	at: number;
	/** Whether `to` was typed wrong. */
	error: boolean;
	/**
	 * Time between the two keystrokes, or `null` when it says nothing about speed:
	 * `to` was wrong, the typist paused, or an IME committed both characters at once.
	 */
	ms: number | null;
}

/**
 * Every transition in a log where the first character was right, so the second
 * keystroke reflects the movement between them rather than recovery from a mistake.
 */
export function transitions(log: readonly KeystrokeEvent[]): Transition[] {
	const result: Transition[] = [];
	const attempted = new Set<number>();

	log.forEach((event, i) => {
		if (event.kind !== 'char') return;
		const firstTry = !attempted.has(event.index);
		attempted.add(event.index);

		const prev = log[i - 1];
		if (!firstTry || prev?.kind !== 'char' || prev.index !== event.index - 1) return;
		if (prev.key !== prev.expected) return;

		const error = event.key !== event.expected;
		const gap = event.t - prev.t;
		// An IME commits a whole composition at once, so its characters share a timestamp.
		const timed = !error && gap > 0 && gap <= PAUSE_MS;
		result.push({
			from: prev.expected,
			to: event.expected,
			at: event.t,
			error,
			ms: timed ? gap : null
		});
	});
	return result;
}
