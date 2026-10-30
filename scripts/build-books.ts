/**
 * Converts Project Gutenberg plain texts into the typing library: each book split
 * into chapters (or stories), and each chapter into parts of about five minutes.
 *
 *   node scripts/build-books.ts <directory of pg<id>.txt files> [static/books]
 *
 * Every text is public domain. It is adapted for typing on a standard keyboard
 * (see `normalize`), and the Project Gutenberg header, footer and licence are left
 * out. The output is deterministic, so unchanged sources produce no diff.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Parts aim for about five minutes of typing at 50 WPM. */
const TARGET_WORDS = 250;
const MAX_WORDS = 360;
/** A trailing scrap shorter than this joins the part before it. */
const MIN_WORDS = 100;
/** Paragraphs longer than this are split between sentences. */
const MAX_PARAGRAPH_WORDS = 300;

interface Source {
	gutenberg: number;
	slug: string;
	title: string;
	author: string;
	year: number;
	/** One or two sentences for the bookshelf. */
	blurb: string;
	/** Where the body begins: the first chapter heading, after any table of contents. */
	start: RegExp;
	/** A chapter heading, as a whole line of the body. Needs the `g` and `m` flags. */
	heading: RegExp;
	/** Chapter titles in order, when the headings themselves don't read well. */
	titles?: string[];
	/** The line after each heading is the chapter's title. */
	titleLine?: boolean;
	/** Lines that split a chapter into sections, which parts never straddle. */
	sectionBreak?: RegExp;
	/** Book-specific cleanup of the raw text. */
	prepare?: (text: string) => string;
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };

function fromRoman(numeral: string): number {
	const values = [...numeral].map((c) => ROMAN[c]);
	return values.reduce((sum, v, i) => sum + (v < (values[i + 1] ?? 0) ? -v : v), 0);
}

/** "CHAPTER XII." becomes "Chapter 12". */
const numberedChapter = (heading: string) =>
	heading.replace(/^\s*CHAPTER ([IVXLC]+)\.?\s*$/i, (_, n: string) => `Chapter ${fromRoman(n)}`);

