import { describe, expect, it } from 'vitest';
import { glossFor, LANGUAGES, wordTokens } from './passages';

const passages = Object.values(LANGUAGES).flatMap((language) =>
	language.passages.map((passage) => ({ language, passage }))
);

describe('language passages', () => {
	it.each(passages.map(({ language, passage }) => [language.name, passage.title, passage]))(
		'%s “%s” has a gloss for every word, and no unused ones',
		(_, __, passage) => {
			const tokens = new Set(wordTokens(passage.text));
			const missing = [...tokens].filter((t) => !passage.glossary[t]);
			const unused = Object.keys(passage.glossary).filter(
				(key) => !tokens.has(key) && !passage.text.toLowerCase().includes(key)
			);

			expect(missing).toEqual([]);
			expect(unused).toEqual([]);
		}
	);

	it.each(passages.map(({ language, passage }) => [language.name, passage.title, passage]))(
		'%s “%s” uses straight apostrophes and no guillemets',
		(_, __, passage) => {
			expect(passage.text).not.toMatch(/[’‘«»“”]/);
		}
	);
});

describe('wordTokens', () => {
	it('keeps French elisions as their own keys', () => {
		expect(wordTokens("J'aime l'eau, grand-mère !")).toEqual([
			"j'",
			'aime',
			"l'",
			'eau',
			'grand',
			'mère'
		]);
	});
});

describe('glossFor', () => {
	const glossary = LANGUAGES.fr.passages[1].glossary;

	it('prefers a whole-word gloss, ignoring punctuation and case', () => {
		expect(glossFor('grand-mère,', glossary)).toBe('grandmother');
		expect(glossFor('Chère', glossary)).toBe('dear');
	});

	it('joins the pieces of a word without its own gloss', () => {
		expect(glossFor("j'étudie", glossary)).toBe('I · study');
	});
});
