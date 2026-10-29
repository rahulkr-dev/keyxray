import { describe, expect, it } from 'vitest';
import { layoutRichText, plainText, type Line } from './text-layout';

/** Every character is 10 units wide; code spans add 10 units of padding. */
const measure = (text: string, code: boolean) => text.length * 10 + (code ? 10 : 0);

const lineTexts = (lines: Line[]) => lines.map((l) => l.runs.map((r) => r.text).join(''));

describe('layoutRichText', () => {
	it('keeps a short text on one line', () => {
		const lines = layoutRichText(['Your rhythm is choppy'], measure, 500);

		expect(lineTexts(lines)).toEqual(['Your rhythm is choppy']);
		expect(lines[0].width).toBe(210);
	});

	it('breaks between words and drops the space at the break', () => {
		const lines = layoutRichText(['one two three four'], measure, 90);

		expect(lineTexts(lines)).toEqual(['one two', 'three', 'four']);
		expect(lines[0].width).toBe(70);
	});

	it('keeps code spans whole and measures them in the code font', () => {
		const lines = layoutRichText(['Your ', { code: 'ou' }, ' is slow'], measure, 80);

		expect(lineTexts(lines)).toEqual(['Your ou', 'is slow']);
		expect(lines[0].runs[2]).toEqual({ text: 'ou', code: true, x: 50, width: 30 });
	});

	it('gives a word wider than the line a line of its own', () => {
		const lines = layoutRichText(['a extraordinarily b'], measure, 50);

		expect(lineTexts(lines)).toEqual(['a', 'extraordinarily', 'b']);
	});

	it('positions each run after the previous one', () => {
		const [line] = layoutRichText(['ab ', { code: 'cd' }], measure, 500);

		expect(line.runs.map((r) => r.x)).toEqual([0, 20, 30]);
	});
});

describe('plainText', () => {
	it('joins text and code spans', () => {
		expect(plainText(['Your ', { code: 'eq' }, ' is slow'])).toBe('Your eq is slow');
	});
});
