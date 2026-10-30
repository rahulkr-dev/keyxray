import {
	computeStats,
	randomWords,
	TypingSession,
	type CharState,
	type KeystrokeEvent,
	type SessionStats,
	type TypingSessionOptions
} from '#lib/engine/index.ts';

export const TEST_DURATION_MS = 60_000;
/** Enough words that even a 200 WPM typist won't run out within the test. */
const WORD_COUNT = 250;
const TICK_MS = 100;

export type TestPhase = 'ready' | 'running' | 'finished';

export interface TypingTestOptions {
	/** `null` for an untimed session that ends when the text does. */
	durationMs?: number | null;
	makeText?: () => string;
	/** Clock on the same timeline as `KeyboardEvent.timeStamp`. */
	now?: () => number;
	/** A wrong character holds the cursor until it is fixed. */
	stopOnError?: boolean;
	/** Indentation after a newline is skipped, for code. */
	autoIndent?: boolean;
	/** Letters typed without their accents count as correct. */
	accentInsensitive?: boolean;
}

/**
 * A typing session in reactive state: a timed test with a countdown, or an untimed
 * passage that ends with the text.
 */
export class TypingTest {
	readonly durationMs: number | null;
	phase = $state<TestPhase>('ready');
	chars = $state.raw<readonly string[]>([]);
	states = $state<CharState[]>([]);
	cursor = $state(0);
	remainingMs = $state(0);
	elapsedMs = $state(0);
	stats = $state.raw<SessionStats | null>(null);

	#session!: TypingSession;
	#timer: ReturnType<typeof setInterval> | undefined;
	readonly #makeText: () => string;
	readonly #now: () => number;
	readonly #sessionOptions: TypingSessionOptions;

	constructor({
		durationMs = TEST_DURATION_MS,
		makeText = () => randomWords(WORD_COUNT).join(' '),
		now = () => performance.now(),
		stopOnError = false,
		autoIndent = false,
		accentInsensitive = false
	}: TypingTestOptions = {}) {
		this.durationMs = durationMs;
		this.#sessionOptions = { stopOnError, autoIndent, accentInsensitive };
		this.#makeText = makeText;
		this.#now = now;
		this.restart();
	}

	get log(): readonly KeystrokeEvent[] {
		return this.#session.log;
	}

	/** Milliseconds since the first keystroke at `stamp`, on the `now` clock's timeline. */
	elapsedAt(stamp: number): number {
		if (this.phase === 'finished') return this.elapsedMs;
		return this.#session.elapsedAt(stamp);
	}

	restart(): void {
		this.#stopTimer();
		this.#session = new TypingSession(this.#makeText(), this.#sessionOptions);
		this.chars = this.#session.chars;
		this.states = [...this.#session.states];
		this.cursor = 0;
		this.remainingMs = this.durationMs ?? 0;
		this.elapsedMs = 0;
		this.stats = null;
		this.phase = 'ready';
	}

	type(key: string, code: string, stamp: number): void {
		if (this.#timeUp(stamp)) return;

		const index = this.#session.type(key, code, stamp);
		if (index === null) return;

		if (this.phase === 'ready') this.#start();
		this.#sync(index);
		if (this.#session.finished) this.#finish(this.#session.elapsedAt(stamp));
	}

	/** Deletes one character, or back to the start of the word when `wholeWord` is set. */
	backspace(code: string, stamp: number, wholeWord = false): void {
		if (this.#timeUp(stamp)) return;

		do {
			const index = this.#session.backspace(code, stamp);
			if (index === null) return;
			this.#sync(index);
		} while (wholeWord && this.cursor > 0 && this.chars[this.cursor - 1] !== ' ');
	}

	destroy(): void {
		this.#stopTimer();
	}

	/** Mirrors the session's states from `from` to the furthest cursor position, old or new. */
	#sync(from: number): void {
		const to = Math.min(Math.max(this.cursor, this.#session.cursor), this.chars.length - 1);
		for (let i = from; i <= to; i++) this.states[i] = this.#session.states[i];
		this.cursor = this.#session.cursor;
	}

	/** Ends the test if `stamp` falls after the deadline. Returns whether input should be ignored. */
	#timeUp(stamp: number): boolean {
		if (this.phase === 'finished') return true;
		const { durationMs } = this;
		if (
			durationMs !== null &&
			this.phase === 'running' &&
			this.#session.elapsedAt(stamp) >= durationMs
		) {
			this.#finish(durationMs);
			return true;
		}
		return false;
	}

	#start(): void {
		this.phase = 'running';
		this.#timer = setInterval(() => this.#tick(), TICK_MS);
	}

	#tick(): void {
		this.elapsedMs = this.#session.elapsedAt(this.#now());
		if (this.durationMs === null) return;
		this.remainingMs = Math.max(0, this.durationMs - this.elapsedMs);
		if (this.elapsedMs >= this.durationMs) this.#finish(this.durationMs);
	}

	#finish(durationMs: number): void {
		this.#stopTimer();
		this.elapsedMs = durationMs;
		if (this.durationMs !== null) this.remainingMs = Math.max(0, this.durationMs - durationMs);
		this.stats = computeStats(
			this.#session.log,
			this.#session.states,
			durationMs,
			this.#session.matches
		);
		this.phase = 'finished';
	}

	#stopTimer(): void {
		clearInterval(this.#timer);
		this.#timer = undefined;
	}
}
