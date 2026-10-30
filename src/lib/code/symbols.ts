import { MIN_FLOW_SAMPLES, transitions, type KeystrokeEvent } from '#lib/engine/index.ts';

export interface SymbolStat {
	symbol: string;
	samples: number;
	meanMs: number;
	/** Mean time divided by the typist's typical time between keystrokes. */
	ratio: number;
}

const isSymbol = (char: string) => /^[^\p{L}\p{N}\s]$/u.test(char);

function median(values: readonly number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = sorted.length >> 1;
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * How long each symbol took to reach compared with the typist's usual keystroke, slowest
 * first. `null` when there's too little clean typing to judge.
 */
export function slowSymbols(log: readonly KeystrokeEvent[], minSamples = 2): SymbolStat[] | null {
	const timed = transitions(log).flatMap((t) => (t.ms === null ? [] : [{ to: t.to, ms: t.ms }]));
	if (timed.length < MIN_FLOW_SAMPLES) return null;
	const baseline = median(timed.map((t) => t.ms));

	const bySymbol = new Map<string, number[]>();
	for (const { to, ms } of timed) {
		if (isSymbol(to)) bySymbol.set(to, [...(bySymbol.get(to) ?? []), ms]);
	}
	return [...bySymbol]
		.filter(([, times]) => times.length >= minSamples)
		.map(([symbol, times]) => {
			const meanMs = times.reduce((a, b) => a + b, 0) / times.length;
			return { symbol, samples: times.length, meanMs, ratio: meanMs / baseline };
		})
		.sort((a, b) => b.ratio - a.ratio);
}
