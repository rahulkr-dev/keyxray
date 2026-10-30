import { describe, expect, it } from 'vitest';
import { TypingSession } from './session';
import { typeInto } from './testing';

describe('TypingSession', () => {
	it('marks correct characters and logs time from the first keystroke', () => {
		const session = new TypingSession('cat');
		typeInto(session, 'cat', 120, 5000);

		expect(session.states).toEqual(['correct', 'correct', 'correct']);
		expect(session.finished).toBe(true);
		expect(session.log.map((e) => e.t)).toEqual([0, 120, 240]);
		expect(session.log[1]).toMatchObject({ key: 'a', expected: 'a', index: 1, kind: 'char' });
	});

	it('advances past a wrong character and marks it as an error', () => {
		const session = new TypingSession('cat');
		typeInto(session, 'cx');

		expect(session.states).toEqual(['correct', 'error', 'pending']);
		expect(session.cursor).toBe(2);
	});

	it('marks a character fixed after a backspace as corrected', () => {
		const session = new TypingSession('cat');
		typeInto(session, 'cx\bat');

		expect(session.states).toEqual(['correct', 'corrected', 'correct']);
		expect(session.log.filter((e) => e.kind === 'backspace')).toHaveLength(1);
	});

	it('can hold the cursor on a mistake until it is fixed', () => {
		const session = new TypingSession('cat', { stopOnError: true });
		typeInto(session, 'cxxat');

		expect(session.states).toEqual(['correct', 'corrected', 'correct']);
		expect(session.finished).toBe(true);
		expect(session.log.filter((e) => e.key !== e.expected)).toHaveLength(2);
	});

	it('skips indentation after a newline when asked, and backspaces over it at once', () => {
		const session = new TypingSession('if:\n    go', { autoIndent: true });
		typeInto(session, 'if:\n');

		expect(session.cursor).toBe(8);
		expect(session.states.slice(3, 8)).toEqual(['correct', 'auto', 'auto', 'auto', 'auto']);

		session.backspace('Backspace', 9999);
		expect(session.cursor).toBe(3);
		expect(session.states.slice(3, 8).every((s) => s === 'pending')).toBe(true);
		expect(session.log.filter((e) => e.kind === 'backspace')).toHaveLength(1);
	});

	it('can accept letters typed without their accents', () => {
		const strict = new TypingSession('café');
		const loose = new TypingSession('café', { accentInsensitive: true });
		typeInto(strict, 'cafe');
		typeInto(loose, 'cafe');

		expect(strict.states[3]).toBe('error');
		expect(loose.states[3]).toBe('correct');

		const question = new TypingSession('¿Sí?', { accentInsensitive: true });
		typeInto(question, '?Si?');
		expect(question.states.every((s) => s === 'correct')).toBe(true);
	});

	it('resets a backspaced character to pending', () => {
		const session = new TypingSession('cat');
		typeInto(session, 'ca\b');

		expect(session.states).toEqual(['correct', 'pending', 'pending']);
		expect(session.cursor).toBe(1);
	});

	it('ignores backspace before typing starts and input after the text ends', () => {
		const session = new TypingSession('hi');

		expect(session.backspace('Backspace', 10)).toBeNull();
		expect(session.started).toBe(false);

		typeInto(session, 'hi');
		expect(session.type('x', 'KeyX', 9999)).toBeNull();
		expect(session.log).toHaveLength(2);
	});

	it('ignores keys that do not produce a single character', () => {
		const session = new TypingSession('a');

		expect(session.type('Shift', 'ShiftLeft', 10)).toBeNull();
		expect(session.type('Dead', 'Quote', 10)).toBeNull();
		expect(session.started).toBe(false);
	});

	it('accepts composed characters such as accented letters', () => {
		const session = new TypingSession('café');
		typeInto(session, 'café');

		expect(session.states.every((s) => s === 'correct')).toBe(true);
	});

	it('indexes by character, not UTF-16 unit, so emoji take one position', () => {
		const session = new TypingSession('a😀b');
		typeInto(session, 'a😀b');

		expect(session.states).toEqual(['correct', 'correct', 'correct']);
		expect(session.finished).toBe(true);
	});

	it('reports elapsed time from the first keystroke', () => {
		const session = new TypingSession('ab');
		expect(session.elapsedAt(500)).toBe(0);

		session.type('a', 'KeyA', 1000);
		expect(session.elapsedAt(1750)).toBe(750);
	});
});
