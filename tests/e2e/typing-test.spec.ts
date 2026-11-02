import { expect, test } from '@playwright/test';
import { completeTest, shownText, storedSessions } from './helpers';

test('typing marks characters as correct or wrong', async ({ page }) => {
	await page.goto('/');
	const text = await shownText(page);

	await page.keyboard.type(text.slice(0, 3));
	await page.keyboard.type(text[3] === 'x' ? 'y' : 'x');

	await expect(page.locator('.char.correct')).toHaveCount(3);
	await expect(page.locator('.char.error')).toHaveCount(1);
});

test('characters from input events count, as on-screen keyboards send them', async ({ page }) => {
	await page.goto('/');
	const firstWord = (await shownText(page)).split(' ')[0];

	// insertText fires `input` without key events, like a phone keyboard or an IME.
	await page.keyboard.insertText(firstWord);

	await expect(page.locator('.char.correct')).toHaveCount(firstWord.length);
});

test('a dead key waits for the character it composes', async ({ page }) => {
	await page.goto('/');
	const first = (await shownText(page))[0];
	const input = page.getByRole('textbox', { name: 'Typing test' });

	// Synthetic events, as browsers send them for a dead key or an IME: the dead key's own
	// keydown produces nothing, and the finished character arrives with compositionend.
	await input.evaluate((el, char) => {
		const key = (key: string, isComposing = false) =>
			el.dispatchEvent(
				new KeyboardEvent('keydown', { key, code: 'BracketLeft', isComposing, bubbles: true })
			);
		key('Dead');
		el.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }));
		key('Process', true);
		el.dispatchEvent(new CompositionEvent('compositionend', { data: char }));
	}, first);

	await expect(page.locator('.char.correct')).toHaveCount(1);
	await expect(page.locator('.char.error')).toHaveCount(0);
});

test('Tab gives new words during the test', async ({ page }) => {
	await page.goto('/');
	const before = await shownText(page);
	await page.keyboard.type(before.slice(0, 4));

	await page.keyboard.press('Tab');

	await expect(page.locator('.char.correct')).toHaveCount(0);
	expect(await shownText(page)).not.toBe(before);
});

test('finishing the test shows the X-Ray with its finding focused', async ({ page }) => {
	await completeTest(page);

	await expect(page.locator('article h1')).toBeFocused();
	await expect(page.getByRole('group', { name: 'Keyboard heatmap' })).toBeVisible();
	await expect(page.getByText('detected from your typing', { exact: false })).toBeVisible();

	await page.getByRole('button', { name: 'Accuracy' }).click();
	await expect(page.getByRole('button', { name: 'Accuracy' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	await page.getByText('Show as a table').click();
	await expect(page.getByRole('table').locator('tbody tr').first()).toBeVisible();
});

test('a finished test is saved locally with its keystroke log', async ({ page }) => {
	await completeTest(page);

	await expect.poll(async () => (await storedSessions(page)).length).toBe(1);
	const [session] = await storedSessions(page);
	expect(session.mode).toBe('test');
	expect(session.synced).toBe(0);
	expect(session.log.length).toBeGreaterThan(100);
});

test('Enter starts a new test from the results, Tab moves through them', async ({ page }) => {
	await completeTest(page);

	await page.keyboard.press('Tab');
	await expect(page.getByRole('link', { name: /^Start today’s practice/ })).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.getByRole('button', { name: 'Share my X-Ray' })).toBeFocused();

	await page.locator('article h1').focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.char').first()).toBeVisible();
	await expect(page.locator('article')).toHaveCount(0);
});
