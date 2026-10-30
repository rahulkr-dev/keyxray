import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { localDb } from './db';
import { deleteText, loadText, loadTexts, saveText } from './texts';

const story = { number: 1, slug: 'one', title: 'One', parts: [{ paragraphs: ['Hi.'], words: 1 }] };

beforeEach(async () => {
	await localDb()!.texts.clear();
});

describe('texts', () => {
	it('saves, lists newest first, loads and deletes texts', async () => {
		const first = await saveText({ title: 'First', origin: { kind: 'paste' }, stories: [story] });
		await new Promise((r) => setTimeout(r, 2));
		const second = await saveText({
			title: 'Second',
			origin: { kind: 'url', url: 'https://example.com/' },
			stories: [story]
		});

		expect((await loadTexts()).map((t) => t.title)).toEqual(['Second', 'First']);
		expect((await loadText(first!.id))?.stories[0].parts[0].paragraphs).toEqual(['Hi.']);

		await deleteText(second!.id);
		expect((await loadTexts()).map((t) => t.title)).toEqual(['First']);
		expect(await loadText('missing')).toBeNull();
	});
});
