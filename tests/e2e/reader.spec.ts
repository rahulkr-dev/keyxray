import { expect, test } from '@playwright/test';
import { completePart } from './helpers';

test('reading a part saves progress and Enter continues', async ({ page }) => {
	await page.goto('/read');
	await page.getByRole('link', { name: 'Start reading' }).click();
	await expect(page).toHaveURL(/\/read\/a-scandal-in-bohemia\/1$/);

	await completePart(page);
	await expect(page.getByText('Up next: part 2')).toBeVisible();

	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/read\/a-scandal-in-bohemia\/2$/);
	await expect(page.locator('.char.correct')).toHaveCount(0);

	await page.goto('/read');
	await expect(page.getByRole('link', { name: 'Continue reading' })).toBeVisible();
	await expect(page.getByText('1 of 382 parts typed')).toBeVisible();
});

test('a part that does not exist is a 404', async ({ page }) => {
	const response = await page.goto('/read/a-scandal-in-bohemia/999');

	expect(response?.status()).toBe(404);
	await expect(page.getByRole('link', { name: /typing test/i }).first()).toBeVisible();
});
