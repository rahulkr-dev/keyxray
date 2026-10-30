import { describe, expect, it } from 'vitest';
import { ghostCursor } from './ghost';
import { TypingSession } from './session';
import { typeInto } from './testing';

describe('ghostCursor', () => {
	const session = new TypingSession('cat sat');
	// One key every 100 ms from t = 0: c a x ⌫ t …
	typeInto(session, 'cax\bt sat');
	const { log } = session;

	it('waits at the start until the first keystroke', () => {
		expect(ghostCursor(log, -1)).toBe(0);
		expect(ghostCursor(log, 0)).toBe(1);
	});

	it('follows mistakes and backspaces as they happened', () => {
		expect(ghostCursor(log, 200)).toBe(3);
		expect(ghostCursor(log, 300)).toBe(2);
		expect(ghostCursor(log, 450)).toBe(3);
	});

	it('stops where the recording ended', () => {
		expect(ghostCursor(log, 60_000)).toBe(7);
	});
});
