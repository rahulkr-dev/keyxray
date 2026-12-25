import { expect, test, type Page } from '@playwright/test';
import { shownText } from './helpers';

/** Chooses French, trying again if the first click came before the page was live. */
async function chooseFrench(page: Page): Promise<void> {
	await expect(async () => {
		await page.getByRole('button', { name: 'Français' }).click();
		await expect(page.getByRole('cell', { name: 'ç', exact: true })).toBeVisible({ timeout: 500 });
	}).toPass();
}

test('a French passage translates the word being typed and counts accents', async ({ page }) => {
	await page.goto('/languages');
	await chooseFrench(page);
	await page.getByRole('button', { name: /Au marché/ }).click();

	const text = await shownText(page);
	await page.keyboard.type('Le ');
	await expect(page.getByText('· Saturday')).toBeVisible();

	await page.keyboard.type(text.slice(3));
	await expect(page.getByText(/You typed (\d+) of \1 accented letters/)).toBeVisible();
});

test('with accents optional, plain letters count as correct', async ({ page }) => {
	await page.goto('/languages');
	await chooseFrench(page);
	await page.getByRole('button', { name: 'Español' }).click();
	await page.getByLabel(/Accents optional/).check();
	await page.getByRole('button', { name: /El tiempo/ }).click();
	await expect(page.getByText('A1 · accents optional')).toBeVisible();

	const plain = (await shownText(page)).normalize('NFD').replace(/\p{M}/gu, '');
	await page.keyboard.type(plain);

	await expect(page.getByRole('heading', { name: /wpm at 100% accuracy/ })).toBeVisible();
	await expect(page.getByText(/You typed 0 of \d+ accented letters/)).toBeVisible();
});
