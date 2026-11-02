/**
 * Bins for the keyboard heatmap. Speed bins are symmetric on a ratio scale
 * (1.5× slower mirrors 1.5× faster), centred on the typist's own typical pace.
 */

export interface Bin {
	/** Index into the colour ramp; matches `--heat-speed-N` / `--heat-errors-N`. */
	index: number;
	label: string;
}

const SPEED_BINS: readonly { below: number; label: string }[] = [
	{ below: 1 / 1.5, label: '1.5× faster or more' },
	{ below: 1 / 1.2, label: '1.2–1.5× faster' },
	{ below: 1 / 1.05, label: 'Slightly faster' },
	{ below: 1.05, label: 'About typical' },
	{ below: 1.2, label: 'Slightly slower' },
	{ below: 1.5, label: '1.2–1.5× slower' },
	{ below: Infinity, label: '1.5× slower or more' }
];

const ERROR_BINS: readonly { below: number; label: string }[] = [
	{ below: Number.EPSILON, label: 'No errors' },
	{ below: 0.05, label: 'Under 5% or one slip' },
	{ below: 0.15, label: '5–15%' },
	{ below: Infinity, label: '15% or more' }
];

function binFor(value: number, bins: readonly { below: number; label: string }[]): Bin {
	const index = bins.findIndex((bin) => value < bin.below);
	return { index, label: bins[index].label };
}

/** `ratio` is time taken divided by the typist's typical time: above 1 is slower. */
export const speedBin = (ratio: number): Bin => binFor(ratio, SPEED_BINS);

/**
 * Binned on the whole percentage the UI displays, so "15% wrong" never sits in "5–15%".
 * Any mistake at all stays out of "No errors", even one that rounds to 0%. A single
 * mistake says little on a rarely used key, so it never ranks above the "one slip" bin.
 */
export function errorBin(rate: number, errors: number): Bin {
	const bin = binFor(rate === 0 ? 0 : Math.max(0.01, Math.round(rate * 100) / 100), ERROR_BINS);
	return errors === 1 ? { index: 1, label: ERROR_BINS[1].label } : bin;
}

/** Formats a rate as a whole percentage, showing "<1%" rather than a misleading "0%". */
export const formatPercent = (rate: number): string =>
	rate > 0 && rate < 0.005 ? '<1%' : `${Math.round(rate * 100)}%`;

export const SPEED_LEGEND: readonly Bin[] = SPEED_BINS.map(({ label }, index) => ({
	index,
	label
}));
export const ERROR_LEGEND: readonly Bin[] = ERROR_BINS.map(({ label }, index) => ({
	index,
	label
}));
