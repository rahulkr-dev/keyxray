import { defineEnvVars } from '@sveltejs/kit/env';

/** Unset or empty means the integration is switched off. */
const optional = (value: string | undefined) => value || undefined;

const optionalUrl = (value: string | undefined) => {
	if (!value) return undefined;
	const url = new URL(value); // throws a clear error for a malformed URL
	return url.origin;
};

/** See docs/engineering/setup.md for how to obtain each value. */
export const variables = defineEnvVars({
	SUPABASE_URL: {
		schema: optionalUrl,
		description: 'Supabase project URL. Without it, email sign-ups are switched off.'
	},
	SUPABASE_KEY: {
		schema: optional,
		description:
			'Supabase publishable (anon) key. Row-level security lets it insert into `waitlist` and nothing else.'
	},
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
