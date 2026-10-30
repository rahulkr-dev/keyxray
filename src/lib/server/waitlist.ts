/** Where on the site someone joined from, for comparing which prompt works. */
export const WAITLIST_SOURCES = ['xray', 'read', 'waitlist-page'] as const;
export type WaitlistSource = (typeof WAITLIST_SOURCES)[number];

export type JoinOutcome =
	| { ok: true; status: 'joined' | 'already' }
	| {
			ok: false;
			status: 'invalid' | 'unavailable' | 'error';
			message: string;
			/** For server logs: Supabase's status, error code and message, never the submitted row. */
			detail?: string;
	  };

export interface SupabaseConfig {
	url: string;
	/**
	 * The project's publishable key (`sb_publishable_…`, or a legacy anon key); the table's
	 * row-level security allows inserts only.
	 */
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
		// Publishable keys aren't JWTs, so they go on `apikey` only; `Authorization: Bearer`
		// is for a signed-in user's token. Without one, Supabase runs the request as `anon`.
		headers: {
			apikey: config.key,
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
		message: 'Something went wrong saving your email. Please try again.',
		detail: await describeFailure(response)
	};
}

/**
 * Supabase errors carry `code`, `message`, `details` and `hint`. Only `code` and
 * `message` are kept: `details` can repeat the rejected row, including the email.
 */
async function describeFailure(response: Response): Promise<string> {
	try {
		const { code, message } = (await response.json()) as { code?: string; message?: string };
		return [`HTTP ${response.status}`, code, message].filter(Boolean).join(' ');
	} catch {
		return `HTTP ${response.status}`;
	}
}