const SOURCES: Source[] = [
	{
		gutenberg: 1661,
		slug: 'adventures-of-sherlock-holmes',
		title: 'The Adventures of Sherlock Holmes',
		author: 'Arthur Conan Doyle',
		year: 1892,
		blurb:
			'Twelve cases for the detective and Dr. Watson, from a royal scandal to a speckled band.',
		start: /^I\. A SCANDAL IN BOHEMIA$/m,
		heading: /^[IVX]+\. [^a-z\n]+$/gm,
		titles: [
			'A Scandal in Bohemia',
			'The Red-Headed League',
			'A Case of Identity',
			'The Boscombe Valley Mystery',
			'The Five Orange Pips',
			'The Man with the Twisted Lip',
			'The Adventure of the Blue Carbuncle',
			'The Adventure of the Speckled Band',
			"The Adventure of the Engineer's Thumb",
			'The Adventure of the Noble Bachelor',
			'The Adventure of the Beryl Coronet',
			'The Adventure of the Copper Beeches'
		],
		// Lone numerals such as "II." mark each story's own sections.
		sectionBreak: /^[IVX]+\.$/m
	},
	{
		gutenberg: 1342,
		slug: 'pride-and-prejudice',
		title: 'Pride and Prejudice',
		author: 'Jane Austen',
		year: 1813,
		blurb: 'Elizabeth Bennet, Mr. Darcy, and a family of five daughters to marry off.',
		// The first chapter's heading sits inside an illustration caption.
		// Captions can hold a bracketed credit, letters carry layout markup like `/* RIGHT`, and
		// the printer's colophon follows the last chapter.
		prepare: (text) =>
			text
				.replace(/\[Illustration: ·PRIDE AND PREJUDICE·\s+Chapter I\.\]/, 'CHAPTER I.')
				.replace(/\[Illustration(?:[^[\]]|\[[^\]]*\])*\]/g, '')
				.replace(/\/\* *(?:RIGHT|NIND)? *| *\*\//g, '')
				.replace(/^ *CHISWICK PRESS:[\s\S]*?LONDON\./gm, ''),
		start: /^CHAPTER I\.$/m,
		// A few headings are in title case or lack the full stop.
		heading: /^CHAPTER [IVXLC]+\.?$/gim
	},
	{
		gutenberg: 11,
		slug: 'alices-adventures-in-wonderland',
		title: 'Alice’s Adventures in Wonderland',
		author: 'Lewis Carroll',
		year: 1865,
		blurb: 'Down the rabbit-hole, to a mad tea-party and a game of croquet with the Queen.',
		// Verses some later editions added are kept, without the editor's bracketed note.
		prepare: (text) => text.replace(/\[later editions continued as follows\s*([^\]]*)\]/g, '$1'),
		start: /^CHAPTER I\.$/m,
		heading: /^CHAPTER [IVXL]+\.$/gm,
		titleLine: true
	},
	{
		gutenberg: 84,
		slug: 'frankenstein',
		title: 'Frankenstein',
		author: 'Mary Shelley',
		year: 1818,
		blurb: 'A young scientist builds a living creature, and cannot escape what he has made.',
		start: /^Letter 1$/m,
		heading: /^(Letter|Chapter) \d+$/gm
	},
	{
		gutenberg: 35,
		slug: 'the-time-machine',
		title: 'The Time Machine',
		author: 'H. G. Wells',
		year: 1895,
		blurb: 'An inventor travels to the year 802,701 and finds what has become of humanity.',
		start: /^ I\.$/m,
		heading: /^ [IVX]+\.$/gm,
		titleLine: true
	},
	{
		gutenberg: 46,
		slug: 'a-christmas-carol',
		title: 'A Christmas Carol',
		author: 'Charles Dickens',
		year: 1843,
		blurb: 'Three spirits visit Ebenezer Scrooge on Christmas Eve.',
		start: /^STAVE I:/m,
		heading: /^STAVE [IV]+:.*$/gm,
		titles: [
			"Marley's Ghost",
			'The First of the Three Spirits',
			'The Second of the Three Spirits',
			'The Last of the Spirits',
			'The End of It'
		]
	},
	{
		gutenberg: 120,
		slug: 'treasure-island',
		title: 'Treasure Island',
		author: 'Robert Louis Stevenson',
		year: 1883,
		blurb: 'Young Jim Hawkins, a treasure map, and Long John Silver.',
		// "PART ONE--The Old Buccaneer" and the like group chapters; parts don't need them.
		// One footnote, marked with an asterisk, is left out.
		prepare: (text) =>
			text
				.replace(/^PART [A-Z]+--.*$/gm, '')
				.replace(/ \*(\r?\n)/, '$1')
				.replace(/^\*The mutineers[\s\S]*?(\r?\n){2}/m, ''),
		start: /^I\nThe Old Sea-dog/m,
		heading: /^[IVXL]+$/gm,
		titleLine: true
	},
	{
		gutenberg: 43,
		slug: 'dr-jekyll-and-mr-hyde',
		title: 'Strange Case of Dr Jekyll and Mr Hyde',
		author: 'Robert Louis Stevenson',
		year: 1886,
		blurb:
			'A London lawyer looks into the link between his respectable friend and a violent stranger.',
		start: /^STORY OF THE DOOR$/m,
		heading:
			/^(STORY OF THE DOOR|SEARCH FOR MR\. HYDE|DR\. JEKYLL WAS QUITE AT EASE|THE CAREW MURDER CASE|INCIDENT OF THE LETTER|INCIDENT OF DR\. LANYON|INCIDENT AT THE WINDOW|THE LAST NIGHT|DR\. LANYON’S NARRATIVE|HENRY JEKYLL’S FULL STATEMENT OF THE CASE)$/gm,
		titles: [
			'Story of the Door',
			'Search for Mr. Hyde',
			'Dr. Jekyll Was Quite at Ease',
			'The Carew Murder Case',
			'Incident of the Letter',
			'Incident of Dr. Lanyon',
			'Incident at the Window',
			'The Last Night',
			"Dr. Lanyon's Narrative",
			"Henry Jekyll's Full Statement of the Case"
		]
	},
	{
		gutenberg: 174,
		slug: 'the-picture-of-dorian-gray',
		title: 'The Picture of Dorian Gray',
		author: 'Oscar Wilde',
		year: 1890,
		blurb: 'A beautiful young man stays young while his portrait ages in his place.',
		start: /^CHAPTER I\.$/m,
		heading: /^CHAPTER [IVX]+\.$/gm
	},
	{
		gutenberg: 55,
		slug: 'the-wonderful-wizard-of-oz',
		title: 'The Wonderful Wizard of Oz',
		author: 'L. Frank Baum',
		year: 1900,
		blurb: 'A cyclone carries Dorothy to Oz, and the yellow brick road leads to the Emerald City.',
		start: /^Chapter I$/m,
		heading: /^Chapter [IVX]+$/gm,
		titleLine: true
	}
];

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

/** Makes text typeable on a standard keyboard without changing its wording. */
function normalize(text: string): string {
	const result = text
		.replace(/[“”]/g, '"')
		.replace(/[‘’]/g, "'")
		.replace(/—/g, '--')
		.replace(/…/g, '...')
		.replace(/′/g, "'")
		.replace(/″/g, '"')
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
 * Groups a chapter's paragraphs into parts, breaking only between paragraphs and
 * always at the chapter's own section breaks.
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

/**
 * Paragraphs that aren't worth typing: closing lines, rows of asterisks between
 * scenes, and editors' bracketed notes.
 */
const SKIPPED = /^(THE END\.?|FINIS\.?|[* ]+|\[[^\]]*\])$/i;

