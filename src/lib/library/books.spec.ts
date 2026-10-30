import { describe, expect, it } from 'vitest';
import { continueFrom, nextPart, typingText, type Book } from './books';

const book: Book = {
	slug: 'test-book',
	title: 'Test',
	author: 'A. Writer',
	year: 1900,
	blurb: '',
	note: '',
	stories: [
		{ number: 1, slug: 'first', title: 'First', parts: 2, words: 500 },
		{ number: 2, slug: 'second', title: 'Second', parts: 1, words: 250 }
	]
};

describe('nextPart', () => {
	it('moves to the next part within a story', () => {
		expect(nextPart(book, { story: 'first', part: 1 })).toEqual({ story: 'first', part: 2 });
	});

	it('moves to the next story after its last part', () => {
		expect(nextPart(book, { story: 'first', part: 2 })).toEqual({ story: 'second', part: 1 });
	});

	it('returns null at the end of the book', () => {
		expect(nextPart(book, { story: 'second', part: 1 })).toBeNull();
	});
});

describe('continueFrom', () => {
	it('starts at the beginning with no progress', () => {
		expect(continueFrom(book, null)).toEqual({ story: 'first', part: 1 });
	});

	it('picks up after the last completed part', () => {
		expect(continueFrom(book, { story: 'first', part: 2 })).toEqual({ story: 'second', part: 1 });
	});
});

describe('typingText', () => {
	it('joins paragraphs with spaces and records where each starts', () => {
		const result = typingText({ paragraphs: ['Hello there.', '"Yes?"', 'Done.'], words: 4 });

		expect(result.text).toBe('Hello there. "Yes?" Done.');
		expect(result.paragraphStarts).toEqual([0, 13, 20]);
		expect(result.text[13]).toBe('"');
		expect(result.text[20]).toBe('D');
	});
});
