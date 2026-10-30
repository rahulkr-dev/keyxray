import type { KeystrokeEvent } from './session';

/**
 * Where a recorded session's cursor was `elapsedMs` after its first keystroke, so a
 * replay (a "ghost") can move exactly as the typist did, mistakes and fixes included.
 * `log` is in time order, as `TypingSession` records it.
 */
export function ghostCursor(log: readonly KeystrokeEvent[], elapsedMs: number): number {
	let cursor = 0;
	for (const event of log) {
		if (event.t > elapsedMs) break;
		cursor = event.kind === 'char' ? event.index + 1 : event.index;
	}
	return cursor;
}
