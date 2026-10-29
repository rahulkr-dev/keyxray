export type CharState = 'pending' | 'correct' | 'error' | 'corrected';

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

/**
 * Framework-agnostic state for typing one text. The UI feeds it keystrokes with
 * their event timestamps; it tracks per-character state and keeps the raw log.
 */
export class TypingSession {
	readonly text: string;
	readonly log: KeystrokeEvent[] = [];
	readonly #states: CharState[];
	readonly #everWrong: boolean[];
	#cursor = 0;
	#startStamp: number | null = null;

	constructor(text: string) {
		this.text = text;
		this.#states = Array.from(text, () => 'pending');
		this.#everWrong = Array.from(text, () => false);
	}

	get cursor(): number {
		return this.#cursor;
	}

	get started(): boolean {
		return this.#startStamp !== null;
	}

	get finished(): boolean {
		return this.#cursor >= this.text.length;
	}

	get states(): readonly CharState[] {
		return this.#states;
	}

	/** Milliseconds since the first keystroke, measured against a `performance.now()`-style stamp. */
	elapsedAt(stamp: number): number {
		return this.#startStamp === null ? 0 : stamp - this.#startStamp;
	}

	/**
	 * Records a typed character. Wrong characters still advance the cursor.
	 * Returns the index that changed, or `null` if the input was ignored.
	 */
	type(key: string, code: string, stamp: number): number | null {
		if (this.finished || [...key].length !== 1) return null;
		this.#startStamp ??= stamp;

		const index = this.#cursor;
		const expected = this.text[index];
		const correct = key === expected;

		if (correct) {
			this.#states[index] = this.#everWrong[index] ? 'corrected' : 'correct';
		} else {
			this.#states[index] = 'error';
			this.#everWrong[index] = true;
		}

		this.log.push({ t: stamp - this.#startStamp, code, key, expected, index, kind: 'char' });
		this.#cursor++;
		return index;
	}

	/** Steps back one character. Returns the index that changed, or `null` if there was nothing to delete. */
	backspace(code: string, stamp: number): number | null {
		if (this.#cursor === 0 || this.#startStamp === null) return null;

		const index = --this.#cursor;
		this.#states[index] = 'pending';
		this.log.push({
			t: stamp - this.#startStamp,
			code,
			key: 'Backspace',
			expected: this.text[index],
			index,
			kind: 'backspace'
		});
		return index;
	}
}
