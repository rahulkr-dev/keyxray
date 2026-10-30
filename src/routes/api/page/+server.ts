import { json } from '@sveltejs/kit';
import { fetchPage } from '#lib/server/fetch-page.ts';
import type { RequestHandler } from './$types';

/**
 * Fetches a public web page for the "add a text" form. Only the site's own pages may
 * ask, so it can't be used as an open proxy from elsewhere on the web.
 */
export const POST: RequestHandler = async ({ request, url }) => {
	if (request.headers.get('origin') !== url.origin) {
		return json({ message: 'Not allowed.' }, { status: 403 });
	}
	let target: unknown;
	try {
		({ url: target } = (await request.json()) as { url?: unknown });
	} catch {
		return json({ message: 'Send the address as JSON.' }, { status: 400 });
	}
	if (typeof target !== 'string') return json({ message: 'No address given.' }, { status: 400 });

	const result = await fetchPage(target);
	return result.ok
		? json({ url: result.url, contentType: result.contentType, body: result.body })
		: json({ message: result.message }, { status: result.status });
};