function buildStories(source: Source, raw: string): Story[] {
	const text = (source.prepare?.(raw) ?? raw)
		.replace(/\r\n/g, '\n')
		.replace(/ ?\[Footnote:[^\]]*\]/g, '');
	const start = text.search(source.start);
	const end = text.indexOf('*** END OF THE PROJECT GUTENBERG EBOOK');
	if (start < 0 || end < 0) throw new Error(`${source.slug}: body markers not found`);

	const body = text.slice(start, end);
	const headings = [...body.matchAll(source.heading)];
	if (source.titles && headings.length !== source.titles.length) {
		throw new Error(
			`${source.slug}: expected ${source.titles.length} headings, found ${headings.length}`
		);
	}

	return headings.map((heading, i) => {
		let chapter = body.slice(
			heading.index + heading[0].length,
			headings[i + 1]?.index ?? body.length
		);
		let title = source.titles?.[i] ?? numberedChapter(heading[0]);
		if (source.titleLine) {
			const [line, ...rest] = chapter.replace(/^\s*\n/, '').split('\n');
			title = line;
			chapter = rest.join('\n');
		}
		title = normalize(title);

		const sections = chapter
			.split(source.sectionBreak ?? /(?!)/)
			.map((section) =>
				section
					.split(/\n\s*\n/)
					.map(normalize)
					.filter((paragraph) => paragraph && !SKIPPED.test(paragraph))
			)
			.filter((section) => section.length);
		return { number: i + 1, slug: slugify(title), title, parts: packParts(sections) };
	});
}

/** Letter pairs profiled per book: the most common, which are the ones practice targets. */
const BIGRAMS_PER_BOOK = 120;

/** Counts letter pairs the way the typing engine does: two letters in a row, any case. */
function countBigrams(text: string, counts = new Map<string, number>()): Map<string, number> {
	const lower = text.toLowerCase();
	for (let i = 1; i < lower.length; i++) {
		const pair = lower[i - 1] + lower[i];
		if (/^[a-z]{2}$/.test(pair)) counts.set(pair, (counts.get(pair) ?? 0) + 1);
	}
	return counts;
}

/**
 * Each part's letter-pair profile, so practice can find passages rich in a typist's
 * weak pairs without downloading the text: the book's most common pairs, then for each
 * part (keyed `story/part`) its letter count followed by a count per pair.
 */
function bigramProfiles(stories: Story[]) {
	const partText = (part: Part) => part.paragraphs.join(' ');
	const totals = new Map<string, number>();
	for (const part of stories.flatMap((s) => s.parts)) countBigrams(partText(part), totals);
	const pairs = [...totals]
		.sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
		.slice(0, BIGRAMS_PER_BOOK)
		.map(([pair]) => pair);

	const parts: Record<string, number[]> = {};
	for (const story of stories) {
		story.parts.forEach((part, i) => {
			const text = partText(part);
			const counts = countBigrams(text);
			const letters = text.replace(/[^a-z]/gi, '').length;
			parts[`${story.slug}/${i + 1}`] = [letters, ...pairs.map((pair) => counts.get(pair) ?? 0)];
		});
	}
	return { pairs, parts };
}

const NOTE =
	'Public domain text from Project Gutenberg, adapted for typing on a standard keyboard: straight quotes, dashes typed as --, and accents removed.';

const [inDir, outDir = 'static/books'] = process.argv.slice(2);
if (!inDir) {
	console.error('Usage: node scripts/build-books.ts <directory of pg<id>.txt files> [output]');
	process.exit(1);
}

const library = SOURCES.map((source) => {
	const raw = readFileSync(join(inDir, `pg${source.gutenberg}.txt`), 'utf8');
	const stories = buildStories(source, raw);
	const slugs = new Set(stories.map((s) => s.slug));
	if (slugs.size !== stories.length) throw new Error(`${source.slug}: duplicate chapter slugs`);

	const dir = join(outDir, source.slug);
	rmSync(join(dir, 'stories'), { recursive: true, force: true });
	mkdirSync(join(dir, 'stories'), { recursive: true });
	for (const story of stories) {
		writeFileSync(join(dir, 'stories', `${story.slug}.json`), JSON.stringify(story));
	}

	const summaries = stories.map(({ number, slug, title, parts }) => ({
		number,
		slug,
		title,
		parts: parts.length,
		words: parts.reduce((sum, p) => sum + p.words, 0)
	}));
	const { slug, title, author, year, blurb } = source;
	const book = { slug, title, author, year, blurb, note: NOTE, stories: summaries };
	writeFileSync(join(dir, 'book.json'), JSON.stringify(book, null, '\t') + '\n');
	writeFileSync(join(dir, 'bigrams.json'), JSON.stringify(bigramProfiles(stories)));

	const sizes = stories.flatMap((s) => s.parts.map((p) => p.words)).sort((a, b) => a - b);
	console.log(
		`${slug}: ${stories.length} chapters, ${sizes.length} parts, ${sizes.reduce((a, b) => a + b, 0)} words; ` +
			`part size min ${sizes[0]}, median ${sizes[sizes.length >> 1]}, max ${sizes.at(-1)}`
	);
	return {
		slug,
		title,
		author,
		year,
		blurb,
		parts: sizes.length,
		words: summaries.reduce((sum, s) => sum + s.words, 0)
	};
});

writeFileSync(join(outDir, 'index.json'), JSON.stringify(library, null, '\t') + '\n');
