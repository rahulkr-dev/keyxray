import type { ProgressDay } from './history.ts';

const DAY_MS = 86_400_000;
/** Each side of the comparison covers this many days. */
export const PLATEAU_WINDOW_DAYS = 14;
/** Fewer test days than this in either window is too little to call. */
const MIN_DAYS = 4;
/** Gaining less than this between windows counts as standing still. */
const MIN_GAIN_WPM = 1;

export interface Plateau {
	/** Average over the last two weeks. */
	recentWpm: number;
	/** Average over the two weeks before. */
	previousWpm: number;
}

const average = (days: readonly ProgressDay[]) =>
	days.reduce((sum, d) => sum + d.wpm * d.tests, 0) / days.reduce((sum, d) => sum + d.tests, 0);

/**
 * Compares the last two weeks of timed tests with the two weeks before. Returns the
 * plateau when speed has stopped climbing, or `null` when it is still rising or there
 * isn't enough typing on both sides to tell.
 */
export function detectPlateau(days: readonly ProgressDay[], now: number): Plateau | null {
	const window = PLATEAU_WINDOW_DAYS * DAY_MS;
	const recent = days.filter((d) => d.day > now - window);
	const previous = days.filter((d) => d.day <= now - window && d.day > now - 2 * window);
	if (recent.length < MIN_DAYS || previous.length < MIN_DAYS) return null;

	const recentWpm = average(recent);
	const previousWpm = average(previous);
	return recentWpm - previousWpm < MIN_GAIN_WPM ? { recentWpm, previousWpm } : null;
}
