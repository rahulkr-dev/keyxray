import { describe, expect, it } from 'vitest';
import {
	bigramProfile,
	buildDrill,
	chooseTargets,
	REVIEW_INTERVALS_DAYS,
	scheduleReview,
	WEAK_SCORE,
	weakBigrams,
	type Review
} from './prescription';
import { TypingSession } from './session';
import { typeTimed } from './testing';
import { COMMON_WORDS, seededRandom } from './words';

const TEXT = 'you out your our loud round about the quick brown fox jumps over the lazy dog';
const DAY = 86_400_000;

function logOf(
	text: string,
	input = text,
	gapMs: (prev: string, next: string) => number = () => 100
) {
	const session = new TypingSession(text);
	typeTimed(session, input, gapMs);
	return session.log;
}

const slowOu = (prev: string, next: string) => (prev + next === 'ou' ? 300 : 100);

describe('bigramProfile', () => {
	it('returns null with too few clean keystrokes', () => {
		expect(bigramProfile([logOf('hello')])).toBeNull();
	});

	it('scores an evenly typed text as typical throughout', () => {
		const profile = bigramProfile([logOf(TEXT)])!;

		expect(profile.baselineMs).toBe(100);
		expect(profile.bigrams.every((b) => Math.abs(b.score - 1) < 1e-9)).toBe(true);
	});

	it('puts a slow pair first and pools evidence across sessions', () => {
		const profile = bigramProfile([logOf(TEXT, TEXT, slowOu), logOf(TEXT, TEXT, slowOu)])!;
		const [worst] = profile.bigrams;

		expect(worst).toMatchObject({ bigram: 'ou', meanMs: 300, samples: 14, attempts: 14 });
		expect(worst.score).toBeGreaterThan(2.5);
	});

	it('counts mistakes against the pair they happened on', () => {
		// "th" goes wrong both times "the" appears.
		const input = TEXT.replaceAll('the', 'tje');
		const profile = bigramProfile([logOf(TEXT, input)])!;
		const th = profile.bigrams.find((b) => b.bigram === 'th')!;

		expect(th).toMatchObject({ attempts: 2, errors: 2, samples: 0 });
		expect(profile.bigrams[0].bigram).toBe('th');
	});

	it('scores against a reference profile', () => {
		const profile = bigramProfile([logOf(TEXT)], { baselineMs: 50, errorRate: 0 })!;

		expect(profile.baselineMs).toBe(50);
		expect(profile.bigrams[0].score).toBeGreaterThan(1.5);
	});
});

describe('weakBigrams', () => {
	it('keeps only costly pairs seen often enough', () => {
		const profile = bigramProfile([logOf(TEXT, TEXT, slowOu)])!;

		expect(weakBigrams(profile).map((b) => b.bigram)).toEqual(['ou']);
	});
});

describe('scheduleReview', () => {
	it('moves a passed bigram to a longer interval each time', () => {
		const first = scheduleReview(undefined, 'ou', 1.0, 0);
		const second = scheduleReview(first, 'ou', 1.0, first.dueAt);

		expect(first).toEqual({
			bigram: 'ou',
			box: 1,
			dueAt: REVIEW_INTERVALS_DAYS[1] * DAY,
			score: 1
		});
		expect(second.box).toBe(2);
		expect(second.dueAt - first.dueAt).toBe(REVIEW_INTERVALS_DAYS[2] * DAY);
	});

	it('sends a still-weak bigram back to tomorrow', () => {
		const review: Review = { bigram: 'ou', box: 3, dueAt: 0, score: 1 };

		expect(scheduleReview(review, 'ou', WEAK_SCORE, 0)).toMatchObject({ box: 0, dueAt: DAY });
	});

	it('stops growing the interval at the last box', () => {
		const last = REVIEW_INTERVALS_DAYS.length - 1;
		const review: Review = { bigram: 'ou', box: last, dueAt: 0, score: 1 };

		expect(scheduleReview(review, 'ou', 1, 0).box).toBe(last);
	});
});

describe('chooseTargets', () => {
	const profile = bigramProfile([logOf(TEXT, TEXT, slowOu)])!;

	it('picks new weak bigrams', () => {
		expect(chooseTargets(profile, [], COMMON_WORDS, 0)).toEqual(['ou']);
	});

	it('puts due reviews first and leaves resting bigrams alone', () => {
		const reviews: Review[] = [
			{ bigram: 'ou', box: 2, dueAt: 10 * DAY, score: 1.6 },
			{ bigram: 'th', box: 1, dueAt: DAY, score: 1.4 }
		];

		expect(chooseTargets(profile, reviews, COMMON_WORDS, 2 * DAY)).toEqual(['th']);
	});

	it('skips bigrams that no word contains', () => {
		const reviews: Review[] = [{ bigram: 'qz', box: 0, dueAt: 0, score: 2 }];

		expect(chooseTargets(null, reviews, COMMON_WORDS, 0)).toEqual([]);
	});
});

describe('buildDrill', () => {
	it('uses real words containing the targets, taking turns between them', () => {
		const words = buildDrill(['ou', 'th'], COMMON_WORDS, seededRandom(1), 10);

		expect(words).toHaveLength(10);
		words.forEach((word, i) => {
			expect(COMMON_WORDS).toContain(word);
			expect(word).toContain(i % 2 ? 'th' : 'ou');
		});
	});

	it('never repeats a word back to back', () => {
		const words = buildDrill(['qu'], COMMON_WORDS, seededRandom(7), 50);

		expect(words.every((word, i) => word !== words[i - 1])).toBe(true);
	});

	it('returns nothing when no word fits', () => {
		expect(buildDrill(['qz'], COMMON_WORDS, seededRandom(1))).toEqual([]);
	});
});
