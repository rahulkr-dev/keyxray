import { describe, expect, it } from 'vitest';
import { TypingSession } from '#lib/engine/index.ts';
import { typeInto } from '#lib/engine/testing.ts';
import { accentsTyped, HOW_TO_TYPE } from './accents';
import { LANGUAGES } from './passages';

describe('HOW_TO_TYPE', () => {
	it('explains every accent the languages teach', () => {
		for (const language of Object.values(LANGUAGES)) {
			expect(language.accents.filter((char) => !HOW_TO_TYPE[char])).toEqual([]);
		}
	});

	it('covers every accented character the passages use', () => {
		const used = Object.values(LANGUAGES)
			.flatMap((l) => l.passages.map((p) => p.text))
			.join('')
			.match(/[^\x20-\x7e]/g);

		expect([...new Set(used)].filter((char) => !HOW_TO_TYPE[char.toLowerCase()])).toEqual([]);
	});
});

describe('accentsTyped', () => {
	it('counts accented letters typed with their accent on the first try', () => {
		const session = new TypingSession('él está aquí', { accentInsensitive: true });
		typeInto(session, 'el está aqui');

		expect(accentsTyped(session.log)).toEqual({ total: 3, exact: 1 });
	});
});
