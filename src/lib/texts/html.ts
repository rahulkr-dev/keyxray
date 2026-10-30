// Pulling readable prose out of HTML, for e-book chapters and web pages. Runs in the
// browser, which provides the DOM parser.

const BLOCKS = 'p, li, blockquote, pre, dd';
/** Page furniture whose text isn't part of what the author wrote. */
const SKIP = 'nav, header, footer, aside, form, figure, script, style, noscript, button';

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The text of each block of prose under `root`, in order, skipping navigation and the like. */
export function extractParagraphs(root: Element): string[] {
	const blocks = [...root.querySelectorAll(BLOCKS)].filter(
		// A list item holding paragraphs is read through those paragraphs instead.
		(el) => !el.closest(SKIP) && !el.parentElement?.closest(BLOCKS) && !el.querySelector(BLOCKS)
	);
	const paragraphs = blocks.map((el) => clean(el.textContent ?? '')).filter(Boolean);
	if (paragraphs.length) return paragraphs;

	// No block markup at all: fall back to the text, split at blank lines.
	const text = (root as HTMLElement).innerText ?? root.textContent ?? '';
	return text
		.split(/\n\s*\n/)
		.map(clean)
		.filter(Boolean);
}

/**
 * The part of a web page that holds its article: an `<article>` or `<main>` if there
 * is one, otherwise the element with the most paragraph text directly inside it.
 */
export function readableRoot(doc: Document): Element {
	const marked = doc.querySelector('article, main, [role="main"]');
	if (marked) return marked;

	let best: Element = doc.body;
	let bestLength = 0;
	for (const el of doc.body.querySelectorAll('div, section, td')) {
		const length = [...el.children]
			.filter((child) => child.tagName === 'P')
			.reduce((sum, p) => sum + (p.textContent?.length ?? 0), 0);
		if (length > bestLength) [best, bestLength] = [el, length];
	}
	return best;
}

/** A page's title, preferring the one it gives for sharing over the browser tab's. */
export function pageTitle(doc: Document): string {
	const shared = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
	return clean(shared || doc.querySelector('h1')?.textContent || doc.title || '');
}
