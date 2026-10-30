import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The heatmap's label inks are set per step in layout.css. A key only lands on a given
// step when the data puts it there, so check every pair here rather than hoping an
// end-to-end run happens to hit it.
const css = readFileSync(new URL('../../routes/layout.css', import.meta.url), 'utf8');

function tokens(block: string): Record<string, string> {
	return Object.fromEntries(
		[...block.matchAll(/--(heat-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]])
	);
}

const light = tokens(css.slice(0, css.lastIndexOf('@media (prefers-color-scheme: dark)')));
const dark = {
	...light,
	...tokens(css.slice(css.lastIndexOf('@media (prefers-color-scheme: dark)')))
};

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

describe.each([
	['light', light],
	['dark', dark]
])('heatmap labels in the %s theme', (_, theme) => {
	const steps = Object.keys(theme).filter((name) => !name.endsWith('-ink'));

	it.each(steps)('%s meets WCAG AA contrast', (step) => {
		expect(contrast(theme[step], theme[`${step}-ink`])).toBeGreaterThanOrEqual(4.5);
	});
});
