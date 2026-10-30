import { expect, test } from '@playwright/test';
import { completeTest, shownText, storedSessions } from './helpers';

test('practice asks for an X-Ray before there is any typing to plan from', async ({ page }) => {
	await page.goto('/practice');

	await expect(page.getByRole('heading', { name: 'Take the X-Ray first' })).toBeVisible();
});

test('a full practice runs warm-up, drill, passage and check', async ({ page }) => {
	test.slow();
	await completeTest(page);
	await page.getByRole('link', { name: 'Start today’s practice' }).click();

	await expect(page.getByRole('button', { name: 'Start' })).toBeFocused();
	await page.keyboard.press('Enter');

	for (const step of ['Warm-up', 'Drill', 'Passage']) {
		await expect(page.getByText(`· ${step}`)).toBeVisible();
		await page.keyboard.type(await shownText(page));
		await expect(page.getByText(`${step} done`)).toBeVisible();
		await page.keyboard.press('Enter');
	}

	await expect(page.getByText('· Check')).toBeVisible();
	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Practice complete')).toBeVisible();

	const modes = (await storedSessions(page)).map((s) => s.mode);
	expect(modes.sort()).toEqual(['drill', 'reading', 'test', 'test', 'warmup']);

	// The passage counts as reading the book.
	await page.goto('/read/adventures-of-sherlock-holmes');
	await expect(page.getByText('1 of 382 parts typed')).toBeVisible();
});
