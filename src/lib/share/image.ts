import { slowestPairs, type Layout, type SessionStats, type XRay } from '#lib/engine/index.ts';
import { KEYBOARD_ROWS, KEYBOARD_UNITS } from '#lib/xray/keyboard.ts';
import { speedBin } from '#lib/xray/scales.ts';
import { layoutRichText, type Line } from './text-layout.ts';

/** Standard social image size; drawn at 2× so it stays sharp on high-density screens. */
export const IMAGE_WIDTH = 1200;
export const IMAGE_HEIGHT = 630;
const SCALE = 2;
const PAD = 64;
const COLUMN_GAP = 56;
const LEFT_WIDTH = 500;

export interface ShareImageInput {
	xray: XRay;
	stats: SessionStats;
	layout: Layout;
	brand: string;
	/** Shown in the footer, e.g. "example.com". */
	site: string;
}

interface Theme {
	paper: string;
	surface: string;
	ink: string;
	subtle: string;
	muted: string;
	accent: string;
	hairline: string;
	sans: string;
	mono: string;
	speed: string[];
	speedInk: string[];
}

/** Reads the page's colour tokens, so the image matches the theme the viewer sees. */
function readTheme(): Theme {
	const style = getComputedStyle(document.documentElement);
	const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
	const steps = Array.from({ length: 7 }, (_, i) => i);
	return {
		paper: token('--color-paper', '#f6f4ef'),
		surface: token('--color-surface', '#ece9e1'),
		ink: token('--color-ink', '#26241f'),
		subtle: token('--color-subtle', '#545149'),
		muted: token('--color-muted', '#6a675e'),
		accent: token('--color-accent', '#9c5615'),
		hairline: token('--hairline', 'rgba(38, 36, 31, 0.14)'),
		sans: token('--font-sans', 'system-ui, sans-serif'),
		mono: token('--font-mono', 'ui-monospace, monospace'),
		speed: steps.map((i) => token(`--heat-speed-${i}`, '#e3e1da')),
		speedInk: steps.map((i) => token(`--heat-speed-${i}-ink`, '#1a1917'))
	};
}

/** Draws the X-Ray summary card and returns it as a PNG. */
export async function renderShareImage(input: ShareImageInput): Promise<Blob> {
	const canvas = document.createElement('canvas');
	canvas.width = IMAGE_WIDTH * SCALE;
	canvas.height = IMAGE_HEIGHT * SCALE;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas is not available');
	ctx.scale(SCALE, SCALE);

	const theme = readTheme();
	await document.fonts?.ready;

	ctx.fillStyle = theme.paper;
	ctx.fillRect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT);
	ctx.fillStyle = theme.accent;
	ctx.fillRect(0, 0, IMAGE_WIDTH, 6);

	drawHeader(ctx, theme, input.brand);
	const headlineBottom = drawHeadline(ctx, theme, input.xray);
	drawStats(ctx, theme, input, Math.max(headlineBottom + 56, 430));
	const rightX = PAD + LEFT_WIDTH + COLUMN_GAP;
	const keyboardBottom = drawKeyboard(ctx, theme, input, rightX, 140);
	drawPairs(ctx, theme, input.xray, rightX, keyboardBottom + 40);
	drawFooter(ctx, theme, input.site);

	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode image'))))
	);
}

function drawHeader(ctx: CanvasRenderingContext2D, theme: Theme, brand: string) {
	ctx.textBaseline = 'alphabetic';
	ctx.textAlign = 'left';
	ctx.fillStyle = theme.ink;
	ctx.font = `600 28px ${theme.mono}`;
	ctx.fillText(brand.toLowerCase(), PAD, 82);

	ctx.textAlign = 'right';
	ctx.fillStyle = theme.accent;
	ctx.font = `600 16px ${theme.sans}`;
	ctx.letterSpacing = '3px';
	ctx.fillText('MY KEYBOARD X-RAY', IMAGE_WIDTH - PAD, 80);
	ctx.letterSpacing = '0px';
	ctx.textAlign = 'left';
}

/** Draws the headline insight, shrinking the font until it fits in four lines. Returns its bottom edge. */
function drawHeadline(ctx: CanvasRenderingContext2D, theme: Theme, xray: XRay): number {
	const CODE_PAD = 8;
	let size = 46;
	let lines: Line[] = [];
	for (; size >= 30; size -= 4) {
		const fontSize = size;
		lines = layoutRichText(
			xray.insight.title,
			(text, code) => {
				ctx.font = code
					? `600 ${fontSize * 0.9}px ${theme.mono}`
					: `600 ${fontSize}px ${theme.sans}`;
				return ctx.measureText(text).width + (code ? CODE_PAD * 2 : 0);
			},
			LEFT_WIDTH
		);
		if (lines.length <= 4) break;
	}

	const lineHeight = size * 1.22;
	let baseline = 140 + size;
	for (const line of lines) {
		for (const run of line.runs) {
			const x = PAD + run.x;
			if (run.code) {
				ctx.fillStyle = theme.surface;
				ctx.beginPath();
				ctx.roundRect(x, baseline - size * 0.86, run.width, size * 1.1, 8);
				ctx.fill();
				ctx.font = `600 ${size * 0.9}px ${theme.mono}`;
				ctx.fillStyle = theme.ink;
				ctx.fillText(run.text, x + CODE_PAD, baseline);
			} else {
				ctx.font = `600 ${size}px ${theme.sans}`;
				ctx.fillStyle = theme.ink;
				ctx.fillText(run.text, x, baseline);
			}
		}
		baseline += lineHeight;
	}
	return baseline - lineHeight + size * 0.3;
}

