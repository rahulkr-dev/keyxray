import { ISO_KEY_ROWS, KEY_ROWS, type KeyboardForm } from '#lib/engine/index.ts';

export interface KeySlot {
	code?: string;
	/** Width in key units. */
	w: number;
	/** Empty space rather than a key outline. */
	gap?: boolean;
}

/** Every row of a keyboard drawing adds up to this many key units. */
export const KEYBOARD_UNITS = 15;

const unit = (codes: readonly string[]): KeySlot[] => codes.map((code) => ({ code, w: 1 }));

const SPACE_ROW: readonly KeySlot[] = [
	{ w: 3.75, gap: true },
	{ code: 'Space', w: 6.25 }
];

/** Key geometry by form; keys without a code (Tab, Shift…) are drawn as outlines for context. */
export const KEYBOARD_ROWS: Record<KeyboardForm, readonly (readonly KeySlot[])[]> = {
	ansi: [
		[...unit(KEY_ROWS[0]), { w: 2 }],
		[{ w: 1.5 }, ...unit(KEY_ROWS[1].slice(0, -1)), { code: 'Backslash', w: 1.5 }],
		[{ w: 1.75 }, ...unit(KEY_ROWS[2]), { w: 2.25 }],
		[{ w: 2.25 }, ...unit(KEY_ROWS[3]), { w: 2.75 }],
		SPACE_ROW
	],
	// The tall ISO Enter key is drawn as its two halves.
	iso: [
		[...unit(ISO_KEY_ROWS[0]), { w: 2 }],
		[{ w: 1.5 }, ...unit(ISO_KEY_ROWS[1]), { w: 1.5 }],
		[{ w: 1.75 }, ...unit(ISO_KEY_ROWS[2]), { w: 1.25 }],
		[{ w: 1.25 }, ...unit(ISO_KEY_ROWS[3]), { w: 2.75 }],
		SPACE_ROW
	]
};
