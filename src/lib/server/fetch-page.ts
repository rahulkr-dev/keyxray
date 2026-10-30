/**
 * Fetching a web page on a visitor's behalf, for importing it as a text. The browser
 * can't fetch other sites itself (CORS), so the server does, within strict limits:
 * public http(s) addresses only, a few redirects, a size cap and a timeout.
 */

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;
const ACCEPTED_TYPES = /^(text\/html|application\/xhtml\+xml|text\/plain)\b/i;

export type PageResult =
	| { ok: true; url: string; contentType: string; body: string }
	| { ok: false; status: number; message: string };

/** IPv4 ranges that aren't on the public internet: loopback, private, link-local and the like. */
const PRIVATE_V4 = [
	[0, 8],
	[10, 8],
	[100, 64, 10],
	[127, 8],
	[169, 254, 16],
	[172, 16, 12],
	[192, 168, 16],
	[198, 18, 15],
	[224, 4],
	[240, 4]
] as const;

function isPrivateV4(host: string): boolean {
	const octets = host.split('.').map(Number);
	if (octets.length !== 4 || octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) {
		return false;
	}
	const address = octets.reduce((n, o) => n * 256 + o, 0);
	return PRIVATE_V4.some((range) => {
		const bits = range.length === 2 ? range[1] : range[2];
		const base = range.length === 2 ? range[0] * 2 ** 24 : range[0] * 2 ** 24 + range[1] * 2 ** 16;
		const size = 2 ** (32 - bits);
		return address >= base && address < base + size;
	});
}

/** Hosts that point inside a network rather than at a public site. */
function isInternalHost(hostname: string): boolean {
	const host = hostname
		.toLowerCase()
		.replace(/^\[|\]$/g, '')
		.replace(/\.$/, '');
	if (!host.includes('.') && !host.includes(':')) return true; // single-label names
	if (/(^|\.)(localhost|local|internal|intranet|home|lan)$/.test(host)) return true;
	if (isPrivateV4(host)) return true;
	if (host.includes(':')) {
		// IPv6: only ordinary global addresses are allowed.
		if (host === '::1' || host === '::') return true;
		if (/^(fc|fd|fe8|fe9|fea|feb)/.test(host)) return true;
		// IPv4-mapped addresses, which URL parsing writes in hex (::ffff:7f00:1).
		const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
		if (mapped) {
			const [high, low] = [parseInt(mapped[1], 16), parseInt(mapped[2], 16)];
			return isPrivateV4([high >> 8, high & 255, low >> 8, low & 255].join('.'));
		}
	}
	return false;
}

/** The URL to fetch, or why it can't be. */
export function checkPageUrl(raw: string): URL | string {
	let url: URL;
	try {
		url = new URL(raw.trim());
	} catch {
		return 'That doesn’t look like a web address.';
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		return 'Only http and https addresses can be imported.';
	}
	if (url.username || url.password)
		return 'Addresses with a username or password aren’t supported.';
	if (url.port && url.port !== '80' && url.port !== '443') {
		return 'Only addresses on the standard ports can be imported.';
	}
	if (isInternalHost(url.hostname)) return 'Only public web pages can be imported.';
	return url;
}

/** Reads at most `limit` bytes of a response body, or `null` if it is longer. */
async function readLimited(response: Response, limit: number): Promise<string | null> {
	const reader = response.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > limit) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(bytes);
}

/** Fetches a public page, checking every redirect against the same rules. */
export async function fetchPage(raw: string, fetcher: typeof fetch = fetch): Promise<PageResult> {
	let target = checkPageUrl(raw);
	for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
		if (typeof target === 'string') return { ok: false, status: 400, message: target };

		let response: Response;
		try {
			response = await fetcher(target, {
				redirect: 'manual',
				signal: AbortSignal.timeout(TIMEOUT_MS),
				headers: { accept: 'text/html,application/xhtml+xml,text/plain;q=0.9' }
			});
		} catch {
			return { ok: false, status: 502, message: 'That page couldn’t be reached.' };
		}

		const location = response.headers.get('location');
		if (response.status >= 300 && response.status < 400 && location) {
			target = checkPageUrl(new URL(location, target).href);
			continue;
		}
		if (!response.ok) {
			return {
				ok: false,
				status: 502,
				message: `That page answered with an error (${response.status}).`
			};
		}
		const contentType = response.headers.get('content-type') ?? '';
		if (!ACCEPTED_TYPES.test(contentType)) {
			return { ok: false, status: 415, message: 'That address isn’t a web page or plain text.' };
		}
		const body = await readLimited(response, MAX_BYTES);
		if (body === null)
			return { ok: false, status: 413, message: 'That page is too large to import.' };
		return { ok: true, url: target.href, contentType, body };
	}
	return { ok: false, status: 508, message: 'That address redirects too many times.' };
}
