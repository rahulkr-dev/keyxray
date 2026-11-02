import { describe, expect, it } from 'vitest';
import { ISO_KEY_ROWS, KEY_ROWS } from '#lib/engine/index.ts';
import { KEYBOARD_ROWS, KEYBOARD_UNITS, trimToTyped } from './keyboard';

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

describe('trimToTyped', () => {
	const letters = new Set(['KeyQ', 'KeyP', 'KeyA', 'KeyL', 'KeyZ', 'KeyM', 'Space']);
	const { rows, units } = trimToTyped(KEYBOARD_ROWS.ansi, (code) => letters.has(code));
	const codes = (row: (typeof rows)[number]) => row.flatMap((slot) => slot.code ?? []);

	it('drops rows and outer keys nobody typed, keeping the keys between', () => {
		expect(rows).toHaveLength(4);
		expect(codes(rows[0]).at(0)).toBe('KeyQ');
		expect(codes(rows[0]).at(-1)).toBe('KeyP');
		expect(codes(rows[0])).toHaveLength(10);
		expect(codes(rows.at(-1)!)).toEqual(['Space']);
	});

	it('keeps the stagger between rows and sizes the drawing to the widest', () => {
		expect(rows[0][0].gap).toBeUndefined();
		expect(rows[1][0]).toEqual({ w: 0.25, gap: true });
		expect(rows[2][0]).toEqual({ w: 0.75, gap: true });
		expect(units).toBe(10);
	});
});
