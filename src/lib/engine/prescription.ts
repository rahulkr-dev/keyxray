import type { KeystrokeEvent } from './session';
import { transitions } from './transitions';
import { MIN_FLOW_SAMPLES } from './xray';

/** Weight, in samples, that pulls a sparse bigram's average toward the typist's overall one. */
const PRIOR_SAMPLES = 2;
const PRIOR_ATTEMPTS = 5;
/** A mistake costs about this many keystrokes: the wrong key, a backspace, and the retype. */
const ERROR_COST = 3;
/** A bigram this much costlier than the typist's typical one is worth drilling. */
export const WEAK_SCORE = 1.3;
/** Fewer attempts than this and a bigram's score is mostly guesswork. */
export const MIN_ATTEMPTS = 3;
const DAY_MS = 86_400_000;
/** Days until the next review, by Leitner box. Box 0 holds bigrams that are still weak. */
export const REVIEW_INTERVALS_DAYS = [1, 2, 4, 8, 16, 32];

export interface BigramStat {
	/** Two lowercase letters. */
	bigram: string;
	/** Times the second letter was typed right after a correct first letter. */
	attempts: number;
	errors: number;
	/** Attempts that could be timed. */
	samples: number;
	meanMs: number;
	/**
	 * Expected cost of the movement, counting time lost to mistakes, relative to the
	 * typist's typical movement. 1 is typical; 1.5 costs half as much again.
	 */
	score: number;
}

export interface BigramProfile {
	/** Median time between two clean keystrokes. */
	baselineMs: number;
	errorRate: number;
	/** Most costly first. */
	bigrams: BigramStat[];
}

const isLetter = (char: string) => /^\p{L}$/u.test(char);

function median(values: readonly number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Scores every letter pair across a set of sessions. Pass a `reference` profile to score
 * against the typist's usual speed and accuracy rather than these sessions' own, as when
 * judging a short drill full of hard pairs. Returns `null` when there are too few clean
 * keystrokes to say anything reliable.
 */
export function bigramProfile(
	logs: readonly (readonly KeystrokeEvent[])[],
	reference?: Pick<BigramProfile, 'baselineMs' | 'errorRate'>
): BigramProfile | null {
	const all = logs.flatMap((log) => transitions(log));
	const timed = all.flatMap((t) => (t.ms === null ? [] : [t.ms]));
	if (timed.length < MIN_FLOW_SAMPLES) return null;

	const baseline = reference?.baselineMs ?? median(timed);
	const errorRate = reference?.errorRate ?? all.filter((t) => t.error).length / all.length;
	const typicalCost = baseline * (1 + ERROR_COST * errorRate);

	const totals = new Map<
		string,
		{ attempts: number; errors: number; samples: number; ms: number }
	>();
	for (const { from, to, error, ms } of all) {
		if (!isLetter(from) || !isLetter(to)) continue;
		const bigram = (from + to).toLowerCase();
		const total = totals.get(bigram) ?? { attempts: 0, errors: 0, samples: 0, ms: 0 };
		total.attempts++;
		if (error) total.errors++;
		if (ms !== null) {
			total.samples++;
			total.ms += ms;
		}
		totals.set(bigram, total);
	}

	const bigrams = [...totals].map(([bigram, { attempts, errors, samples, ms }]) => {
		const smoothedMs = (ms + PRIOR_SAMPLES * baseline) / (samples + PRIOR_SAMPLES);
		const smoothedErrors = (errors + PRIOR_ATTEMPTS * errorRate) / (attempts + PRIOR_ATTEMPTS);
		return {
			bigram,
			attempts,
			errors,
			samples,
			meanMs: samples ? ms / samples : 0,
			score: (smoothedMs + ERROR_COST * smoothedErrors * baseline) / typicalCost
		};
	});
	bigrams.sort((a, b) => b.score - a.score);

	return { baselineMs: baseline, errorRate, bigrams };
}

/** Bigrams costly enough, on enough evidence, to drill. Most costly first. */
export function weakBigrams(profile: BigramProfile): BigramStat[] {
	return profile.bigrams.filter((b) => b.attempts >= MIN_ATTEMPTS && b.score >= WEAK_SCORE);
}

/** Spaced-repetition state for one bigram (a Leitner box). */
export interface Review {
	bigram: string;
	box: number;
	/** Epoch milliseconds when the bigram should come back. */
	dueAt: number;
	/** Score at the last review. */
	score: number;
}

/**
 * Updates a bigram's schedule after it was practised. A pass (no longer weak) moves it
 * to a longer interval; a fail sends it back to tomorrow.
 */
export function scheduleReview(
	previous: Review | undefined,
	bigram: string,
	score: number,
	now: number
): Review {
	const passed = score < WEAK_SCORE;
	const box = passed ? Math.min((previous?.box ?? 0) + 1, REVIEW_INTERVALS_DAYS.length - 1) : 0;
	return { bigram, box, dueAt: now + REVIEW_INTERVALS_DAYS[box] * DAY_MS, score };
}

/**
 * Picks the bigrams for today's drill: reviews that have come due first, then newly
 * found weak bigrams. Bigrams resting until a later review are left alone, and so are
 * bigrams no word in `vocabulary` contains.
 */
export function chooseTargets(
	profile: BigramProfile | null,
	reviews: readonly Review[],
	vocabulary: readonly string[],
	now: number,
	count = 3
): string[] {
	const scheduled = new Map(reviews.map((r) => [r.bigram, r]));
	const scoreOf = (bigram: string) =>
		profile?.bigrams.find((b) => b.bigram === bigram)?.score ?? scheduled.get(bigram)?.score ?? 0;
	const drillable = (bigram: string) => vocabulary.some((word) => word.includes(bigram));

	const due = reviews
		.filter((r) => r.dueAt <= now)
		.map((r) => r.bigram)
		.sort((a, b) => scoreOf(b) - scoreOf(a));
	const fresh = (profile ? weakBigrams(profile) : [])
		.map((b) => b.bigram)
		.filter((bigram) => !scheduled.has(bigram));

	return [...due, ...fresh].filter(drillable).slice(0, count);
}

/** Drills draw on this many of the most common words containing each bigram. */
const WORDS_PER_TARGET = 12;

/**
 * A drill of real words that exercise the target bigrams, taking turns between targets
 * and never repeating a word back to back. `vocabulary` is ordered by frequency.
 */
export function buildDrill(
	targets: readonly string[],
	vocabulary: readonly string[],
	random: () => number,
	wordCount = 36
): string[] {
	const pools = targets
		.map((bigram) => vocabulary.filter((word) => word.includes(bigram)).slice(0, WORDS_PER_TARGET))
		.filter((pool) => pool.length);
	if (!pools.length) return [];

	const words: string[] = [];
	for (let i = 0; words.length < wordCount; i++) {
		const pool = pools[i % pools.length];
		let word = pool[Math.floor(random() * pool.length)];
		if (word === words.at(-1) && pool.length > 1)
			word = pool[(pool.indexOf(word) + 1) % pool.length];
		words.push(word);
	}
	return words;
}
