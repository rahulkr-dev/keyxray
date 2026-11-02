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

/**
 * Cuts a drawing down to the keys that were typed, for screens too narrow to show the
 * whole keyboard at a readable size. Rows keep their stagger; rows with none are dropped.
 */
export function trimToTyped(
	rows: readonly (readonly KeySlot[])[],
	typed: (code: string) => boolean
): { rows: KeySlot[][]; units: number } {
	const trimmed = rows.flatMap((row) => {
		const isTyped = (slot: KeySlot) => slot.code !== undefined && typed(slot.code);
		const first = row.findIndex(isTyped);
		if (first < 0) return [];
		const slots = row.slice(first, row.findLastIndex(isTyped) + 1);
		const offset = row.slice(0, first).reduce((sum, slot) => sum + slot.w, 0);
		const width = slots.reduce((sum, slot) => sum + slot.w, 0);
		return [{ slots, offset, width }];
	});
	const left = Math.min(...trimmed.map((row) => row.offset));
	return {
		rows: trimmed.map(({ slots, offset }) =>
			offset > left ? [{ w: offset - left, gap: true }, ...slots] : slots
		),
		units: Math.max(...trimmed.map((row) => row.offset - left + row.width))
	};
}
