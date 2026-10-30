import { expect, test } from '@playwright/test';
import { completeTest, shownText, storedSessions } from './helpers';

test('racing needs a test to race against', async ({ page }) => {
	await page.goto('/race');

	await expect(page.getByRole('heading', { name: 'There’s no best to race yet' })).toBeVisible();
});

test('a race replays your best as a ghost on the same words', async ({ page }) => {
	await completeTest(page);

	await page.goto('/');
	await page.getByRole('link', { name: 'Race your best' }).click();
	await expect(page.getByText('Its caret is the faint one.')).toBeVisible();

	const text = await shownText(page);
	await page.keyboard.type(text.slice(0, 20));
	await expect(page.locator('.caret.ghost')).toBeVisible();

	await page.keyboard.type(text.slice(20));
	await expect(page.getByRole('heading', { name: /ghost/ })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Race again' })).toBeVisible();

	const modes = (await storedSessions(page)).map((s) => s.mode).sort();
	expect(modes).toEqual(['race', 'test']);
});
