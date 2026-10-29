import { KEY_ROWS } from '#lib/engine/index.ts';

export interface KeySlot {
	code?: string;
	/** Width in key units. */
	w: number;
	/** Empty space rather than a key outline. */
	gap?: boolean;
}

/** Every row of `KEYBOARD_ROWS` adds up to this many key units. */
export const KEYBOARD_UNITS = 15;

const unit = (codes: readonly string[]): KeySlot[] => codes.map((code) => ({ code, w: 1 }));

/** ANSI geometry; keys without a code (Tab, Shift…) are drawn as outlines for context. */
export const KEYBOARD_ROWS: readonly (readonly KeySlot[])[] = [
	[...unit(KEY_ROWS[0]), { w: 2 }],
	[{ w: 1.5 }, ...unit(KEY_ROWS[1].slice(0, -1)), { code: 'Backslash', w: 1.5 }],
	[{ w: 1.75 }, ...unit(KEY_ROWS[2]), { w: 2.25 }],
	[{ w: 2.25 }, ...unit(KEY_ROWS[3]), { w: 2.75 }],
	[
		{ w: 3.75, gap: true },
		{ code: 'Space', w: 6.25 }
	]
];
