/**
 * Writes the logo's standalone files from the geometry in src/lib/logo.ts:
 *
 *   src/lib/assets/favicon.svg   the mark, weighted for 16–32px
 *   static/logo.svg              mark and wordmark together
 *   static/logo-mark.svg         the mark alone
 *
 *   node scripts/build-logo.ts
 *
 * Each file follows the viewer's light or dark preference on its own.
 */
import { writeFileSync } from 'node:fs';
import {
	LOCKUP,
	MARK,
	MARK_COLORS,
	MARK_WEIGHTS,
	WORDMARK,
	WORDMARK_STROKE
} from '../src/lib/logo.ts';

/** Text colours of the site's light and dark themes (src/routes/layout.css). */
const TEXT = {
	light: { ink: '#26241f', accent: '#9c5615' },
	dark: { ink: '#e8e5dd', accent: '#e8a35c' }
};

const style = (rules: (theme: 'light' | 'dark') => string) => `<style>
		${rules('light')}
		@media (prefers-color-scheme: dark) {
			${rules('dark')}
		}
	</style>`;

const markStyle = (theme: 'light' | 'dark') => {
	const c = MARK_COLORS[theme];
	return `.cap { fill: ${c.cap} } .dish { fill: ${c.dish} } .scan { stroke: ${c.accent} } .see-through { fill: ${c.accent} }`;
};

function mark(size: 'full' | 'small'): string {
	const { cap, dish, stem, beamY } = MARK;
	const w = MARK_WEIGHTS[size];
	const dishRect = `x="${dish.x}" y="${dish.y}" width="${dish.width}" height="${dish.height}" rx="${dish.radius}"`;
	return [
		`<rect class="cap" x="${cap.x}" y="${cap.y}" width="${cap.size}" height="${cap.size}" rx="${cap.radius}"/>`,
		`<rect class="dish" ${dishRect}/>`,
		...(size === 'full'
			? [
					`<clipPath id="above"><rect width="64" height="${beamY}"/></clipPath>`,
					`<rect class="see-through" ${dishRect} opacity="0.22" clip-path="url(#above)"/>`
				]
			: []),
		`<g class="scan" fill="none" stroke-linecap="round">`,
		`<path d="${stem}" stroke-width="${w.stem}"/>`,
		`<path d="M${w.beamInset} ${beamY} H${64 - w.beamInset}" stroke-width="${w.beam}"/>`,
		`</g>`
	].join('\n\t');
}

function markFile(size: 'full' | 'small'): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
	<title>keyxray</title>
	${style(markStyle)}
	${mark(size)}
</svg>
`;
}

function lockupFile(): string {
	const letters = WORDMARK.map(
		(l) =>
			`<path class="${l.accent ? 'accent' : 'ink'}" transform="translate(${l.x} 0)" d="${l.d}"/>`
	).join('\n\t\t');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOCKUP.width} ${LOCKUP.height}">
	<title>keyxray</title>
	${style((theme) => `${markStyle(theme)} .ink { stroke: ${TEXT[theme].ink} } .accent { stroke: ${TEXT[theme].accent} }`)}
	<g transform="translate(0 ${LOCKUP.markY}) scale(${LOCKUP.markScale})">
	${mark('full')}
	</g>
	<g transform="translate(${LOCKUP.wordmarkX} 0)" fill="none" stroke-width="${WORDMARK_STROKE}" stroke-linecap="round" stroke-linejoin="round">
		${letters}
	</g>
</svg>
`;
}

const files = {
	'src/lib/assets/favicon.svg': markFile('small'),
	'static/logo-mark.svg': markFile('full'),
	'static/logo.svg': lockupFile()
};
for (const [path, svg] of Object.entries(files)) {
	writeFileSync(new URL(`../${path}`, import.meta.url), svg);
	console.log(`Wrote ${path}`);
}
