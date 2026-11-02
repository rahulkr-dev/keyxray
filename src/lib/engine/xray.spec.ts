import { describe, expect, it } from 'vitest';
import { LAYOUTS } from './layouts';
import { TypingSession } from './session';
import { computeStats } from './stats';
import { typeTimed } from './testing';
import { analyze, slowestPairs } from './xray';

const PANGRAM = 'the quick brown fox jumps over the lazy dog';
const steady = () => 100;

function xrayFor(
	text: string,
	input: string,
	gapMs: (prev: string, next: string) => number = steady,
	{ layout = LAYOUTS.qwerty, durationMs = 60_000 } = {}
) {
	const session = new TypingSession(text);
	typeTimed(session, input, gapMs);
	return analyze(session.log, layout, computeStats(session.log, session.states, durationMs));
}

describe('analyze', () => {
	it('returns null when there are too few clean keystrokes', () => {
		expect(xrayFor('hello', 'hello')).toBeNull();
	});

	it('uses the median clean gap as the baseline', () => {
		const xray = xrayFor(PANGRAM, PANGRAM)!;

		expect(xray.baselineMs).toBe(100);
		expect(xray.flowSamples).toBe(PANGRAM.length - 1);
		expect(xray.rhythm).toEqual({ score: 100, label: 'steady' });
		expect(xray.insight.kind).toBe('balanced');
	});

	it('leaves wrong keystrokes and retyped characters out of the timing', () => {
		// Mistype the 11th character ("b"), then fix it.
		const input = PANGRAM.slice(0, 10) + 'x\b' + PANGRAM.slice(10);
		const xray = xrayFor(PANGRAM, input)!;

		expect(xray.flowSamples).toBe(PANGRAM.length - 2);
	});

	it('leaves pauses longer than two seconds out of the timing', () => {
		const xray = xrayFor(PANGRAM, PANGRAM, (_, next) => (next === 'j' ? 5000 : 100))!;

		expect(xray.flowSamples).toBe(PANGRAM.length - 2);
		expect(xray.hesitations).toEqual([]);
	});

	it('leaves characters committed together by an IME out of the timing', () => {
		const xray = xrayFor(PANGRAM, PANGRAM, (_, next) => (next === 'u' ? 0 : 100))!;

		expect(xray.flowSamples).toBe(
			PANGRAM.length - 1 - [...PANGRAM].filter((c) => c === 'u').length
		);
		expect(xray.baselineMs).toBe(100);
	});

	it('headlines a letter pair that is much slower than average', () => {
		const text = 'you out your our loud round about ' + PANGRAM;
		const xray = xrayFor(text, text, (prev, next) => (prev + next === 'ou' ? 300 : 100))!;

		expect(xray.pairs[0]).toMatchObject({ pair: 'ou', meanMs: 300 });
		expect(xray.insight.kind).toBe('slow-pairs');
		expect(xray.insight.title).toEqual([
			'Your ',
			{ code: 'ou' },
			' is 3.0× slower than your typical pace'
		]);
	});

	it('names the lower multiple when headlining two slow pairs', () => {
		const text = 'you out your our loud round about the then there these ' + PANGRAM;
		const gap = (prev: string, next: string) =>
			prev + next === 'ou' ? 400 : prev + next === 'th' ? 300 : 100;
		const xray = xrayFor(text, text, gap)!;

		expect(xray.insight.title).toEqual([
			'Your ',
			{ code: 'ou' },
			' and ',
			{ code: 'th' },
			' are at least 3.0× slower than your typical pace'
		]);
	});

	it('ranks reported pairs by measured time, leaving out pairs seen once', () => {
		const pair = (name: string, meanMs: number, samples: number, ratio: number) => ({
			pair: name,
			meanMs,
			samples,
			ratio
		});
		// The first is ahead on smoothed ratio, as a pair with more samples can be.
		const ranked = slowestPairs([
			pair('re', 305, 20, 1.65),
			pair('gh', 341, 3, 1.5),
			pair('ze', 900, 1, 2)
		]);

		expect(ranked.map((p) => p.pair)).toEqual(['gh', 're']);
	});

	it('smooths sparse pairs toward the average so one slow sample does not dominate', () => {
		const text = 'zebra ' + PANGRAM;
		const xray = xrayFor(text, text, (prev, next) => (prev + next === 'ze' ? 300 : 100))!;
		const ze = xray.pairs.find((p) => p.pair === 'ze')!;

		expect(ze.samples).toBe(1);
		expect(ze.ratio).toBeCloseTo((300 + 2 * 100) / 3 / 100);
		expect(xray.insight.kind).not.toBe('slow-pairs');
	});

	it('counts presses and timing by physical key for the chosen layout', () => {
		const xray = xrayFor(PANGRAM, PANGRAM, steady, { layout: LAYOUTS.colemak })!;
		// On Colemak, "t" sits on the physical F key.
		const keyF = xray.keys.find((k) => k.code === 'KeyF')!;

		expect(keyF.presses).toBe([...PANGRAM].filter((c) => c === 't').length);
	});

	it('headlines a finger that makes most of the mistakes', () => {
		const text = 'sits sets ' + PANGRAM;
		const input = [...text].map((c) => (c === 's' ? 'x' : c)).join('');
		const xray = xrayFor(text, input)!;

		expect(xray.fingers.find((f) => f.finger === 'L-ring')).toMatchObject({
			errors: 5,
			errorShare: 1
		});
		expect(xray.insight.kind).toBe('finger-errors');
		expect(xray.insight.title).toEqual(['Your left ring finger makes 100% of your mistakes']);
		expect(xray.insight.detail).toContainEqual({ code: 's' });
	});

	it('headlines the time lost to corrections when no finger stands out', () => {
		// Fix one mistake on each of three different fingers.
		const input = 'the qx\buick bx\brown fox jumx\bps over the lazy dog';
		const xray = xrayFor(PANGRAM, input, steady, { durationMs: 5000 })!;

		expect(xray.insight.kind).toBe('corrections');
		expect(xray.insight.title).toEqual(['Fixing mistakes cost you 0.9 seconds']);
	});

	it('records hesitations before specific characters', () => {
		const xray = xrayFor(PANGRAM, PANGRAM, (_, next) => (next === 'z' ? 400 : 100))!;

		expect(xray.hesitations).toEqual([{ char: 'z', count: 1 }]);
	});

	it('rates uneven timing as a choppy rhythm', () => {
		let keystroke = 0;
		const xray = xrayFor(PANGRAM, PANGRAM, () => (keystroke++ % 2 ? 250 : 50))!;

		expect(xray.rhythm.label).toBe('choppy');
	});
});
