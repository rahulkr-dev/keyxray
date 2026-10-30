import { expect, test } from '@playwright/test';
import { completeTest } from './helpers';

test('progress is empty before any test', async ({ page }) => {
	await page.goto('/progress');

	await expect(page.getByRole('heading', { name: 'Nothing to show yet' })).toBeVisible();
});

test('a finished test shows up on the progress chart and its table', async ({ page }) => {
	await completeTest(page);
	await page.getByRole('link', { name: 'Progress' }).click();

	await expect(page.getByRole('heading', { name: 'Your first results are in' })).toBeVisible();
	await page.getByRole('group', { name: /Words per minute by day/ }).focus();
	await expect(page.locator('.tooltip')).toContainText('wpm');

	await page.getByText('Show as a table').click();
	await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
});
