/**
 * Every event the app records, with its properties. These map to the exit criteria in
 * docs/product/roadmap.md. Never put an email address or typed text here.
 */
export interface AnalyticsEvents {
	test_started: { layout: string };
	test_completed: {
		wpm: number;
		accuracy: number;
		/** False when there were too few clean keystrokes for an X-Ray. */
		has_xray: boolean;
		insight: string | null;
		layout: string;
		layout_detected: boolean;
	};
	xray_share_opened: { insight: string };
	xray_shared: { method: 'share' | 'copy' | 'download' };
	library_viewed: { books_started: number; books_finished: number };
	book_viewed: { book: string; parts_completed: number };
	part_started: { book: string; story: string; part: number; book_part: number };
	part_completed: {
		book: string;
		story: string;
		part: number;
		book_part: number;
		wpm: number;
		accuracy: number;
	};
	text_imported: { origin: 'paste' | 'file' | 'url'; chapters: number; parts: number };
	text_part_completed: { wpm: number; accuracy: number };
	/** Activation is `test_completed` followed by a first `practice_completed`. */
	practice_started: {
		targets: number;
		polishing: boolean;
		has_passage: boolean;
		protocol: string;
	};
	practice_step_completed: { step: string; wpm: number; accuracy: number };
	practice_completed: { improved: boolean; first: boolean };
	race_started: Record<string, never>;
	race_finished: { won: boolean; margin_wpm: number };
	code_completed: { language: string; wpm: number; accuracy: number };
	switch_started: { layout: string; translate: boolean };
	switch_lesson_completed: { layout: string; day: number; wpm: number; accuracy: number };
	language_completed: {
		language: string;
		passage: string;
		accents_optional: boolean;
		accents_exact: number;
		accents_total: number;
	};
	rhythm_started: { baseline_ms: number };
	rhythm_completed: {
		blocks: number;
		steadiness_ease: number | null;
		steadiness_push: number | null;
	};
}

export type EventName = keyof AnalyticsEvents;

export interface AnalyticsClient {
	capture(event: string, properties: object): void;
}

/**
 * Records events, holding them until the client has loaded so nothing captured
 * early (such as `test_started`) is lost. With no client, events are dropped.
 */
export function createAnalytics(load: (() => Promise<AnalyticsClient>) | null) {
	let client: AnalyticsClient | null = null;
	let queue: [string, object][] | null = load ? [] : null;

	load?.()
		.then((loaded) => {
			client = loaded;
			for (const [event, properties] of queue ?? []) loaded.capture(event, properties);
		})
		.catch(() => {
			// Analytics must never break the app; give up quietly.
		})
		.finally(() => (queue = null));

	return function track<E extends EventName>(event: E, properties: AnalyticsEvents[E]): void {
		if (client) client.capture(event, properties);
		else queue?.push([event, properties]);
	};
}
