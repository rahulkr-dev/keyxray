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

export type LayoutId = 'qwerty' | 'colemak' | 'dvorak' | 'azerty' | 'qwertz';

/** ANSI keyboards (US) have a wide left Shift; ISO keyboards (most of Europe) add a key beside it. */
export type KeyboardForm = 'ansi' | 'iso';

export interface KeyPosition {
	/** Physical key, as reported by `KeyboardEvent.code`. */
	code: string;
	shift: boolean;
	/** Typed with AltGr (right Alt), as `@` and `{` are on many European layouts. */
	altGr?: boolean;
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
 * Physical key rows of an ISO keyboard. `Backslash` sits beside Enter on the home row,
 * and `IntlBackslash` is the extra key left of Z.
 */
export const ISO_KEY_ROWS: readonly (readonly string[])[] = [
	KEY_ROWS[0],
	KEY_ROWS[1].slice(0, -1),
	[...KEY_ROWS[2], 'Backslash'],
	['IntlBackslash', ...KEY_ROWS[3]]
];

const KEY_ROWS_BY_FORM: Record<KeyboardForm, readonly (readonly string[])[]> = {
	ansi: KEY_ROWS,
	iso: ISO_KEY_ROWS
};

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
	['IntlBackslash', 'L-pinky'],
	['Space', 'thumb']
]);

/**
 * Characters produced by each key in a row: unshifted, then with Shift, then with
 * AltGr. A space marks a key with nothing on that level, and a shorter string leaves
 * the remaining keys empty.
 */
type RowChars = readonly [unshifted: string, shifted: string, altGr?: string];

interface LayoutDefinition {
	name: string;
	form: KeyboardForm;
	/** One entry per row of the form's key rows. */
	rows: readonly RowChars[];
}

const NUMBER_ROW: RowChars = ['`1234567890-=', '~!@#$%^&*()_+'];

// Windows layouts. Dead keys (such as `^` on AZERTY) are listed by the character
// they type when followed by Space.
const DEFINITIONS: Record<LayoutId, LayoutDefinition> = {
	qwerty: {
		name: 'QWERTY',
		form: 'ansi',
		rows: [
			NUMBER_ROW,
			['qwertyuiop[]\\', 'QWERTYUIOP{}|'],
			["asdfghjkl;'", 'ASDFGHJKL:"'],
			['zxcvbnm,./', 'ZXCVBNM<>?']
		]
	},
	colemak: {
		name: 'Colemak',
		form: 'ansi',
		rows: [
			NUMBER_ROW,
			['qwfpgjluy;[]\\', 'QWFPGJLUY:{}|'],
			["arstdhneio'", 'ARSTDHNEIO"'],
			['zxcvbkm,./', 'ZXCVBKM<>?']
		]
	},
	dvorak: {
		name: 'Dvorak',
		form: 'ansi',
		rows: [
			['`1234567890[]', '~!@#$%^&*(){}'],
			["',.pyfgcrl/=\\", '"<>PYFGCRL?+|'],
			['aoeuidhtns-', 'AOEUIDHTNS_'],
			[';qjkxbmwvz', ':QJKXBMWVZ']
		]
	},
	azerty: {
		name: 'AZERTY',
		form: 'iso',
		rows: [
			['²&é"\'(-è_çà)=', ' 1234567890°+', '  ~#{[|`\\^@]}'],
			['azertyuiop^$', 'AZERTYUIOP¨£', '  €        ¤'],
			['qsdfghjklmù*', 'QSDFGHJKLM%µ'],
			['<wxcvbn,;:!', '>WXCVBN?./§']
		]
	},
	qwertz: {
		name: 'QWERTZ',
		form: 'iso',
		rows: [
			['^1234567890ß´', '°!"§$%&/()=?`', '  ²³   {[]}\\'],
			['qwertzuiopü+', 'QWERTZUIOPÜ*', '@ €        ~'],
			['asdfghjklöä#', "ASDFGHJKLÖÄ'"],
			['<yxcvbnm,.-', '>YXCVBNM;:_', '|      µ']
		]
	}
};

