/**
 * Turning prose into typing-sized parts, shared by the library builder
 * (`scripts/build-books.ts`) and texts people import themselves.
 */
import type { Part } from './books.ts';

/** Parts aim for about five minutes of typing at 50 WPM. */
const TARGET_WORDS = 250;
const MAX_WORDS = 360;
/** A trailing scrap shorter than this joins the part before it. */
const MIN_WORDS = 100;
/** Paragraphs longer than this are split between sentences. */
const MAX_PARAGRAPH_WORDS = 300;

/** Anything outside printable ASCII, which a standard keyboard can't type directly. */
export const UNTYPEABLE = /[^\x20-\x7e]/g;

/**
 * Makes text typeable on a standard keyboard without changing its wording: straight
 * quotes, dashes as `--`, accents removed, whitespace collapsed. Characters with no
 * keyboard equivalent are left for the caller to reject or drop.
 */
export function normalizeText(text: string): string {
	return text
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
}

export const countWords = (text: string) => text.split(' ').length;

export const slugify = (title: string) =>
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
export function packParts(sections: string[][]): Part[] {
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
