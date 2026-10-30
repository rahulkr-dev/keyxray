import { describe, expect, it } from 'vitest';
import { ISO_KEY_ROWS, KEY_ROWS } from '#lib/engine/index.ts';
import { KEYBOARD_ROWS, KEYBOARD_UNITS } from './keyboard';

describe.each([
	['ansi', KEY_ROWS],
	['iso', ISO_KEY_ROWS]
] as const)('%s keyboard', (form, keyRows) => {
	const rows = KEYBOARD_ROWS[form];

	it('fills every row of keys to the same width', () => {
		// The space row is left short; nothing is drawn right of the space bar.
		for (const row of rows.slice(0, -1)) {
			expect(row.reduce((sum, slot) => sum + slot.w, 0)).toBe(KEYBOARD_UNITS);
		}
	});

	it('draws each physical key once', () => {
		const drawn = rows.flat().flatMap((slot) => (slot.code ? [slot.code] : []));

		expect(drawn.sort()).toEqual([...keyRows.flat(), 'Space'].sort());
	});
});
