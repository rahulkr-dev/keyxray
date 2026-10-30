import { describe, expect, it } from 'vitest';
import { TypingSession } from './session';
import { typeInto, typeTimed } from './testing';
import { transitions } from './transitions';

describe('transitions', () => {
	it('times each move between two correct characters', () => {
		const session = new TypingSession('abc');
		typeInto(session, 'abc', 120);

		expect(transitions(session.log)).toEqual([
			{ from: 'a', to: 'b', at: 120, error: false, ms: 120 },
			{ from: 'b', to: 'c', at: 240, error: false, ms: 120 }
		]);
	});

	it('records a wrong second character as an untimed error', () => {
		const session = new TypingSession('abc');
		typeInto(session, 'axc');

		expect(transitions(session.log)).toEqual([
			{ from: 'a', to: 'b', at: 100, error: true, ms: null }
		]);
	});

	it('skips characters retyped after a correction', () => {
		const session = new TypingSession('abc');
		typeInto(session, 'ax\bbc');

		expect(transitions(session.log).map((t) => t.from + t.to)).toEqual(['ab', 'bc']);
		expect(transitions(session.log)[0]).toMatchObject({ error: true });
	});

	it('leaves long pauses and same-instant IME commits untimed', () => {
		const session = new TypingSession('abcd');
		typeTimed(session, 'abcd', (_, next) => ({ b: 5000, c: 0 })[next] ?? 100);

		expect(transitions(session.log).map((t) => t.ms)).toEqual([null, null, 100]);
	});
});
