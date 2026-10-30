import { describe, expect, it } from 'vitest';
import { joinWaitlist, normalizeEmail, normalizeSource } from './waitlist';

const config = { url: 'https://project.supabase.co/', key: 'publishable-key' };

function fakeFetch(status: number) {
	const calls: { url: string; init: RequestInit }[] = [];
	const fn = (async (url: string, init: RequestInit) => {
		calls.push({ url, init });
		return new Response(null, { status });
	}) as unknown as typeof fetch;
	return { fn, calls };
}

describe('normalizeEmail', () => {
	it('trims and lower-cases a valid address', () => {
		expect(normalizeEmail('  Ada@Example.COM ')).toBe('ada@example.com');
	});

	it('rejects anything that is not a plausible address', () => {
		for (const bad of ['', 'ada', 'ada@', '@example.com', 'a b@example.com', 42, null]) {
			expect(normalizeEmail(bad)).toBeNull();
		}
		expect(normalizeEmail(`${'a'.repeat(250)}@example.com`)).toBeNull();
	});
});

describe('normalizeSource', () => {
	it('keeps known sources and falls back for anything else', () => {
		expect(normalizeSource('xray')).toBe('xray');
		expect(normalizeSource('<script>')).toBe('waitlist-page');
	});
});

describe('joinWaitlist', () => {
	it('inserts the email and source with the publishable key', async () => {
		const { fn, calls } = fakeFetch(201);
		const outcome = await joinWaitlist('ada@example.com', 'xray', config, fn);

		expect(outcome).toEqual({ ok: true, status: 'joined' });
		expect(calls[0].url).toBe('https://project.supabase.co/rest/v1/waitlist');
		expect(calls[0].init.headers).toMatchObject({ apikey: 'publishable-key' });
		// Publishable keys aren't JWTs; Supabase says to keep them off the Authorization header.
		expect(calls[0].init.headers).not.toHaveProperty('Authorization');
		expect(JSON.parse(calls[0].init.body as string)).toEqual({
			email: 'ada@example.com',
			source: 'xray'
		});
	});

	it('treats a duplicate as already on the list', async () => {
		const { fn } = fakeFetch(409);

		expect(await joinWaitlist('ada@example.com', 'xray', config, fn)).toEqual({
			ok: true,
			status: 'already'
		});
	});

	it('reports other failures without leaking details', async () => {
		const { fn } = fakeFetch(500);
		const outcome = await joinWaitlist('ada@example.com', 'xray', config, fn);

		expect(outcome).toMatchObject({ ok: false, status: 'error', detail: 'HTTP 500' });
	});

	it('describes Supabase errors for the logs without repeating the submitted row', async () => {
		const fn = (async () =>
			Response.json(
				{
					code: '23514',
					message: 'new row violates check constraint "waitlist_email_check"',
					details: 'Failing row contains (ada@example.com, xray).',
					hint: null
				},
				{ status: 400 }
			)) as unknown as typeof fetch;
		const outcome = await joinWaitlist('ada@example.com', 'xray', config, fn);

		expect(outcome).toMatchObject({
			detail: 'HTTP 400 23514 new row violates check constraint "waitlist_email_check"'
		});
		expect(JSON.stringify(outcome)).not.toContain('ada@example.com');
	});
});
