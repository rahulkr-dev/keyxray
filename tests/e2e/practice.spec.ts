import { expect, test } from '@playwright/test';
import { completePart, completeTest, shownText, storedSessions } from './helpers';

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
		// With no book in progress, the passage is picked for the typist's weak pairs.
		if (step === 'Passage') await expect(page.getByText('Picked for your')).toBeVisible();
		await page.keyboard.type(await shownText(page));
		await expect(page.getByText(`${step} done`)).toBeVisible();
		await page.keyboard.press('Enter');
	}

	await expect(page.getByText('· Check')).toBeVisible();
	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Practice complete')).toBeVisible();

	const sessions = await storedSessions(page);
	expect(sessions.map((s) => s.mode).sort()).toEqual([
		'drill',
		'reading',
		'test',
		'test',
		'warmup'
	]);

	// A passage picked from across the library doesn't move any bookmark.
	await page.goto('/read');
	await expect(page.getByText('Books you type to the end are shelved here.')).toBeVisible();
	await expect(page.getByRole('link', { name: /^Continue / })).toHaveCount(0);
});

test('practice carries on with the book being read', async ({ page }) => {
	test.slow();
	await completeTest(page);
	await page.goto('/read/treasure-island');
	await page.getByRole('link', { name: 'Start reading' }).click();
	await completePart(page);

	await page.goto('/practice');
	await page.getByRole('button', { name: 'Start' }).click();
	await page.keyboard.type(await shownText(page));
	await page.keyboard.press('Enter');
	await page.keyboard.type(await shownText(page));
	await page.keyboard.press('Enter');

	await expect(
		page.getByText('Treasure Island, The Old Sea-dog at the Admiral Benbow, part 2')
	).toBeVisible();
	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Passage done')).toBeVisible();

	// The passage counts as reading the book.
	await page.goto('/read/treasure-island');
	await expect(page.getByText('2 of 246 parts typed')).toBeVisible();
});
