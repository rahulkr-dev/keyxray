/**
 * `auto` marks indentation the session skipped on the typist's behalf after a newline,
 * as an editor would; it counts as neither typed nor correct.
 */
export type CharState = 'pending' | 'correct' | 'error' | 'corrected' | 'auto';

export interface KeystrokeEvent {
	/** Milliseconds since the session's first keystroke. */
	t: number;
	/** Physical key (`KeyboardEvent.code`); empty when the character came from IME composition. */
	code: string;
	/** Character produced, or `'Backspace'`. */
	key: string;
	/** Character expected at `index`. */
	expected: string;
	index: number;
	kind: 'char' | 'backspace';
}

export interface TypingSessionOptions {
	/** A wrong character holds the cursor in place until the right one is typed. */
	stopOnError?: boolean;
	/** After a correct newline, the next line's indentation is skipped, as in an editor. */
	autoIndent?: boolean;
	/** A letter typed without its accent (e for é), or ? for ¿, counts as correct. */
	accentInsensitive?: boolean;
}

const isIndent = (char: string) => char === ' ' || char === '\t';

/**
 * A character without accents or other combining marks (é → e, ñ → n, ç → c), and
 * Spanish inverted marks turned upright (¿ → ?).
 */
export const withoutAccent = (char: string) =>
	char.normalize('NFD').replace(/\p{M}/gu, '').replace('¿', '?').replace('¡', '!');

/**
 * Framework-agnostic state for typing one text. The UI feeds it keystrokes with
 * their event timestamps; it tracks per-character state and keeps the raw log.
 */
export class TypingSession {
	readonly text: string;
	/** `text` split into characters (code points), which is what the indices refer to. */
	readonly chars: readonly string[];
	readonly log: KeystrokeEvent[] = [];
	readonly #states: CharState[];
	readonly #everWrong: boolean[];
	#cursor = 0;
	#startStamp: number | null = null;
	readonly #stopOnError: boolean;
	readonly #autoIndent: boolean;
	readonly #accentInsensitive: boolean;

	constructor(
		text: string,
		{
			stopOnError = false,
			autoIndent = false,
			accentInsensitive = false
		}: TypingSessionOptions = {}
	) {
		this.text = text;
		this.#stopOnError = stopOnError;
		this.#autoIndent = autoIndent;
		this.#accentInsensitive = accentInsensitive;
		this.chars = Array.from(text);
		this.#states = this.chars.map(() => 'pending');
		this.#everWrong = this.chars.map(() => false);
	}

	get cursor(): number {
		return this.#cursor;
	}

	get started(): boolean {
		return this.#startStamp !== null;
	}

	get finished(): boolean {
		return this.#cursor >= this.chars.length;
	}

	get states(): readonly CharState[] {
		return this.#states;
	}

	/** Whether `key` counts as typing `expected` under this session's options. */
	matches = (key: string, expected: string): boolean =>
		key === expected || (this.#accentInsensitive && withoutAccent(key) === withoutAccent(expected));

	/** Milliseconds since the first keystroke, measured against a `performance.now()`-style stamp. */
	elapsedAt(stamp: number): number {
		return this.#startStamp === null ? 0 : stamp - this.#startStamp;
	}

	/**
	 * Records a typed character. Wrong characters still advance the cursor, unless the
	 * session stops on errors. Returns the index that changed, or `null` if the input
	 * was ignored.
	 */
	type(key: string, code: string, stamp: number): number | null {
		if (this.finished || [...key].length !== 1) return null;
		this.#startStamp ??= stamp;

		const index = this.#cursor;
		const expected = this.chars[index];
		const correct = this.matches(key, expected);

		if (correct) {
			this.#states[index] = this.#everWrong[index] ? 'corrected' : 'correct';
		} else {
			this.#states[index] = 'error';
			this.#everWrong[index] = true;
		}

		this.log.push({ t: stamp - this.#startStamp, code, key, expected, index, kind: 'char' });
		if (correct || !this.#stopOnError) this.#cursor++;
		if (correct && expected === '\n' && this.#autoIndent) {
			while (this.#cursor < this.chars.length && isIndent(this.chars[this.#cursor])) {
				this.#states[this.#cursor++] = 'auto';
			}
		}
		return index;
	}

	/**
	 * Steps back one character, taking any skipped indentation with it. Returns the
	 * lowest index that changed, or `null` if there was nothing to delete.
	 */
	backspace(code: string, stamp: number): number | null {
		if (this.#cursor === 0 || this.#startStamp === null) return null;

		while (this.#cursor > 0 && this.#states[this.#cursor - 1] === 'auto') {
			this.#states[--this.#cursor] = 'pending';
		}
		if (this.#cursor === 0) return 0;
		const index = --this.#cursor;
		this.#states[index] = 'pending';
		this.log.push({
			t: stamp - this.#startStamp,
			code,
			key: 'Backspace',
			expected: this.chars[index],
			index,
			kind: 'backspace'
		});
		return index;
	}
}
