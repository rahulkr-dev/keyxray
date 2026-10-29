import {
	computeStats,
	randomWords,
	TypingSession,
	type CharState,
	type KeystrokeEvent,
	type SessionStats
} from '#lib/engine/index.ts';

export const TEST_DURATION_MS = 60_000;
/** Enough words that even a 200 WPM typist won't run out within the test. */
const WORD_COUNT = 250;
const TICK_MS = 100;

export type TestPhase = 'ready' | 'running' | 'finished';

export interface TypingTestOptions {
	durationMs?: number;
	makeText?: () => string;
	/** Clock on the same timeline as `KeyboardEvent.timeStamp`. */
	now?: () => number;
}

/** A timed typing test: wraps a `TypingSession` in reactive state and runs the countdown. */
export class TypingTest {
	readonly durationMs: number;
	phase = $state<TestPhase>('ready');
	chars = $state.raw<readonly string[]>([]);
	states = $state<CharState[]>([]);
	cursor = $state(0);
	remainingMs = $state(0);
	stats = $state.raw<SessionStats | null>(null);

	#session!: TypingSession;
	#timer: ReturnType<typeof setInterval> | undefined;
	readonly #makeText: () => string;
	readonly #now: () => number;

	constructor({
		durationMs = TEST_DURATION_MS,
		makeText = () => randomWords(WORD_COUNT).join(' '),
		now = () => performance.now()
	}: TypingTestOptions = {}) {
		this.durationMs = durationMs;
		this.#makeText = makeText;
		this.#now = now;
		this.restart();
	}

	get log(): readonly KeystrokeEvent[] {
		return this.#session.log;
	}

	restart(): void {
		this.#stopTimer();
		this.#session = new TypingSession(this.#makeText());
		this.chars = this.#session.chars;
		this.states = [...this.#session.states];
		this.cursor = 0;
		this.remainingMs = this.durationMs;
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

	#sync(index: number): void {
		this.states[index] = this.#session.states[index];
		this.cursor = this.#session.cursor;
	}

	/** Ends the test if `stamp` falls after the deadline. Returns whether input should be ignored. */
	#timeUp(stamp: number): boolean {
		if (this.phase === 'finished') return true;
		if (this.phase === 'running' && this.#session.elapsedAt(stamp) >= this.durationMs) {
			this.#finish(this.durationMs);
			return true;
		}
		return false;
	}

	#start(): void {
		this.phase = 'running';
		this.#timer = setInterval(() => this.#tick(), TICK_MS);
	}

	#tick(): void {
		const elapsed = this.#session.elapsedAt(this.#now());
		this.remainingMs = Math.max(0, this.durationMs - elapsed);
		if (elapsed >= this.durationMs) this.#finish(this.durationMs);
	}

	#finish(durationMs: number): void {
		this.#stopTimer();
		this.remainingMs = Math.max(0, this.durationMs - durationMs);
		this.stats = computeStats(this.#session.log, this.#session.states, durationMs);
		this.phase = 'finished';
	}

	#stopTimer(): void {
		clearInterval(this.#timer);
		this.#timer = undefined;
	}
}
