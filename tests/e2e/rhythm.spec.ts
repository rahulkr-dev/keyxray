import { expect, test } from '@playwright/test';
import { completeTest, shownText, storedSessions } from './helpers';

test('rhythm mode needs typing to set its pace from', async ({ page }) => {
	await page.goto('/rhythm');

	await expect(page.getByRole('heading', { name: 'Take the X-Ray first' })).toBeVisible();
});

test('a rhythm session starts easy and reports on each block', async ({ page }) => {
	test.slow();
	await completeTest(page);
	await page.goto('/practice');
	await page.getByRole('link', { name: /^Rhythm/ }).click();

	await expect(page.getByText('Rhythm · block 1 of 4')).toBeVisible();
	await expect(page.getByText(/Ease: \d+ wpm/)).toBeVisible();

	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Rhythm complete')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Go again' })).toBeVisible();

	const modes = (await storedSessions(page)).map((s) => s.mode).sort();
	expect(modes).toEqual(['rhythm', 'test']);
});
