import { defineEnvVars } from '@sveltejs/kit/env';

/** Unset or empty means the integration is switched off. */
const optional = (value: string | undefined) => value || undefined;

/** See docs/engineering/setup.md for how to obtain each value. */
export const variables = defineEnvVars({
	POSTHOG_KEY: {
		public: true,
		schema: optional,
		description: 'PostHog project API key. Without it, analytics are switched off.'
	},
	POSTHOG_HOST: {
		public: true,
		schema: (value) => value || 'https://us.i.posthog.com',
		description: 'PostHog ingestion host; use https://eu.i.posthog.com for an EU project.'
	}
});
