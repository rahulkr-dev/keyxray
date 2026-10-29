/** Where on the site someone joined from, for comparing which prompt works. */
export const WAITLIST_SOURCES = ['xray', 'read', 'waitlist-page'] as const;
export type WaitlistSource = (typeof WAITLIST_SOURCES)[number];

export type JoinOutcome =
	| { ok: true; status: 'joined' | 'already' }
	| { ok: false; status: 'invalid' | 'unavailable' | 'error'; message: string };

export interface SupabaseConfig {
	url: string;
	/** The project's publishable (anon) key; the table's row-level security allows inserts only. */
	key: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const email = raw.trim().toLowerCase();
	return email.length <= 254 && EMAIL.test(email) ? email : null;
}

export function normalizeSource(raw: unknown): WaitlistSource {
	return WAITLIST_SOURCES.find((s) => s === raw) ?? 'waitlist-page';
}

/** Adds an email to the `waitlist` table through Supabase's REST API. */
export async function joinWaitlist(
	email: string,
	source: WaitlistSource,
	config: SupabaseConfig,
	fetchFn: typeof fetch = fetch
): Promise<JoinOutcome> {
	const response = await fetchFn(`${config.url.replace(/\/$/, '')}/rest/v1/waitlist`, {
		method: 'POST',
		headers: {
			apikey: config.key,
			Authorization: `Bearer ${config.key}`,
			'Content-Type': 'application/json',
			Prefer: 'return=minimal'
		},
		body: JSON.stringify({ email, source })
	});

	if (response.ok) return { ok: true, status: 'joined' };
	// A unique-constraint violation means this email is already on the list.
	if (response.status === 409) return { ok: true, status: 'already' };
	return {
		ok: false,
		status: 'error',
		message: 'Something went wrong saving your email. Please try again.'
	};
}