function drawStats(
	ctx: CanvasRenderingContext2D,
	theme: Theme,
	{ xray, stats }: ShareImageInput,
	top: number
) {
	const items = [
		{ value: `${Math.round(stats.wpm)}`, label: 'words per minute' },
		{ value: `${Math.round(stats.accuracy * 100)}%`, label: 'accuracy' },
		{ value: `${xray.rhythm.score}`, label: 'rhythm score' }
	];
	items.forEach((item, i) => {
		const x = PAD + i * 170;
		ctx.fillStyle = theme.ink;
		ctx.font = `600 52px ${theme.sans}`;
		ctx.fillText(item.value, x, top + 48);
		ctx.fillStyle = theme.subtle;
		ctx.font = `400 17px ${theme.sans}`;
		ctx.fillText(item.label, x, top + 76);
	});
}

/** Draws the speed heatmap. Returns its bottom edge. */
function drawKeyboard(
	ctx: CanvasRenderingContext2D,
	theme: Theme,
	{ xray, layout }: ShareImageInput,
	left: number,
	top: number
): number {
	const width = IMAGE_WIDTH - PAD - left;
	const unit = width / KEYBOARD_UNITS;
	const gap = 3;
	const stats = new Map(xray.keys.map((k) => [k.code, k]));

	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.lineWidth = 1;
	const rows = KEYBOARD_ROWS[layout.form];
	rows.forEach((row, r) => {
		let x = left;
		for (const slot of row) {
			const w = slot.w * unit;
			if (!slot.gap) {
				const stat = slot.code ? stats.get(slot.code) : undefined;
				const bin = stat?.samples ? speedBin(stat.ratio) : null;
				const label =
					slot.code === 'Space' ? 'space' : slot.code ? (layout.labels.get(slot.code) ?? '') : '';
				const kx = x + gap / 2;
				const ky = top + r * unit + gap / 2;

				ctx.beginPath();
				ctx.roundRect(kx, ky, w - gap, unit - gap, 5);
				if (bin) {
					ctx.fillStyle = theme.speed[bin.index];
					ctx.fill();
				}
				ctx.strokeStyle = theme.hairline;
				ctx.stroke();

				if (label) {
					ctx.fillStyle = bin ? theme.speedInk[bin.index] : theme.muted;
					ctx.font = `500 ${Math.round(unit * 0.38)}px ${theme.mono}`;
					ctx.fillText(label, kx + (w - gap) / 2, ky + (unit - gap) / 2 + 1);
				}
			}
			x += w;
		}
	});

	// Legend: a single diverging strip between "faster" and "slower".
	const legendY = top + rows.length * unit + 26;
	ctx.textBaseline = 'middle';
	ctx.font = `400 15px ${theme.sans}`;
	ctx.fillStyle = theme.subtle;
	ctx.textAlign = 'left';
	ctx.fillText('faster', left, legendY);
	const stripX = left + ctx.measureText('faster').width + 12;
	theme.speed.forEach((color, i) => {
		ctx.beginPath();
		ctx.roundRect(stripX + i * 26, legendY - 7, 22, 14, 3);
		ctx.fillStyle = color;
		ctx.fill();
		ctx.strokeStyle = theme.hairline;
		ctx.stroke();
	});
	ctx.fillStyle = theme.subtle;
	ctx.fillText('slower than my typical pace', stripX + theme.speed.length * 26 + 8, legendY);
	ctx.textBaseline = 'alphabetic';
	return legendY + 8;
}

function drawPairs(
	ctx: CanvasRenderingContext2D,
	theme: Theme,
	xray: XRay,
	left: number,
	top: number
) {
	const pairs = slowestPairs(xray.pairs).slice(0, 3);
	if (!pairs.length) return;

	ctx.textAlign = 'left';
	ctx.fillStyle = theme.subtle;
	ctx.font = `600 15px ${theme.sans}`;
	ctx.fillText('Slowest letter pairs', left, top);

	const barLeft = left + 56;
	const barMax = IMAGE_WIDTH - PAD - barLeft - 70;
	const longest = Math.max(...pairs.map((p) => p.meanMs));
	pairs.forEach((pair, i) => {
		const y = top + 32 + i * 34;
		const ratio = pair.meanMs / xray.baselineMs;
		ctx.fillStyle = theme.ink;
		ctx.font = `500 22px ${theme.mono}`;
		ctx.fillText(pair.pair, left, y + 8);

		const w = Math.max(4, (pair.meanMs / longest) * barMax);
		ctx.beginPath();
		ctx.roundRect(barLeft, y - 6, w, 14, [0, 4, 4, 0]);
		ctx.fillStyle = theme.speed[speedBin(ratio).index];
		ctx.fill();

		ctx.fillStyle = theme.subtle;
		ctx.font = `500 17px ${theme.sans}`;
		ctx.fillText(`${ratio.toFixed(1)}×`, barLeft + w + 10, y + 7);
	});
}

function drawFooter(ctx: CanvasRenderingContext2D, theme: Theme, site: string) {
	ctx.strokeStyle = theme.hairline;
	ctx.beginPath();
	ctx.moveTo(PAD, IMAGE_HEIGHT - 76);
	ctx.lineTo(IMAGE_WIDTH - PAD, IMAGE_HEIGHT - 76);
	ctx.stroke();

	ctx.textAlign = 'left';
	ctx.fillStyle = theme.subtle;
	ctx.font = `400 18px ${theme.sans}`;
	const invite = 'Find out what’s slowing your typing. Take the 60-second test at ';
	ctx.fillText(invite, PAD, IMAGE_HEIGHT - 40);
	const prefix = ctx.measureText(invite).width;
	ctx.fillStyle = theme.ink;
	ctx.font = `600 18px ${theme.sans}`;
	ctx.fillText(site, PAD + prefix, IMAGE_HEIGHT - 40);
}
