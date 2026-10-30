import { expect, test } from '@playwright/test';
import { completePart } from './helpers';

const PARAGRAPH =
	'Typing your own words is a good way to practise. It keeps the text interesting and real.';

test('a pasted text can be typed like a book and removed', async ({ page }) => {
	await page.goto('/read');
	await page.getByRole('link', { name: 'Add your own text' }).click();

	await page.getByLabel(/^Title/).fill('My notes');
	await page.getByLabel('Text').fill(`${PARAGRAPH}\n\n${PARAGRAPH}\n\n${PARAGRAPH}`);
	await page.getByRole('button', { name: 'Add text' }).click();

	await expect(page.getByRole('heading', { name: 'My notes' })).toBeVisible();
	await page.getByRole('link', { name: 'Start typing' }).click();
	await completePart(page);

	await page.goto('/texts');
	await expect(page.getByText('1 of 1 parts typed')).toBeVisible();
	await page.getByRole('button', { name: 'Remove My notes' }).click();
	await expect(page.getByText('My notes')).toHaveCount(0);
});
