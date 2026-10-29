import { describe, expect, it } from 'vitest';
import { fingerForChar, fingerForCode, KEY_ROWS, LAYOUTS } from './layouts';

const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));

describe('layouts', () => {
	it.each(Object.values(LAYOUTS))('$name maps every printable ASCII character', (layout) => {
		const missing = PRINTABLE_ASCII.filter((char) => !layout.positionOf(char));

		expect(missing).toEqual([]);
	});

	it.each(Object.values(LAYOUTS))('$name labels every physical key once', (layout) => {
		expect(layout.labels.size).toBe(KEY_ROWS.flat().length);
	});

	it('puts the home-row index letter on the F key in each layout', () => {
		expect(LAYOUTS.qwerty.positionOf('f')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.colemak.positionOf('t')).toEqual({ code: 'KeyF', shift: false });
		expect(LAYOUTS.dvorak.positionOf('u')).toEqual({ code: 'KeyF', shift: false });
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
	});

	it('returns undefined for characters a layout cannot type', () => {
		expect(fingerForChar('é', LAYOUTS.qwerty)).toBeUndefined();
	});
});