export interface Layout {
	id: LayoutId;
	name: string;
	form: KeyboardForm;
	/** Physical keys by row, for drawing a keyboard. */
	rows: readonly (readonly string[])[];
	/** Character printed on each physical key (unshifted), for drawing a keyboard. */
	labels: ReadonlyMap<string, string>;
	positionOf(char: string): KeyPosition | undefined;
	/** The character a physical key types, with or without Shift (AltGr not included). */
	charAt(code: string, shift: boolean): string | undefined;
}

const LEVELS = [
	{ shift: false, altGr: false },
	{ shift: true, altGr: false },
	{ shift: false, altGr: true }
] as const;

function buildLayout(id: LayoutId, { name, form, rows: chars }: LayoutDefinition): Layout {
	const rows = KEY_ROWS_BY_FORM[form];
	const positions = new Map<string, KeyPosition>([[' ', { code: 'Space', shift: false }]]);
	const labels = new Map<string, string>();

	chars.forEach((levels, r) => {
		const unshifted = [...levels[0]];
		if (
			unshifted.length !== rows[r].length ||
			levels.some((l = '') => [...l].length > rows[r].length)
		)
			throw new Error(`${name}: row ${r} does not match the ${form} keys`);
		rows[r].forEach((code, c) => labels.set(code, unshifted[c]));
	});

	// When a character appears twice, the plainer way to type it wins: unshifted, then Shift, then AltGr.
	LEVELS.forEach(({ shift, altGr }, level) => {
		chars.forEach((row, r) => {
			[...(row[level] ?? '')].forEach((char, c) => {
				if (char === ' ' || positions.has(char)) return;
				positions.set(
					char,
					altGr ? { code: rows[r][c], shift, altGr } : { code: rows[r][c], shift }
				);
			});
		});
	});

	const typed = new Map<string, string>();
	for (const [char, position] of positions) {
		if (!position.altGr) typed.set(`${position.code}:${position.shift}`, char);
	}

	return {
		id,
		name,
		form,
		rows,
		labels,
		positionOf: (char) => positions.get(char),
		charAt: (code, shift) => typed.get(`${code}:${shift}`)
	};
}

export const LAYOUTS = Object.fromEntries(
	Object.entries(DEFINITIONS).map(([id, definition]) => [
		id,
		buildLayout(id as LayoutId, definition)
	])
) as Record<LayoutId, Layout>;

export function fingerForCode(code: string): Finger | undefined {
	return FINGER_BY_CODE.get(code);
}

/** The finger that should type `char` on `layout`. */
export function fingerForChar(char: string, layout: Layout): Finger | undefined {
	const position = layout.positionOf(char);
	return position && fingerForCode(position.code);
}

/** Share of keystrokes a layout must explain before we trust the detection. */
const DETECTION_THRESHOLD = 0.95;
/** Fewer physical-key observations than this is too little evidence. */
const DETECTION_MIN_SAMPLES = 30;

/**
 * Works out which layout the typist's computer is set to, from the physical key
 * (`code`) and the character it produced (`key`) of each keystroke. Returns `null`
 * when there is too little evidence or no supported layout fits, e.g. AZERTY.
 */
export function detectLayout(events: readonly { code: string; key: string }[]): Layout | null {
	const observed = events.filter(
		(e) => e.code && e.code !== 'Space' && [...e.key].length === 1 && e.key !== ' '
	);
	if (observed.length < DETECTION_MIN_SAMPLES) return null;

	const scored = Object.values(LAYOUTS).map((layout) => ({
		layout,
		share:
			observed.filter((e) => layout.positionOf(e.key)?.code === e.code).length / observed.length
	}));
	const best = scored.reduce((a, b) => (b.share > a.share ? b : a));
	return best.share >= DETECTION_THRESHOLD ? best.layout : null;
}
