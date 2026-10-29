/**
 * Every event the app records, with its properties. These map to the Phase 0 exit
 * criteria in docs/product/roadmap.md. Never put an email address or typed text here.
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
	email_submitted: { source: string; outcome: 'joined' | 'already' | 'unavailable' | 'error' };
	book_viewed: { parts_completed: number };
	part_started: { story: string; part: number; book_part: number };
	part_completed: { story: string; part: number; book_part: number; wpm: number; accuracy: number };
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
