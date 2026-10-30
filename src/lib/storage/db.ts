import Dexie, { type EntityTable } from 'dexie';
import type { KeystrokeEvent, LayoutId, Review, SessionStats } from '#lib/engine/index.ts';
import type { Story } from '#lib/library/books.ts';

export type SessionMode =
	'test' | 'reading' | 'warmup' | 'drill' | 'race' | 'rhythm' | 'code' | 'language' | 'switch';

export type PracticeStep = 'warmup' | 'drill' | 'check';

/**
 * How a practice drill is run: `targeted` drills weak pairs as usual, `accuracy` holds
 * the cursor on each mistake, and `paced` runs to a metronome just above the typist's pace.
 */
export type DrillProtocol = 'targeted' | 'accuracy' | 'paced';

/** Where a session's text came from. */
export type SessionSource =
	| { kind: 'words' }
	| {
			kind: 'book';
			book: string;
			story: string;
			part: number;
			/** Picked by practice for the typist's weak pairs, outside their reading order. */
			adaptive?: boolean;
	  }
	| { kind: 'practice'; step: PracticeStep; targets?: string[]; protocol?: DrillProtocol }
	/** A rerun of a test's text against the replay of an earlier run, `ghost`. */
	| { kind: 'race'; ghost: string }
	/** A part of a text the typist imported. */
	| { kind: 'text'; text: string; story: string; part: number }
	/** A lesson of a layout-switch program, on day `day`. */
	| { kind: 'switch'; layout: LayoutId; day: number }
	/** A graded passage in a language the typist is learning. */
	| { kind: 'language'; language: string; passage: string }
	/** Code: a built-in snippet in `language`, or the typist's own pasted code. */
	| { kind: 'code'; language: string }
	/** A rhythm session paced from `baselineMs`. */
	| { kind: 'rhythm'; baselineMs: number };

/** One finished typing session, with its raw keystroke log. */
export interface StoredSession {
	id: string;
	/** Epoch milliseconds of the first keystroke. */
	startedAt: number;
	mode: SessionMode;
	layout: LayoutId;
	source: SessionSource;
	text: string;
	stats: SessionStats;
	log: KeystrokeEvent[];
	/** 1 once uploaded to the signed-in account. A number, because IndexedDB can't index booleans. */
	synced: 0 | 1;
}

/** A text the typist brought themselves, split into chapters and parts like a book. */
export interface UserText {
	id: string;
	title: string;
	origin: { kind: 'paste' } | { kind: 'file'; name: string } | { kind: 'url'; url: string };
	addedAt: number;
	stories: Story[];
}

export class LocalDatabase extends Dexie {
	sessions!: EntityTable<StoredSession, 'id'>;
	/** The spaced-repetition schedule, one row per bigram. */
	reviews!: EntityTable<Review, 'bigram'>;
	texts!: EntityTable<UserText, 'id'>;

	constructor(name: string) {
		super(name);
		this.version(1).stores({ sessions: 'id, startedAt, mode, synced' });
		this.version(2).stores({ reviews: 'bigram' });
		this.version(3).stores({ texts: 'id, addedAt' });
	}
}

let instance: LocalDatabase | null = null;

/**
 * This browser's database, or `null` where IndexedDB doesn't exist (on the server).
 * Everything is saved here first; an account only adds syncing (ADR 0001).
 */
export function localDb(): LocalDatabase | null {
	if (typeof indexedDB === 'undefined') return null;
	return (instance ??= new LocalDatabase('keyxray'));
}
