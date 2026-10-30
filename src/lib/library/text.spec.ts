import { describe, expect, it } from 'vitest';
import { normalizeText, packParts, slugify } from './text';

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');

describe('normalizeText', () => {
	it('makes text typeable without changing its wording', () => {
		expect(normalizeText('“Café”—it’s  £5…\n_really_')).toBe('"Cafe"--it\'s 5 pounds... really');
	});

	it('leaves characters with no keyboard equivalent for the caller', () => {
		expect(normalizeText('a → b')).toBe('a → b');
	});
});

describe('packParts', () => {
	it('fills parts to about 250 words, breaking between paragraphs', () => {
		const parts = packParts([[words(150), words(150), words(150)]]);

		expect(parts.map((p) => p.words)).toEqual([300, 150]);
	});

	it('folds a short trailing scrap into the part before', () => {
		const parts = packParts([[words(260), words(40)]]);

		expect(parts.map((p) => p.words)).toEqual([300]);
	});

	it('never joins across section breaks unless the scrap is tiny', () => {
		const parts = packParts([[words(200)], [words(200)]]);

		expect(parts).toHaveLength(2);
	});
});

describe('slugify', () => {
	it('makes a URL-safe slug from a title', () => {
		expect(slugify("The Engineer's Thumb!")).toBe('the-engineers-thumb');
	});
});
