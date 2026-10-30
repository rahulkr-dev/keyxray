import { describe, expect, it } from 'vitest';
import { textAsBook, titleFromText } from './texts';

describe('textAsBook', () => {
	it('summarizes chapters like a library book', () => {
		const book = textAsBook({
			id: 'abc',
			title: 'Notes',
			origin: { kind: 'paste' },
			addedAt: 0,
			stories: [
				{
					number: 1,
					slug: 'notes',
					title: 'Notes',
					parts: [
						{ paragraphs: ['a'], words: 120 },
						{ paragraphs: ['b'], words: 80 }
					]
				}
			]
		});

		expect(book.slug).toBe('abc');
		expect(book.stories).toEqual([
			{ number: 1, slug: 'notes', title: 'Notes', parts: 2, words: 200 }
		]);
	});
});

describe('titleFromText', () => {
	it('uses the opening words, marking a cut with an ellipsis', () => {
		expect(titleFromText('The quick brown fox jumps over the lazy dog')).toBe(
			'The quick brown fox jumps over…'
		);
		expect(titleFromText('  Short note  ')).toBe('Short note');
	});
});
