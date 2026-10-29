import { describe, expect, it } from 'vitest';
import {
	detectLayout,
	fingerForChar,
	fingerForCode,
	KEY_ROWS,
	LAYOUTS,
	type Layout
} from './layouts';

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

	it('returns null when no supported layout fits, such as AZERTY', () => {
		// On AZERTY the physical Q key types "a" and the physical A key types "q".
		const azerty = typedOn(LAYOUTS.qwerty, SAMPLE).map((e) =>
			e.key === 'a' ? { ...e, code: 'KeyQ' } : e.key === 'q' ? { ...e, code: 'KeyA' } : e
		);

		expect(detectLayout(azerty)).toBeNull();
	});

	it('ignores IME-composed characters, which have no physical key', () => {
		const events = [...typedOn(LAYOUTS.dvorak, SAMPLE), { key: 'é', code: '' }];

		expect(detectLayout(events)?.id).toBe('dvorak');
	});
});
