import { unzipSync, strFromU8 } from 'fflate';
import { extractParagraphs } from './html.ts';
import type { RawChapter } from './prepare.ts';

export interface EpubContent {
	title: string;
	chapters: RawChapter[];
}

/** Resolves `href` against the directory of `base`, both paths inside the archive. */
function joinPath(base: string, href: string): string {
	const parts = base.split('/').slice(0, -1);
	for (const segment of decodeURIComponent(href.split('#')[0]).split('/')) {
		if (segment === '..') parts.pop();
		else if (segment && segment !== '.') parts.push(segment);
	}
	return parts.join('/');
}

/**
 * Reads an EPUB's chapters in reading order, each titled by its first heading.
 * Throws if the file isn't a readable EPUB.
 */
export function readEpub(data: Uint8Array): EpubContent {
	const files = unzipSync(data);
	const text = (path: string) => {
		const file = files[path];
		if (!file) throw new Error(`Missing ${path}`);
		return strFromU8(file);
	};
	const parser = new DOMParser();
	const xml = (path: string) => parser.parseFromString(text(path), 'application/xml');

	const opfPath = xml('META-INF/container.xml')
		.querySelector('rootfile')
		?.getAttribute('full-path');
	if (!opfPath) throw new Error('No package document');
	const opf = xml(opfPath);

	const manifest = new Map(
		[...opf.querySelectorAll('manifest > item')].map((item) => [
			item.getAttribute('id'),
			{ href: item.getAttribute('href') ?? '', type: item.getAttribute('media-type') ?? '' }
		])
	);
	const chapters = [...opf.querySelectorAll('spine > itemref')].flatMap((ref, i) => {
		const item = manifest.get(ref.getAttribute('idref'));
		if (!item || !/html/.test(item.type)) return [];
		const doc = parser.parseFromString(text(joinPath(opfPath, item.href)), 'application/xhtml+xml');
		const body = doc.querySelector('body');
		if (!body) return [];
		const heading = body.querySelector('h1, h2, h3')?.textContent?.replace(/\s+/g, ' ').trim();
		return [{ title: heading || `Part ${i + 1}`, paragraphs: extractParagraphs(body) }];
	});

	// The title is `dc:title`; looking it up by local name sidesteps the namespace prefix.
	const title = opf.getElementsByTagNameNS('*', 'title')[0]?.textContent?.trim();
	return { title: title || 'Untitled book', chapters };
}
