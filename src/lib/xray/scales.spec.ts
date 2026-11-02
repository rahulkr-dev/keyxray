import { describe, expect, it } from 'vitest';
import { errorBin, formatPercent, speedBin } from './scales';

describe('speedBin', () => {
	it('centres on the typist’s average', () => {
		expect(speedBin(1).index).toBe(3);
		expect(speedBin(1.04).index).toBe(3);
		expect(speedBin(0.96).index).toBe(3);
	});

	it('treats equal ratios of faster and slower symmetrically', () => {
		expect(speedBin(1.3).index - 3).toBe(3 - speedBin(1 / 1.3).index);
		expect(speedBin(2).index).toBe(6);
		expect(speedBin(0.5).index).toBe(0);
	});
});

describe('errorBin', () => {
	it('separates no errors from a few', () => {
		expect(errorBin(0, 0)).toEqual({ index: 0, label: 'No errors' });
		expect(errorBin(0.02, 2).index).toBe(1);
		expect(errorBin(0.1, 2).index).toBe(2);
		expect(errorBin(0.5, 2).index).toBe(3);
	});

	it('bins on the rounded percentage that is displayed', () => {
		// 4 of 27 is 14.8%, shown as 15%.
		expect(errorBin(4 / 27, 4).label).toBe('15% or more');
	});

	it('never files a key with a mistake under "No errors"', () => {
		expect(errorBin(1 / 250, 1).label).toBe('Under 5% or one slip');
		expect(formatPercent(1 / 250)).toBe('<1%');
		expect(formatPercent(0)).toBe('0%');
	});

	it('does not let a single mistake on a rarely used key look like a weakness', () => {
		expect(errorBin(1 / 6, 1).index).toBe(1);
		expect(errorBin(2 / 6, 2).index).toBe(3);
	});
});
