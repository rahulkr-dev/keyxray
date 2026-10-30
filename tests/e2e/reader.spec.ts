import { expect, test } from '@playwright/test';
import { completePart, seededSession, seedSessions } from './helpers';

const SHERLOCK = '/read/adventures-of-sherlock-holmes';

test('reading a part saves progress and Enter continues', async ({ page }) => {
	await page.goto(SHERLOCK);
	await page.getByRole('link', { name: 'Start reading' }).click();
	await expect(page).toHaveURL(/\/a-scandal-in-bohemia\/1$/);

	await completePart(page);
	await expect(page.getByText('Up next: part 2')).toBeVisible();

	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/a-scandal-in-bohemia\/2$/);
	await expect(page.locator('.char.correct')).toHaveCount(0);

	await page.goto(SHERLOCK);
	await expect(page.getByRole('link', { name: 'Continue reading' })).toBeVisible();
	await expect(page.getByText('1 of 382 parts typed')).toBeVisible();

	await page.goto('/read');
	await expect(
		page.getByRole('link', { name: 'Continue The Adventures of Sherlock Holmes' })
	).toBeVisible();
});

test('the library lists ten books, each with its own contents', async ({ page }) => {
	await page.goto('/read');
	await expect(page.getByRole('heading', { name: 'All books' })).toBeVisible();
	await expect(page.locator('main section ul.grid > li')).toHaveCount(10);
	await expect(page.getByText('Books you type to the end are shelved here.')).toBeVisible();

	await page.getByRole('link', { name: /^Treasure Island/ }).click();
	await expect(page).toHaveURL(/\/read\/treasure-island$/);
	await page.getByRole('link', { name: 'Start reading' }).click();
	await expect(page).toHaveURL(
		/\/read\/treasure-island\/the-old-sea-dog-at-the-admiral-benbow\/1$/
	);
	await expect(
		page.getByRole('heading', { name: 'The Old Sea-dog at the Admiral Benbow' })
	).toBeVisible();
});

test('links from before the library redirect to the book', async ({ page }) => {
	await page.goto('/read/a-scandal-in-bohemia/3');

	await expect(page).toHaveURL(new RegExp(`${SHERLOCK}/a-scandal-in-bohemia/3$`));
});

test('a part or book that does not exist is a 404', async ({ page }) => {
	for (const path of [
		`${SHERLOCK}/a-scandal-in-bohemia/999`,
		'/read/no-such-book',
		'/read/nope/1'
	]) {
		const response = await page.goto(path);
		expect(response?.status(), path).toBe(404);
	}
	await expect(page.getByRole('link', { name: /typing test/i }).first()).toBeVisible();
});

test('a book’s contents point out chapters good for your weak pairs', async ({ page }) => {
	await page.goto('/progress');
	await expect(page.getByText('Nothing to show yet')).toBeVisible();
	await seedSessions(page, [seededSession(1, 60, { slowPairs: ['ou'] })]);
	await page.goto('/read/treasure-island');

	await expect(page.getByText('Good practice for').first()).toBeVisible();
	await expect(page.locator('li code', { hasText: 'ou' }).first()).toBeVisible();
});
