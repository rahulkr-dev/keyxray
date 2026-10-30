import { browser, dev } from '$app/env';
import { POSTHOG_HOST, POSTHOG_KEY } from '$app/env/public';
import { createAnalytics, type AnalyticsClient } from './events.ts';

export type { AnalyticsEvents } from './events.ts';

/** PostHog's library is only downloaded when a key is configured. */
async function loadPostHog(key: string): Promise<AnalyticsClient> {
	const { default: posthog } = await import('posthog-js');
	posthog.init(key, {
		api_host: POSTHOG_HOST,
		// No cookies or stored identifiers, so no consent banner is needed. This also
		// means visits on different days can't be linked; see docs/engineering/setup.md.
		cookieless_mode: 'always',
		person_profiles: 'identified_only',
		capture_pageview: 'history_change',
		// Only the events in events.ts, plus page views. These extras can be switched on in
		// the PostHog project's settings; turning them off here keeps the site's choice.
		autocapture: false,
		capture_dead_clicks: false,
		capture_heatmaps: false,
		capture_performance: false,
		capture_exceptions: false,
		disable_session_recording: true,
		disable_surveys: true,
		disable_product_tours: true,
		disable_conversations: true
	});
	return posthog;
}

function loader(): (() => Promise<AnalyticsClient>) | null {
	if (!browser) return null;
	const key = POSTHOG_KEY;
	if (key) return () => loadPostHog(key);
	// Unconfigured in development: show events in the console so they can be checked.
	if (dev)
		return async () => ({ capture: (event, props) => console.debug('[analytics]', event, props) });
	return null;
}

export const track = createAnalytics(loader());
