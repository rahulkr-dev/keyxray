/**
 * Converts the Project Gutenberg plain text of "The Adventures of Sherlock Holmes"
 * (eBook #1661) into typing-sized parts.
 *
 *   node scripts/build-book.ts <pg1661.txt> static/books/adventures-of-sherlock-holmes
 *
 * The text is public domain. It is adapted for typing on a standard keyboard
 * (see `normalize`), and the Project Gutenberg header, footer and licence are left out.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Parts aim for about five minutes of typing at 50 WPM. */
const TARGET_WORDS = 250;
const MAX_WORDS = 360;
/** A trailing scrap shorter than this joins the part before it. */
const MIN_WORDS = 100;
/** Paragraphs longer than this are split between sentences. */
const MAX_PARAGRAPH_WORDS = 300;

interface Part {
	paragraphs: string[];
	words: number;
}

interface Story {
	number: number;
	slug: string;
	title: string;
	parts: Part[];
}

const [input, outDir] = process.argv.slice(2);
if (!input || !outDir) {
	console.error('Usage: node scripts/build-book.ts <pg1661.txt> <output directory>');
	process.exit(1);
}

const raw = readFileSync(input, 'utf8').replace(/\r\n/g, '\n');
const start = raw.indexOf('\nI. A SCANDAL IN BOHEMIA\n');
const end = raw.indexOf('*** END OF THE PROJECT GUTENBERG EBOOK');
if (start < 0 || end < 0) throw new Error('Unexpected file: story text markers not found');

/** Display titles come from the table of contents, which is in title case. */
const titles = [...raw.slice(0, start).matchAll(/^ +([IVX]+)\. +(.+)$/gm)].map((m) =>
	normalize(m[2])
);
if (titles.length !== 12)
	throw new Error(`Expected 12 titles in the contents, found ${titles.length}`);

/** Makes text typeable on a standard keyboard without changing its wording. */
function normalize(text: string): string {
	const result = text
		.replace(/[“”]/g, '"')
		.replace(/[‘’]/g, "'")
		.replace(/—/g, '--')
		.replace(/£\s*([\d,]+)/g, '$1 pounds')
		.replace(/(\d)½/g, '$1 1/2')
		.replace(/½/g, '1/2')
		.replace(/æ/g, 'ae')
		.replace(/Æ/g, 'Ae')
		.replace(/œ/g, 'oe')
		.replace(/Œ/g, 'Oe')
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/_/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	const untypeable = result.match(/[^\x20-\x7e]/);
	if (untypeable)
		throw new Error(`Untypeable character ${JSON.stringify(untypeable[0])} in: ${result}`);
	return result;
}

const countWords = (text: string) => text.split(' ').length;

const slugify = (title: string) =>
	title
		.toLowerCase()
		.replace(/'/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/** Splits an over-long paragraph between sentences into pieces of similar size. */
function splitParagraph(paragraph: string): string[] {
	const total = countWords(paragraph);
	if (total <= MAX_PARAGRAPH_WORDS) return [paragraph];
	const sentences = paragraph.split(/(?<=[.!?]["']?) (?=["']?[A-Z])/);
	const pieces = Math.ceil(total / MAX_PARAGRAPH_WORDS);
	const target = total / pieces;
	const result: string[] = [];
	let current: string[] = [];
	for (const sentence of sentences) {
		current.push(sentence);
		if (countWords(current.join(' ')) >= target && result.length < pieces - 1) {
			result.push(current.join(' '));
			current = [];
		}
	}
	if (current.length) result.push(current.join(' '));
	return result;
}

/**
 * Groups a story's paragraphs into parts, breaking only between paragraphs and
 * always at the story's own section breaks.
 */
function packParts(sections: string[][]): Part[] {
	const parts: Part[] = [];
	for (const section of sections) {
		let current: Part = { paragraphs: [], words: 0 };
		for (const paragraph of section.flatMap(splitParagraph)) {
			const words = countWords(paragraph);
			const full = current.words >= TARGET_WORDS;
			const wouldOverflow = current.words + words > MAX_WORDS && current.words >= MIN_WORDS;
			if (current.paragraphs.length && (full || wouldOverflow)) {
				parts.push(current);
				current = { paragraphs: [], words: 0 };
			}
			current.paragraphs.push(paragraph);
			current.words += words;
		}
		const previous = parts.at(-1);
		if (
			current.words < MIN_WORDS &&
			previous &&
			previous.words + current.words <= MAX_WORDS * 1.3
		) {
			previous.paragraphs.push(...current.paragraphs);
			previous.words += current.words;
		} else if (current.paragraphs.length) {
			parts.push(current);
		}
	}
	return parts;
}

const body = raw.slice(start, end);
const headings = [...body.matchAll(/^([IVX]+)\. [^a-z\n]+$/gm)];
if (headings.length !== 12) throw new Error(`Expected 12 story headings, found ${headings.length}`);

const stories: Story[] = headings.map((heading, i) => {
	const text = body.slice(heading.index + heading[0].length, headings[i + 1]?.index ?? body.length);
	// Lone numerals such as "II." mark the story's own sections.
	const sections = text
		.split(/^[IVX]+\.$/m)
		.map((section) =>
			section
				.split(/\n\s*\n/)
				.map(normalize)
				.filter(Boolean)
		)
		.filter((section) => section.length);
	return { number: i + 1, slug: slugify(titles[i]), title: titles[i], parts: packParts(sections) };
});

mkdirSync(join(outDir, 'stories'), { recursive: true });
for (const story of stories) {
	writeFileSync(join(outDir, 'stories', `${story.slug}.json`), JSON.stringify(story));
}

const book = {
	slug: 'adventures-of-sherlock-holmes',
	title: 'The Adventures of Sherlock Holmes',
	author: 'Arthur Conan Doyle',
	year: 1892,
	note: 'Public domain text, adapted for typing on a standard keyboard: straight quotes, dashes typed as --, amounts in pounds spelled out, and accents removed.',
	stories: stories.map(({ number, slug, title, parts }) => ({
		number,
		slug,
		title,
		parts: parts.length,
		words: parts.reduce((sum, p) => sum + p.words, 0)
	}))
};
writeFileSync(join(outDir, 'book.json'), JSON.stringify(book, null, '\t') + '\n');

const allParts = stories.flatMap((s) => s.parts);
const sizes = allParts.map((p) => p.words).sort((a, b) => a - b);
console.log(
	`${stories.length} stories, ${allParts.length} parts, ${sizes.reduce((a, b) => a + b, 0)} words; ` +
		`part size min ${sizes[0]}, median ${sizes[sizes.length >> 1]}, max ${sizes.at(-1)}`
);
