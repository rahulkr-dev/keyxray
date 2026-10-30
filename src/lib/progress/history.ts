import type { StoredSession } from '#lib/storage/db.ts';

/** The timed tests on one calendar day, in local time. */
export interface ProgressDay {
	/** Local midnight, epoch milliseconds. */
	day: number;
	tests: number;
	wpm: number;
	trueWpm: number;
	accuracy: number;
}

const DAY_MS = 86_400_000;

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Averages the timed tests (X-Ray tests and practice checks) by day, oldest first.
 * Passages and drills are left out: their text differs too much to compare speeds.
 */
export function progressByDay(sessions: readonly StoredSession[]): ProgressDay[] {
	const byDay = new Map<number, StoredSession[]>();
	for (const session of sessions) {
		if (session.mode !== 'test') continue;
		const day = midnight(session.startedAt);
		byDay.set(day, [...(byDay.get(day) ?? []), session]);
	}
	return [...byDay]
		.sort(([a], [b]) => a - b)
		.map(([day, tests]) => ({
			day,
			tests: tests.length,
			wpm: mean(tests.map((s) => s.stats.wpm)),
			trueWpm: mean(tests.map((s) => s.stats.trueWpm)),
			accuracy: mean(tests.map((s) => s.stats.accuracy))
		}));
}

/** Days in the last `days` (including today) with a finished practice. */
export function practiceDays(sessions: readonly StoredSession[], now: number, days = 7): number {
	const since = midnight(now) - (days - 1) * DAY_MS;
	const practised = new Set(
		sessions
			.filter((s) => s.source.kind === 'practice' && s.source.step === 'check')
			.map((s) => midnight(s.startedAt))
			.filter((day) => day >= since)
	);
	return practised.size;
}

/**
 * Average WPM over the latest week of tests compared with the first week, so one
 * good or bad day doesn't decide the trend. `null` until the two weeks don't overlap.
 */
export function wpmChange(days: readonly ProgressDay[]): { from: number; to: number } | null {
	if (days.length < 2) return null;
	const first = days.filter((d) => d.day < days[0].day + 7 * DAY_MS);
	const latest = days.filter((d) => d.day > days.at(-1)!.day - 7 * DAY_MS);
	if (first.at(-1)!.day >= latest[0].day) return null;
	const weighted = (list: readonly ProgressDay[]) =>
		list.reduce((sum, d) => sum + d.wpm * d.tests, 0) / list.reduce((sum, d) => sum + d.tests, 0);
	return { from: weighted(first), to: weighted(latest) };
}
