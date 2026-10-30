import { fail } from '@sveltejs/kit';
import { dev } from '$app/env';
import { SUPABASE_KEY, SUPABASE_URL } from '$app/env/private';
import { joinWaitlist, normalizeEmail, normalizeSource } from '#lib/server/waitlist.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, fetch }) => {
		const form = await request.formData();

		// People never see this field; bots that fill in every input do. Pretend it worked.
		if (form.get('website')) return { status: 'joined' as const };

		const email = normalizeEmail(form.get('email'));
		if (!email) {
			return fail(400, {
				status: 'invalid' as const,
				message: 'Please enter a valid email address.'
			});
		}
		const source = normalizeSource(form.get('source'));

		if (!SUPABASE_URL || !SUPABASE_KEY) {
			if (dev) {
				console.info(
					`[waitlist] Supabase isn't configured; a sign-up from "${source}" was not saved.`
				);
				return { status: 'joined' as const };
			}
			return fail(503, {
				status: 'unavailable' as const,
				message: 'Sign-ups aren’t open yet. Please check back soon.'
			});
		}

		const outcome = await joinWaitlist(
			email,
			source,
			{ url: SUPABASE_URL, key: SUPABASE_KEY },
			fetch
		);
		if (outcome.ok) return { status: outcome.status };
		const hint =
			outcome.detail?.includes('PGRST205') || outcome.detail?.includes('42501')
				? ' Has supabase/migrations/0001_waitlist.sql been run on this project?'
				: '';
		console.error(
			`[waitlist] Supabase insert failed for a sign-up from "${source}": ${outcome.detail}.${hint}`
		);
		return fail(502, { status: outcome.status, message: outcome.message });
	}
};
