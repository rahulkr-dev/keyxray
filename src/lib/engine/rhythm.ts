import type { KeystrokeEvent } from './session';
import { transitions } from './transitions';

export type RhythmBlockKind = 'ease' | 'push';

export interface RhythmBlock {
	kind: RhythmBlockKind;
	/** Target time between keystrokes. */
	targetMs: number;
	startMs: number;
	durationMs: number;
}

/**
 * Target time between keystrokes as a multiple of the typist's usual time: ease blocks
 * sit just below their comfortable pace, push blocks just above.
 */
export const RHYTHM_PACE = { ease: 1.15, push: 0.9 } as const;
export const RHYTHM_BLOCK_MS = 20_000;
const BLOCK_ORDER: readonly RhythmBlockKind[] = ['ease', 'push', 'ease', 'push'];

/** Four alternating blocks paced from the typist's typical time between keystrokes. */
export function rhythmPlan(baselineMs: number): RhythmBlock[] {
	return BLOCK_ORDER.map((kind, i) => ({
		kind,
		targetMs: baselineMs * RHYTHM_PACE[kind],
		startMs: i * RHYTHM_BLOCK_MS,
		durationMs: RHYTHM_BLOCK_MS
	}));
}

export const rhythmDurationMs = (plan: readonly RhythmBlock[]) =>
	plan.reduce((sum, block) => sum + block.durationMs, 0);

/** The block running `elapsedMs` into the session; the last one once time is up. */
export function blockAt(plan: readonly RhythmBlock[], elapsedMs: number): number {
	const index = plan.findIndex((b) => elapsedMs < b.startMs + b.durationMs);
	return index < 0 ? plan.length - 1 : index;
}

/** Words per minute at a steady `ms` between keystrokes, five characters to a word. */
export const paceWpm = (ms: number) => 60_000 / ms / 5;

export interface RhythmBlockResult extends RhythmBlock {
	/** Timed keystrokes in the block. */
	samples: number;
	/** Median time between the typist's clean keystrokes. */
	actualMs: number;
	/** 0–100: how evenly spaced the keystrokes were, as in the X-Ray's rhythm score. */
	steadiness: number;
}

function median(values: readonly number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function steadiness(values: readonly number[]): number {
	const mean = values.reduce((a, b) => a + b, 0) / values.length;
	const spread = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
	return Math.round(Math.min(1, Math.max(0, 1 - spread / mean)) * 100);
}

/**
 * How each block went: the typist's pace against its target, and how steady it was.
 * Blocks with too few clean keystrokes to judge are left out.
 */
export function rhythmReport(
	log: readonly KeystrokeEvent[],
	plan: readonly RhythmBlock[],
	minSamples = 10
): RhythmBlockResult[] {
	// Each clean transition belongs to the block in which its second keystroke landed.
	const timed = transitions(log).flatMap(({ at, ms }) => (ms === null ? [] : [{ at, ms }]));

	return plan.flatMap((block) => {
		const gaps = timed
			.filter((g) => g.at >= block.startMs && g.at < block.startMs + block.durationMs)
			.map((g) => g.ms);
		if (gaps.length < minSamples) return [];
		return [
			{ ...block, samples: gaps.length, actualMs: median(gaps), steadiness: steadiness(gaps) }
		];
	});
}
