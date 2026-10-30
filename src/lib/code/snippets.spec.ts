import { describe, expect, it } from 'vitest';
import { seededRandom } from '#lib/engine/index.ts';
import { prepareCode } from './prepare';
import { LANGUAGES, pickSnippet, SNIPPETS } from './snippets';

describe('snippets', () => {
	it('has several for every language', () => {
		for (const { id } of LANGUAGES) {
			expect(SNIPPETS.filter((s) => s.language === id).length).toBeGreaterThanOrEqual(3);
		}
	});

	it.each(SNIPPETS.map((s) => [s.language, s.title, s.code]))(
		'%s “%s” is already tidy for typing',
		(_, __, code) => {
			expect(prepareCode(code)).toBe(code);
		}
	);

	it('never picks the same snippet twice in a row', () => {
		const random = seededRandom(4);
		let previous = pickSnippet('go', random);
		for (let i = 0; i < 20; i++) {
			const next = pickSnippet('go', random, previous);
			expect(next).not.toBe(previous);
			expect(next.language).toBe('go');
			previous = next;
		}
	});
});

describe('prepareCode', () => {
	it('tidies line endings, trailing space, blank runs and untypeable characters', () => {
		expect(prepareCode('\r\n\r\nif x:  \r\n\tgo()  // → ok\r\n\r\n\r\n\r\nend\r\n')).toBe(
			'if x:\n\tgo()  //  ok\n\nend'
		);
	});

	it('cuts long code at a line break', () => {
		const code = prepareCode(Array.from({ length: 400 }, (_, i) => `line ${i};`).join('\n'));

		expect(code.length).toBeLessThanOrEqual(3000);
		expect(code.endsWith(';')).toBe(true);
	});
});
