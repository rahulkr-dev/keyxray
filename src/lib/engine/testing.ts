import type { TypingSession } from './session';

/**
 * Feeds `input` into `session` one keystroke every `intervalMs`, starting at `start`.
 * `\b` stands for Backspace. Returns the stamp after the last keystroke.
 */
export function typeInto(
	session: TypingSession,
	input: string,
	intervalMs = 100,
	start = 1000
): number {
	let stamp = start;
	for (const char of input) {
		if (char === '\b') session.backspace('Backspace', stamp);
		else session.type(char, '', stamp);
		stamp += intervalMs;
	}
	return stamp - intervalMs;
}
