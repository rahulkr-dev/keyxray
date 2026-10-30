import { expect, test } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';
import { completePart, shownText } from './helpers';

const PARAGRAPH =
	'Typing your own words is a good way to practise. It keeps the text interesting and real.';

test('a pasted text can be typed like a book and removed', async ({ page }) => {
	await page.goto('/read');
	await page.getByRole('link', { name: 'Add your own text' }).click();

	await page.getByLabel(/^Title/).fill('My notes');
	await page.getByLabel('Text').fill(`${PARAGRAPH}\n\n${PARAGRAPH}\n\n${PARAGRAPH}`);
	await expect(page.getByRole('button', { name: 'Add text' })).toBeEnabled();
	await page.getByRole('button', { name: 'Add text' }).click();

	await expect(page.getByRole('heading', { name: 'My notes' })).toBeVisible();
	await page.getByRole('link', { name: 'Start typing' }).click();
	await completePart(page);

	await page.goto('/texts');
	await expect(page.getByText('1 of 1 parts typed')).toBeVisible();
	await page.getByRole('button', { name: 'Remove My notes' }).click();
	await expect(page.getByText('My notes')).toHaveCount(0);
});

/** A two-chapter EPUB, as an e-book shop would supply one. */
function makeEpub(): Buffer {
	const chapter = (title: string) => `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head>
<body><h1>${title}</h1><p>${PARAGRAPH}</p><p>${PARAGRAPH}</p><p>${PARAGRAPH}</p></body></html>`;
	const files = {
		mimetype: strToU8('application/epub+zip'),
		'META-INF/container.xml': strToU8(`<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`),
		'OEBPS/content.opf': strToU8(`<?xml version="1.0"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>A Small Book</dc:title></metadata>
<manifest>
<item id="one" href="text/one.xhtml" media-type="application/xhtml+xml"/>
<item id="two" href="text/two.xhtml" media-type="application/xhtml+xml"/>
</manifest>
<spine><itemref idref="one"/><itemref idref="two"/></spine>
</package>`),
		'OEBPS/text/one.xhtml': strToU8(chapter('The Beginning')),
		'OEBPS/text/two.xhtml': strToU8(chapter('The End of It'))
	};
	return Buffer.from(zipSync(files));
}

test('an EPUB is added with its title and chapters', async ({ page }) => {
	await page.goto('/texts');
	const file = page.getByLabel('Choose a file');
	await expect(file).toBeEnabled();
	await file.setInputFiles({
		name: 'small-book.epub',
		mimeType: 'application/epub+zip',
		buffer: makeEpub()
	});

	await expect(page.getByRole('heading', { name: 'A Small Book' })).toBeVisible();
	await expect(page.getByRole('link', { name: /The Beginning/ })).toBeVisible();
	await page.getByRole('link', { name: /The End of It/ }).click();
	await expect(page.getByRole('heading', { name: 'The End of It' })).toBeVisible();
	await expect(page.locator('.char').first()).toHaveText('T');
});

test('a web page is imported as its article, without the page furniture', async ({ page }) => {
	const article = `<html><head><title>Tab title</title>
		<meta property="og:title" content="A Good Article"></head>
		<body><nav><p>Home · About · Subscribe</p></nav>
		<article><h1>A Good Article</h1><p>${PARAGRAPH}</p><p>${PARAGRAPH}</p><p>${PARAGRAPH}</p></article>
		<footer><p>Copyright notice</p></footer></body></html>`;
	await page.route('**/api/page', (route) =>
		route.fulfill({
			json: { url: 'https://example.com/article', contentType: 'text/html', body: article }
		})
	);

	await page.goto('/texts');
	await page.getByLabel('Or import a web page').fill('https://example.com/article');
	await expect(page.getByRole('button', { name: 'Import page' })).toBeEnabled();
	await page.getByRole('button', { name: 'Import page' }).click();

	await expect(page.getByRole('heading', { name: 'A Good Article' })).toBeVisible();
	await page.getByRole('link', { name: 'Start typing' }).click();
	const text = await shownText(page);
	expect(text.startsWith('Typing your own words')).toBe(true);
	expect(text).not.toContain('Subscribe');
	expect(text).not.toContain('Copyright');
});

test('pages on private networks are refused', async ({ page }) => {
	await page.goto('/texts');
	await page.getByLabel('Or import a web page').fill('http://localhost/admin');
	await expect(page.getByRole('button', { name: 'Import page' })).toBeEnabled();
	await page.getByRole('button', { name: 'Import page' }).click();

	await expect(page.getByRole('alert')).toHaveText('Only public web pages can be imported.');
});

test('the page fetcher only answers the site’s own pages', async ({ request }) => {
	const response = await request.post('/api/page', {
		headers: { origin: 'https://evil.example' },
		data: { url: 'https://example.com/' }
	});

	expect(response.status()).toBe(403);
});
