import { describe, expect, it, vi } from 'vitest';
import { checkPageUrl, fetchPage } from './fetch-page';

describe('checkPageUrl', () => {
	it('accepts public http and https pages', () => {
		expect(checkPageUrl('https://example.com/story')).toBeInstanceOf(URL);
		expect(checkPageUrl(' http://93.184.216.34/ ')).toBeInstanceOf(URL);
	});

	it.each([
		'not a url',
		'ftp://example.com/file',
		'file:///etc/passwd',
		'https://user:pass@example.com/',
		'https://example.com:8080/',
		'http://localhost/',
		'http://printer/',
		'http://router.local/',
		'http://app.internal/',
		'http://127.0.0.1/',
		'http://10.1.2.3/',
		'http://172.20.0.1/',
		'http://192.168.1.1/',
		'http://169.254.169.254/latest/meta-data',
		'http://[::1]/',
		'http://[fd00::1]/',
		'http://[::ffff:127.0.0.1]/'
	])('refuses %s', (url) => {
		expect(typeof checkPageUrl(url)).toBe('string');
	});
});

const page = (body: string, init: ResponseInit = {}) =>
	new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' }, ...init });

describe('fetchPage', () => {
	it('returns a page’s HTML', async () => {
		const fetcher = vi.fn(async () => page('<p>Hello</p>'));

		expect(await fetchPage('https://example.com/', fetcher)).toEqual({
			ok: true,
			url: 'https://example.com/',
			contentType: 'text/html; charset=utf-8',
			body: '<p>Hello</p>'
		});
	});

	it('follows redirects but checks each one', async () => {
		const fetcher = vi.fn(async (url: URL | RequestInfo) =>
			String(url).includes('start')
				? new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/admin' } })
				: page('secret')
		);

		expect(await fetchPage('https://example.com/start', fetcher)).toMatchObject({
			ok: false,
			status: 400
		});
		expect(fetcher).toHaveBeenCalledTimes(1);
	});

	it('refuses things that aren’t pages, and pages that are too large', async () => {
		const image = vi.fn(
			async () => new Response('x', { headers: { 'content-type': 'image/png' } })
		);
		const huge = vi.fn(async () => page('x'.repeat(3 * 1024 * 1024)));

		expect(await fetchPage('https://example.com/a.png', image)).toMatchObject({ status: 415 });
		expect(await fetchPage('https://example.com/huge', huge)).toMatchObject({ status: 413 });
	});

	it('reports pages that can’t be reached', async () => {
		const failing = vi.fn(async () => {
			throw new TypeError('network');
		});

		expect(await fetchPage('https://example.com/', failing)).toMatchObject({
			ok: false,
			status: 502
		});
	});
});
