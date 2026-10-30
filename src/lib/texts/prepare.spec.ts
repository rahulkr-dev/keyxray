import { describe, expect, it } from 'vitest';
import { chaptersFromPlainText, prepareChapters } from './prepare';

const sentence = 'This is a sentence of about ten words for the test. ';

describe('chaptersFromPlainText', () => {
	it('splits paragraphs at blank lines', () => {
		const [chapter] = chaptersFromPlainText('One\nstill one.\n\nTwo.\r\n\r\nThree.', 'Notes');

		expect(chapter).toEqual({ title: 'Notes', paragraphs: ['One\nstill one.', 'Two.', 'Three.'] });
	});

	it('falls back to line breaks when there are no blank lines', () => {
		expect(chaptersFromPlainText('One.\nTwo.', 'Notes')[0].paragraphs).toEqual(['One.', 'Two.']);
	});
});

describe('prepareChapters', () => {
	it('cleans text for typing and splits it into parts', () => {
		const [story] = prepareChapters([
			{ title: 'Café “Notes”', paragraphs: [`${sentence.repeat(4)}→ ✓ done.`] }
		]);

		expect(story).toMatchObject({ number: 1, slug: 'cafe-notes', title: 'Cafe "Notes"' });
		expect(story.parts[0].paragraphs[0]).toMatch(/ done\.$/);
		expect(story.parts[0].paragraphs[0]).not.toMatch(/[→✓]/);
	});

	it('skips near-empty chapters and keeps slugs unique', () => {
		const stories = prepareChapters([
			{ title: 'Cover', paragraphs: ['Title page'] },
			{ title: 'Chapter', paragraphs: [sentence.repeat(4)] },
			{ title: 'Chapter', paragraphs: [sentence.repeat(4)] },
			{ title: '', paragraphs: [sentence.repeat(4)] }
		]);

		expect(stories.map((s) => [s.number, s.slug, s.title])).toEqual([
			[1, 'chapter', 'Chapter'],
			[2, 'chapter-2', 'Chapter'],
			[3, 'part-3', 'Part 3']
		]);
	});
});
