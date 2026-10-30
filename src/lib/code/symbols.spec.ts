import { describe, expect, it } from 'vitest';
import { TypingSession } from '#lib/engine/index.ts';
import { typeTimed } from '#lib/engine/testing.ts';
import { slowSymbols } from './symbols';

const CODE = 'const add = (a, b) => { return a + b; }; add(1, 2); add(3, 4);';

describe('slowSymbols', () => {
	it('ranks symbols by how much slower they are than a usual keystroke', () => {
		const session = new TypingSession(CODE);
		typeTimed(session, CODE, (_, next) => ({ '{': 400, '(': 250 })[next] ?? 100);
		const symbols = slowSymbols(session.log)!;

		expect(symbols[0]).toMatchObject({ symbol: '(', meanMs: 250, ratio: 2.5 });
		expect(symbols.find((s) => s.symbol === '{')).toBeUndefined(); // typed only once
		expect(symbols.at(-1)?.ratio).toBe(1);
	});

	it('needs enough clean typing to judge', () => {
		const session = new TypingSession('a(b)');
		typeTimed(session, 'a(b)', () => 100);

		expect(slowSymbols(session.log)).toBeNull();
	});
});
