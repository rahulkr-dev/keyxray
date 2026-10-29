export type Finger =
	| 'L-pinky'
	| 'L-ring'
	| 'L-middle'
	| 'L-index'
	| 'R-index'
	| 'R-middle'
	| 'R-ring'
	| 'R-pinky'
	| 'thumb';

export type LayoutId = 'qwerty' | 'colemak' | 'dvorak';

export interface KeyPosition {
	/** Physical key, as reported by `KeyboardEvent.code`. */
	code: string;
	shift: boolean;
}

/** Physical key rows of an ANSI keyboard, left to right. */
export const KEY_ROWS: readonly (readonly string[])[] = [
	[
		'Backquote',
		'Digit1',
		'Digit2',
		'Digit3',
		'Digit4',
		'Digit5',
		'Digit6',
		'Digit7',
		'Digit8',
		'Digit9',
		'Digit0',
		'Minus',
		'Equal'
	],
	[
		'KeyQ',
		'KeyW',
		'KeyE',
		'KeyR',
		'KeyT',
		'KeyY',
		'KeyU',
		'KeyI',
		'KeyO',
		'KeyP',
		'BracketLeft',
		'BracketRight',
		'Backslash'
	],
	['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
	['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash']
];

/**
 * Standard touch-typing finger assignment by physical key. Because it is keyed by
 * physical position, it holds for every layout.
 */
const FINGER_BY_ROW: readonly (readonly Finger[])[] = [
	[
		'L-pinky',
		'L-pinky',
		'L-ring',
		'L-middle',
		'L-index',
		'L-index',
		'R-index',
		'R-index',
		'R-middle',
		'R-ring',
		'R-pinky',
		'R-pinky',
		'R-pinky'
	],
	[
		'L-pinky',
		'L-ring',
		'L-middle',
		'L-index',
		'L-index',
		'R-index',
		'R-index',
		'R-middle',
		'R-ring',
		'R-pinky',
		'R-pinky',
		'R-pinky',
		'R-pinky'
	],
	[
		'L-pinky',
		'L-ring',
		'L-middle',
		'L-index',
		'L-index',
		'R-index',
		'R-index',
		'R-middle',
		'R-ring',
		'R-pinky',
		'R-pinky'
	],
	[
		'L-pinky',
		'L-ring',
		'L-middle',
		'L-index',
		'L-index',
		'R-index',
		'R-index',
		'R-middle',
		'R-ring',
		'R-pinky'
	]
];

const FINGER_BY_CODE: ReadonlyMap<string, Finger> = new Map([
	...KEY_ROWS.flatMap((row, r) => row.map((code, c) => [code, FINGER_BY_ROW[r][c]] as const)),
	['Space', 'thumb']
]);

/** Characters produced by each key in `KEY_ROWS`, unshifted then shifted. */
type LayoutRows = readonly (readonly [unshifted: string, shifted: string])[];

const NUMBER_ROW = ['`1234567890-=', '~!@#$%^&*()_+'] as const;

const LAYOUT_ROWS: Record<LayoutId, LayoutRows> = {
	qwerty: [
		NUMBER_ROW,
		['qwertyuiop[]\\', 'QWERTYUIOP{}|'],
		["asdfghjkl;'", 'ASDFGHJKL:"'],
		['zxcvbnm,./', 'ZXCVBNM<>?']
	],
	colemak: [
		NUMBER_ROW,
		['qwfpgjluy;[]\\', 'QWFPGJLUY:{}|'],
		["arstdhneio'", 'ARSTDHNEIO"'],
		['zxcvbkm,./', 'ZXCVBKM<>?']
	],
	dvorak: [
		['`1234567890[]', '~!@#$%^&*(){}'],
		["',.pyfgcrl/=\\", '"<>PYFGCRL?+|'],
		['aoeuidhtns-', 'AOEUIDHTNS_'],
		[';qjkxbmwvz', ':QJKXBMWVZ']
	]
};

export interface Layout {
	id: LayoutId;
	name: string;
	/** Character printed on each physical key (unshifted), for drawing a keyboard. */
	labels: ReadonlyMap<string, string>;
	positionOf(char: string): KeyPosition | undefined;
}

function buildLayout(id: LayoutId, name: string): Layout {
	const positions = new Map<string, KeyPosition>([[' ', { code: 'Space', shift: false }]]);
	const labels = new Map<string, string>();

	LAYOUT_ROWS[id].forEach(([unshifted, shifted], r) => {
		KEY_ROWS[r].forEach((code, c) => {
			positions.set(unshifted[c], { code, shift: false });
			positions.set(shifted[c], { code, shift: true });
			labels.set(code, unshifted[c]);
		});
	});

	return { id, name, labels, positionOf: (char) => positions.get(char) };
}

export const LAYOUTS: Record<LayoutId, Layout> = {
	qwerty: buildLayout('qwerty', 'QWERTY'),
	colemak: buildLayout('colemak', 'Colemak'),
	dvorak: buildLayout('dvorak', 'Dvorak')
};

export function fingerForCode(code: string): Finger | undefined {
	return FINGER_BY_CODE.get(code);
}

/** The finger that should type `char` on `layout`. */
export function fingerForChar(char: string, layout: Layout): Finger | undefined {
	const position = layout.positionOf(char);
	return position && fingerForCode(position.code);
}
