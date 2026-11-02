import { fingerForCode, type Finger, type Layout } from './layouts';
import type { KeystrokeEvent } from './session';
import { PAUSE_MS, type SessionStats } from './stats';
import { transitions } from './transitions';

/** Fewer clean transitions than this and the X-Ray would be mostly noise. */
export const MIN_FLOW_SAMPLES = 20;
/** Weight, in samples, that pulls a sparse average toward the overall average. */
const PRIOR_SAMPLES = 2;
/** A gap this many times the typical gap counts as a hesitation. */
export const HESITATION_FACTOR = 2.5;
/** A letter pair must be at least this much slower than average to headline. */
const SLOW_PAIR_RATIO = 1.6;
const FINGER_ERROR_SHARE = 0.4;
const CORRECTION_SHARE = 0.1;

export const FINGERS: readonly Finger[] = [
	'L-pinky',
	'L-ring',
	'L-middle',
	'L-index',
	'thumb',
	'R-index',
	'R-middle',
	'R-ring',
	'R-pinky'
];

export const FINGER_NAMES: Record<Finger, string> = {
	'L-pinky': 'left pinky',
	'L-ring': 'left ring finger',
	'L-middle': 'left middle finger',
	'L-index': 'left index finger',
	thumb: 'thumb',
	'R-index': 'right index finger',
	'R-middle': 'right middle finger',
	'R-ring': 'right ring finger',
	'R-pinky': 'right pinky'
};

interface Timing {
	samples: number;
	meanMs: number;
	/** Mean time divided by the typist's typical time, after smoothing toward 1 for sparse data. */
	ratio: number;
}

export interface KeyStat extends Timing {
	code: string;
	presses: number;
	errors: number;
	errorRate: number;
}

export interface PairStat extends Timing {
	pair: string;
}

export interface FingerStat {
	finger: Finger;
	presses: number;
	errors: number;
	errorRate: number;
	/** Share of all errors in the test that this finger made. */
	errorShare: number;
}

export interface Hesitation {
	char: string;
	count: number;
}

export interface Rhythm {
	/** 0–100; 100 means every keystroke came at exactly the same pace. */
	score: number;
	label: 'steady' | 'uneven' | 'choppy';
}

/** Text with inline code spans, so the UI can set letters and pairs in monospace. */
export type RichText = readonly (string | { code: string })[];

export interface Insight {
	kind: 'slow-pairs' | 'finger-errors' | 'corrections' | 'rhythm' | 'balanced';
	title: RichText;
	detail: RichText;
}

export interface XRay {
	/** Median time between two clean keystrokes. */
	baselineMs: number;
	flowSamples: number;
	/** Keys typed at least once, by physical key code. */
	keys: KeyStat[];
	/** Letter pairs, slowest first. */
	pairs: PairStat[];
	/** Every finger, in `FINGERS` order. */
	fingers: FingerStat[];
	/** Characters typed after a noticeable pause, most frequent first. */
	hesitations: Hesitation[];
	rhythm: Rhythm;
	insight: Insight;
}

