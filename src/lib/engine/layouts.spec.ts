import { describe, expect, it } from 'vitest';
import { detectLayout, fingerForChar, fingerForCode, LAYOUTS, type Layout } from './layouts';

const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));

describe('layouts', () => {
	it.each(Object.values(LAYOUTS))('$name maps every printable ASCII character', (layout) => {
		const missing = PRINTABLE_ASCII.filter((char) => !layout.positionOf(char));

		expect(missing).toEqual([]);
	});

	it.each(Object.values(LAYOUTS))('$name labels every physical key once', (layout) => {
		expect(layout.labels.size).toBe(layout.rows.flat().length);
	});

	it('gives ISO layouts the extra key beside left Shift', () => {
		expect(LAYOUTS.azerty.positionOf('<')).toEqual({ code: 'IntlBackslash', shift: false });
		expect(LAYOUTS.qwertz.positionOf('>')).toEqual({ code: 'IntlBackslash', shift: true });
		expect(fingerForChar('<', LAYOUTS.azerty)).toBe('L-pinky');
	});

	it('marks characters typed with AltGr', () => {
		expect(LAYOUTS.azerty.positionOf('@')).toEqual({ code: 'Digit0', shift: false, altGr: true });
		expect(LAYOUTS.qwertz.positionOf('@')).toEqual({ code: 'KeyQ', shift: false, altGr: true });
	});

	it('prefers the plainer way to type a character found on two keys', () => {
		// AZERTY has ^ as a dead key and on AltGr+9.
		expect(LAYOUTS.azerty.positionOf('^')).toEqual({ code: 'BracketLeft', shift: false });
	});

	it('puts the home-row index letter on the F key in each layout', () => {
		expect(LAYOUTS.qwerty.positionOf('f')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.colemak.positionOf('t')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.dvorak.positionOf('u')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.azerty.positionOf('f')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.qwertz.positionOf('f')).toEqual({ code: 'KeyF', shift: false });
	});

	it('marks capitals and symbols as shifted', () => {
		expect(LAYOUTS.qwerty.positionOf('F')).toEqual({ code: 'KeyF', shift: true });
		expect(LAYOUTS.qwerty.positionOf('?')).toEqual({ code: 'Slash', shift: true });
	});

	it('assigns fingers by physical key, whatever the layout', () => {
		expect(fingerForCode('KeyF')).toBe('L-index');
		expect(fingerForCode('KeyO')).toBe('R-ring');
		expect(fingerForCode('Space')).toBe('thumb');
		expect(fingerForChar('e', LAYOUTS.qwerty)).toBe('L-middle');
		expect(fingerForChar('e', LAYOUTS.colemak)).toBe('R-middle');
		expect(fingerForChar('e', LAYOUTS.dvorak)).toBe('L-middle');
		expect(fingerForChar('a', LAYOUTS.azerty)).toBe('L-pinky');
		expect(fingerForChar('z', LAYOUTS.qwertz)).toBe('R-index');
	});

	it('says which character a physical key types', () => {
		expect(LAYOUTS.colemak.charAt('KeyF', false)).toBe('t');
		expect(LAYOUTS.colemak.charAt('KeyF', true)).toBe('T');
		expect(LAYOUTS.dvorak.charAt('KeyS', false)).toBe('o');
		expect(LAYOUTS.qwerty.charAt('Space', false)).toBe(' ');
		expect(LAYOUTS.qwerty.charAt('F13', false)).toBeUndefined();
	});

	it('returns undefined for characters a layout cannot type', () => {
		expect(fingerForChar('é', LAYOUTS.qwerty)).toBeUndefined();
	});
});

describe('detectLayout', () => {
	/** Simulates typing `text` on a computer set to `layout`. */
	const typedOn = (layout: Layout, text: string) =>
		[...text].map((key) => ({ key, code: layout.positionOf(key)?.code ?? '' }));
	const SAMPLE = 'the quick brown fox jumps over the lazy dog and keeps running';

	it.each(Object.values(LAYOUTS))('recognises $name from its keystrokes', (layout) => {
		expect(detectLayout(typedOn(layout, SAMPLE))?.id).toBe(layout.id);
	});

	it('returns null with too few keystrokes', () => {
		expect(detectLayout(typedOn(LAYOUTS.colemak, 'hello'))).toBeNull();
	});

	it('tells QWERTZ from QWERTY by where y and z are', () => {
		expect(detectLayout(typedOn(LAYOUTS.qwertz, `${SAMPLE} yesterday`))?.id).toBe('qwertz');
		expect(detectLayout(typedOn(LAYOUTS.qwerty, `${SAMPLE} yesterday`))?.id).toBe('qwerty');
	});

	it('returns null when no supported layout fits, such as Workman', () => {
		// Workman moves most letters, so no supported layout explains the keystrokes.
		const workman = 'qdrwbjfup;ashtgyneoizxmcvkl';
		const qwerty = 'qwertyuiop;asdfghjklzxcvbnm';
		const events = [...SAMPLE].map((key) => ({
			key,
			code: LAYOUTS.qwerty.positionOf(qwerty[workman.indexOf(key)] ?? key)?.code ?? ''
		}));

		expect(detectLayout(events)).toBeNull();
	});

	it('ignores IME-composed characters, which have no physical key', () => {
		const events = [...typedOn(LAYOUTS.dvorak, SAMPLE), { key: 'é', code: '' }];

		expect(detectLayout(events)?.id).toBe('dvorak');
	});
});
