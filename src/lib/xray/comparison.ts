import type { SessionStats } from '#lib/engine/index.ts';

type Run = Pick<SessionStats, 'wpm' | 'charKeystrokes'>;

/** Fewer keystrokes than this is an abandoned test, whose speed says nothing. */
const MIN_KEYSTROKES = 40;

/**
 * One line on how a test went against earlier ones, oldest first. Rounded, so it agrees
 * with the whole numbers on screen. `null` when there is nothing fair to compare.
 */
export function compareWithPast(run: Run, past: readonly Run[]): string | null {
	const earlier = past.filter((p) => p.charKeystrokes >= MIN_KEYSTROKES).map((p) => p.wpm);
	const last = earlier.at(-1);
	if (last === undefined || run.charKeystrokes < MIN_KEYSTROKES) return null;

	const wpm = Math.round(run.wpm);
	const delta = wpm - Math.round(last);
	const change =
		delta === 0 ? 'Same as last test' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} vs last test`;
	return wpm > Math.round(Math.max(...earlier)) ? `New best · ${change}` : change;
}
