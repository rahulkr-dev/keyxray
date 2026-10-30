import { describe, expect, it } from 'vitest';
import {
	blockAt,
	paceWpm,
	RHYTHM_BLOCK_MS,
	rhythmDurationMs,
	rhythmPlan,
	rhythmReport
} from './rhythm';
import { TypingSession } from './session';
import { typeTimed } from './testing';
import { COMMON_WORDS } from './words';

describe('rhythmPlan', () => {
	it('alternates easy and pushed blocks around the typist’s own pace', () => {
		const plan = rhythmPlan(200);

		expect(plan.map((b) => [b.kind, Math.round(b.targetMs)])).toEqual([
			['ease', 230],
			['push', 180],
			['ease', 230],
			['push', 180]
		]);
		expect(rhythmDurationMs(plan)).toBe(4 * RHYTHM_BLOCK_MS);
	});

	it('finds the block for a moment in the session', () => {
		const plan = rhythmPlan(200);

		expect(blockAt(plan, 0)).toBe(0);
		expect(blockAt(plan, RHYTHM_BLOCK_MS)).toBe(1);
		expect(blockAt(plan, 10 * RHYTHM_BLOCK_MS)).toBe(3);
	});

	it('converts a pace to words per minute', () => {
		expect(paceWpm(200)).toBe(60);
	});
});

describe('rhythmReport', () => {
	// Steady at 230 ms for the first block, then alternating 150 and 210 ms, then a stop
	// partway into the third block.
	const text = COMMON_WORDS.join(' ').slice(0, 200);
	const session = new TypingSession(text);
	let elapsed = 0;
	let flip = false;
	typeTimed(session, text, () => {
		if (elapsed >= RHYTHM_BLOCK_MS) flip = !flip;
		const gap = elapsed < RHYTHM_BLOCK_MS ? 230 : flip ? 150 : 210;
		elapsed += gap;
		return gap;
	});
	const report = rhythmReport(session.log, rhythmPlan(200));

	it('measures each block’s pace and steadiness', () => {
		expect(report[0]).toMatchObject({ kind: 'ease', actualMs: 230, steadiness: 100 });
		expect(report[1]).toMatchObject({ kind: 'push', actualMs: 180 });
		expect(report[1].steadiness).toBeLessThan(90);
	});

	it('leaves out blocks with too little typing to judge', () => {
		expect(report.map((b) => b.startMs)).toEqual([0, RHYTHM_BLOCK_MS]);
	});
});
