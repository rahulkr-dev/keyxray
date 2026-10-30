/**
 * The logo's geometry, shared by the header (`Logo.svelte`) and the files that
 * `scripts/build-logo.ts` writes (favicon, standalone SVGs).
 *
 * The mark is a keycap seen from above, mid-X-ray. A scan beam has swept down from
 * the top: above it the key is see-through and shows its switch stem, an X; below it
 * the key is still solid. It is drawn on a 64-unit square.
 */
export const MARK = {
	cap: { x: 5, y: 5, size: 54, radius: 14 },
	/** The key's top surface, offset upward so the cap reads as having depth. */
	dish: { x: 11.5, y: 8, width: 41, height: 40, radius: 9 },
	stem: 'M24.5 16.5 L39.5 31.5 M39.5 16.5 L24.5 31.5',
	beamY: 39
} as const;

/**
 * Stroke weights for the full mark and for favicon sizes, where the X and beam are
 * thickened and the see-through tint is dropped so the mark stays crisp at 16px.
 */
export const MARK_WEIGHTS = {
	full: { stem: 6, beam: 3, beamInset: 2.5 },
	small: { stem: 7, beam: 4.5, beamInset: 3.5 }
} as const;

export const MARK_COLORS = {
	light: { cap: '#26241f', dish: '#3d3a33', accent: '#e8a35c' },
	dark: { cap: '#3a3832', dish: '#4d4a42', accent: '#e8a35c' }
} as const;

/**
 * "keyxray" in monoline strokes (width 5, round caps) that match the mark's X.
 * The x-height runs from 20 to 40, ascenders reach 6 and descenders 52.
 */
const LETTERS = {
	k: { width: 15, d: 'M0 6 V40 M14 20 L2.5 31.5 M6 28 L15 40' },
	e: { width: 20, d: 'M0 30 H20 A10 10 0 1 0 17.07 37.07' },
	y: { width: 18, d: 'M0 20 L11.25 38 M18 20 L6 52' },
	x: { width: 18, d: 'M0 20 L18 40 M18 20 L0 40' },
	r: { width: 12, d: 'M0 20 V40 M0 30 A10 10 0 0 1 10 20 H12' },
	a: { width: 20, d: 'M0 30 A10 10 0 1 0 20 30 A10 10 0 1 0 0 30 M20 20 V40' }
} as const;

const LETTER_GAP = 7;
export const WORDMARK_STROKE = 5;

function placeLetters() {
	const letters: { d: string; x: number; accent: boolean }[] = [];
	let x = 0;
	for (const char of 'keyxray' as Iterable<keyof typeof LETTERS>) {
		letters.push({ d: LETTERS[char].d, x, accent: char === 'x' });
		x += LETTERS[char].width + LETTER_GAP;
	}
	return { letters, width: x - LETTER_GAP };
}

const placed = placeLetters();
/** Each letter placed along the line; only the x takes the accent colour. */
export const WORDMARK = placed.letters;
export const WORDMARK_WIDTH = placed.width;

/**
 * The lockup sets the mark at three quarters of the wordmark's full height, with the
 * wordmark starting at x = 64. Its view box is `0 0 LOCKUP.width LOCKUP.height`.
 */
export const LOCKUP = {
	markScale: 0.75,
	markY: 5,
	wordmarkX: 64,
	width: 64 + WORDMARK_WIDTH + 4,
	height: 58
} as const;