function median(values: readonly number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mean(values: readonly number[]): number {
	return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function timing(samples: readonly number[], baselineMs: number): Timing {
	const sum = samples.reduce((a, b) => a + b, 0);
	return {
		samples: samples.length,
		meanMs: samples.length ? sum / samples.length : 0,
		ratio: (sum + PRIOR_SAMPLES * baselineMs) / (samples.length + PRIOR_SAMPLES) / baselineMs
	};
}

function pushTo<K, V>(map: Map<K, V[]>, key: K, value: V): void {
	const list = map.get(key);
	if (list) list.push(value);
	else map.set(key, [value]);
}

const isLetter = (char: string) => /^\p{L}$/u.test(char);

const formatRatio = (ratio: number) => `${ratio.toFixed(1)}×`;

/**
 * Turns a test's keystroke log into the Keyboard X-Ray. Returns `null` when the log
 * holds too few clean keystrokes to say anything reliable.
 */
export function analyze(
	log: readonly KeystrokeEvent[],
	layout: Layout,
	stats: SessionStats
): XRay | null {
	const attempted = new Set<number>();
	const gaps: { char: string; ms: number }[] = [];
	const presses = new Map<string, number>();
	const errors = new Map<string, number>();

	log.forEach((event, i) => {
		if (event.kind !== 'char') return;
		const prev = log[i - 1];
		const firstTry = !attempted.has(event.index);
		attempted.add(event.index);

		const code = layout.positionOf(event.expected)?.code;
		if (code) {
			presses.set(code, (presses.get(code) ?? 0) + 1);
			if (event.key !== event.expected) errors.set(code, (errors.get(code) ?? 0) + 1);
		}

		if (!prev || prev.kind !== 'char' || !firstTry) return;
		const ms = event.t - prev.t;
		// An IME commits a whole composition at once, so its characters share a timestamp
		// and say nothing about how long each one took.
		if (ms > PAUSE_MS || ms <= 0) return;
		gaps.push({ char: event.expected, ms });
	});

	// Clean transitions: two correct keystrokes in a row, timed.
	const flows = transitions(log).flatMap(({ from, to, ms }) =>
		ms === null ? [] : [{ from, to, ms }]
	);

	if (flows.length < MIN_FLOW_SAMPLES) return null;

	const baselineMs = median(flows.map((f) => f.ms));

	const keyTimes = new Map<string, number[]>();
	const pairTimes = new Map<string, number[]>();
	for (const flow of flows) {
		const code = layout.positionOf(flow.to)?.code;
		if (code) pushTo(keyTimes, code, flow.ms);
		if (isLetter(flow.from) && isLetter(flow.to)) {
			pushTo(pairTimes, (flow.from + flow.to).toLowerCase(), flow.ms);
		}
	}

	const keys: KeyStat[] = [...presses].map(([code, count]) => {
		const keyErrors = errors.get(code) ?? 0;
		return {
			code,
			...timing(keyTimes.get(code) ?? [], baselineMs),
			presses: count,
			errors: keyErrors,
			errorRate: keyErrors / count
		};
	});

	const pairs: PairStat[] = [...pairTimes]
		.map(([pair, times]) => ({ pair, ...timing(times, baselineMs) }))
		.sort((a, b) => b.ratio - a.ratio);

	const totalErrors = keys.reduce((sum, k) => sum + k.errors, 0);
	const fingers: FingerStat[] = FINGERS.map((finger) => {
		const own = keys.filter((k) => fingerForCode(k.code) === finger);
		const fingerPresses = own.reduce((sum, k) => sum + k.presses, 0);
		const fingerErrors = own.reduce((sum, k) => sum + k.errors, 0);
		return {
			finger,
			presses: fingerPresses,
			errors: fingerErrors,
			errorRate: fingerPresses ? fingerErrors / fingerPresses : 0,
			errorShare: totalErrors ? fingerErrors / totalErrors : 0
		};
	});

	const hesitationCounts = new Map<string, number>();
	for (const gap of gaps) {
		if (gap.ms >= HESITATION_FACTOR * baselineMs) {
			const char = gap.char.toLowerCase();
			hesitationCounts.set(char, (hesitationCounts.get(char) ?? 0) + 1);
		}
	}
	const hesitations = [...hesitationCounts]
		.map(([char, count]) => ({ char, count }))
		.sort((a, b) => b.count - a.count);

	const flowTimes = flows.map((f) => f.ms);
	const avg = mean(flowTimes);
	const spread = Math.sqrt(mean(flowTimes.map((ms) => (ms - avg) ** 2))) / avg;
	const score = Math.round(Math.min(1, Math.max(0, 1 - spread)) * 100);
	const rhythm: Rhythm = {
		score,
		label: score >= 65 ? 'steady' : score >= 45 ? 'uneven' : 'choppy'
	};

	const xray = { baselineMs, flowSamples: flows.length, keys, pairs, fingers, hesitations, rhythm };
	return { ...xray, insight: pickInsight(xray, stats, layout) };
}

/**
 * The pairs to report, slowest first. Pairs seen only once are too noisy to call slow.
 * Ranked by measured time, so the order matches the times and multiples shown beside it.
 */
export function slowestPairs(pairs: readonly PairStat[]): PairStat[] {
	return pairs.filter((p) => p.samples >= 2).sort((a, b) => b.meanMs - a.meanMs);
}

/**
 * Chooses the one headline finding. Rules are checked in order of how actionable the
 * finding is: a specific slow movement, then a struggling finger, then the cost of
 * corrections, then rhythm.
 */
function pickInsight(xray: Omit<XRay, 'insight'>, stats: SessionStats, layout: Layout): Insight {
	const { baselineMs, keys, pairs, fingers, rhythm } = xray;
	const ms = (value: number) => `${Math.round(value)} ms`;

	const slow = slowestPairs(pairs)
		.filter((p) => p.meanMs / baselineMs >= SLOW_PAIR_RATIO)
		.slice(0, 2);
	if (slow.length) {
		const ratio = Math.min(...slow.map((p) => p.meanMs / baselineMs));
		const names: RichText =
			slow.length === 1
				? [{ code: slow[0].pair }]
				: [{ code: slow[0].pair }, ' and ', { code: slow[1].pair }];
		return {
			kind: 'slow-pairs',
			title: [
				'Your ',
				...names,
				` ${slow.length === 1 ? 'is' : 'are at least'} ${formatRatio(ratio)} slower than your typical pace`
			],
			detail: [
				`Most keystrokes take you about ${ms(baselineMs)}. `,
				slow.length === 1 ? 'This pair takes ' : 'These pairs take ',
				`${ms(mean(slow.map((p) => p.meanMs)))}. Smoothing out movements like these is the fastest way past a plateau.`
			]
		};
	}

	const worst = [...fingers].sort((a, b) => b.errors - a.errors)[0];
	const totalErrors = fingers.reduce((sum, f) => sum + f.errors, 0);
	if (totalErrors >= 3 && worst.errorShare >= FINGER_ERROR_SHARE) {
		const worstKeys = keys
			.filter((k) => fingerForCode(k.code) === worst.finger && k.errors > 0)
			.sort((a, b) => b.errors - a.errors)
			.map((k) => layout.labels.get(k.code) ?? k.code);
		return {
			kind: 'finger-errors',
			title: [
				`Your ${FINGER_NAMES[worst.finger]} makes ${Math.round(worst.errorShare * 100)}% of your mistakes`
			],
			detail: [
				`${worst.errors} of your ${totalErrors} errors landed on keys it covers`,
				...(worstKeys.length ? [' — most often ', ...codeList(worstKeys)] : []),
				'.'
			]
		};
	}

	const correctionShare = stats.durationMs ? stats.correctionMs / stats.durationMs : 0;
	if (correctionShare >= CORRECTION_SHARE) {
		return {
			kind: 'corrections',
			title: [`Fixing mistakes cost you ${(stats.correctionMs / 1000).toFixed(1)} seconds`],
			detail: [
				`That's ${Math.round(correctionShare * 100)}% of your test. Typing slightly slower but cleaner would make you faster overall.`
			]
		};
	}

	if (rhythm.label === 'choppy') {
		return {
			kind: 'rhythm',
			title: ['Your rhythm is choppy'],
			detail: [
				`Your keystroke timing swings widely around your typical ${ms(baselineMs)}. An even pace is what lets speed build.`
			]
		};
	}

	const [slowest] = slowestPairs(pairs);
	return {
		kind: 'balanced',
		title: ['No single weak spot stands out'],
		detail: slowest
			? [
					'Your typing is well balanced. Your slowest pair, ',
					{ code: slowest.pair },
					`, is ${formatRatio(slowest.meanMs / baselineMs)} your typical pace.`
				]
			: ['Your typing is well balanced.']
	};
}

function codeList(labels: readonly string[]): RichText {
	return labels.slice(0, 3).flatMap((code, i) => (i ? [', ', { code }] : [{ code }]));
}
