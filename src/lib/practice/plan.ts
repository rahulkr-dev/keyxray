import {
	bigramProfile,
	buildDrill,
	chooseTargets,
	COMMON_WORDS,
	MIN_ATTEMPTS,
	randomWords,
	scheduleReview,
	type BigramProfile,
	type BigramStat,
	type KeystrokeEvent,
	type Review,
	type RichText
} from '#lib/engine/index.ts';
import type { StoredSession } from '#lib/storage/db.ts';

/** The profile reads this many of the latest sessions, so habits already fixed fade out. */
const RECENT_SESSIONS = 20;
const WARMUP_WORDS = 20;
/** The warm-up sticks to the easiest, most common words. */
const WARMUP_VOCABULARY = COMMON_WORDS.slice(0, 200);
const DRILL_WORDS = 36;
const CHECK_WORDS = 250;
export const CHECK_DURATION_MS = 30_000;
const DAY_MS = 86_400_000;

export interface PracticePlan {
	/** The typist's recent typing, which the drill is judged against. */
	profile: BigramProfile;
	/** Bigrams the drill works on. */
	targets: string[];
	/** True when nothing is weak enough to target, so the drill works on the slowest pairs. */
	polishing: boolean;
}

/** The typist's recent typing: their latest sessions' letter pairs and typical pace. */
export const recentProfile = (sessions: readonly StoredSession[]) =>
	bigramProfile(sessions.slice(-RECENT_SESSIONS).map((s) => s.log));

/**
 * Plans today's practice from stored sessions and the review schedule. Returns `null`
 * until there is enough typing to know what to work on.
 */
export function planPractice(
	sessions: readonly StoredSession[],
	reviews: readonly Review[],
	now: number
): PracticePlan | null {
	const profile = recentProfile(sessions);
	if (!profile) return null;

	const targets = chooseTargets(profile, reviews, COMMON_WORDS, now);
	if (targets.length) return { profile, targets, polishing: false };

	const slowest = profile.bigrams
		.filter((b) => b.attempts >= MIN_ATTEMPTS && COMMON_WORDS.some((w) => w.includes(b.bigram)))
		.slice(0, 3)
		.map((b) => b.bigram);
	return { profile, targets: slowest, polishing: true };
}

export const warmupText = (random: () => number) =>
	randomWords(WARMUP_WORDS, random, WARMUP_VOCABULARY).join(' ');

export const drillText = (targets: readonly string[], random: () => number) =>
	buildDrill(targets, COMMON_WORDS, random, DRILL_WORDS).join(' ');

export const checkText = (random: () => number) => randomWords(CHECK_WORDS, random).join(' ');

export interface TargetResult {
	bigram: string;
	/** In recent typing, before today's drill. */
	before: BigramStat | undefined;
	/** In today's drill. */
	after: BigramStat | undefined;
	/** The updated schedule, when the drill gave enough evidence to judge. */
	review: Review | undefined;
}

/** Judges each target from the drill's keystrokes and moves it along the review schedule. */
export function reviewDrill(
	plan: PracticePlan,
	drillLog: readonly KeystrokeEvent[],
	reviews: readonly Review[],
	now: number
): TargetResult[] {
	const drill = bigramProfile([drillLog], plan.profile);
	return plan.targets.map((bigram) => {
		const after = drill?.bigrams.find((b) => b.bigram === bigram);
		const previous = reviews.find((r) => r.bigram === bigram);
		return {
			bigram,
			before: plan.profile.bigrams.find((b) => b.bigram === bigram),
			after,
			review:
				after && after.attempts >= MIN_ATTEMPTS
					? scheduleReview(previous, bigram, after.score, now)
					: undefined
		};
	});
}

const ms = (value: number) => `${Math.round(value)} ms`;

function comesBack(review: Review, now: number): string {
	const days = Math.round((review.dueAt - now) / DAY_MS);
	return days <= 1 ? 'tomorrow' : `in ${days} days`;
}

export interface PracticeInsight {
	title: RichText;
	detail: RichText;
	/** Whether any target got faster in the drill. */
	improved: boolean;
}

/** The one finding to show at the end of practice. */
export function practiceInsight(results: readonly TargetResult[], now: number): PracticeInsight {
	const timed = results.filter((r) => r.before?.samples && r.after?.samples);
	const improved = timed
		.filter((r) => r.after!.meanMs < r.before!.meanMs)
		.sort((a, b) => b.before!.meanMs / b.after!.meanMs - a.before!.meanMs / a.after!.meanMs);

	if (improved.length) {
		const { bigram, before, after, review } = improved[0];
		return {
			title: [
				'Your ',
				{ code: bigram },
				` went from ${ms(before!.meanMs)} to ${ms(after!.meanMs)}`
			],
			detail: review
				? [
						'It comes back ',
						comesBack(review, now),
						review.box > 0
							? ' to make sure it sticks.'
							: ', because it’s still slower than the rest.'
					]
				: ['Keep it up in tomorrow’s practice.'],
			improved: true
		};
	}

	const slow = timed[0];
	if (slow) {
		return {
			title: [{ code: slow.bigram }, ` is still at ${ms(slow.after!.meanMs)}`],
			detail: [
				'Movements like this take a few sessions to speed up. ',
				slow.review ? `It comes back ${comesBack(slow.review, now)}.` : 'Keep at it tomorrow.'
			],
			improved: false
		};
	}

	return {
		title: ['Practice done for today'],
		detail: ['Come back tomorrow for a new plan built from today’s typing.'],
		improved: false
	};
}

/** Whether a practice was finished on the same calendar day as `now`, in local time. */
export function practisedToday(sessions: readonly StoredSession[], now: number): boolean {
	const today = new Date(now).toDateString();
	return sessions.some(
		(s) =>
			s.source.kind === 'practice' &&
			s.source.step === 'check' &&
			new Date(s.startedAt).toDateString() === today
	);
}
