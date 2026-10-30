import { expect, test } from '@playwright/test';
import { completeTest } from './helpers';

test('the X-Ray can be saved as a 1200×630 image at 2× resolution', async ({ page }) => {
	await completeTest(page);
	await page.getByRole('button', { name: 'Share my X-Ray' }).click();

	const dialog = page.getByRole('dialog', { name: 'Share your X-Ray' });
	const preview = dialog.getByRole('img');
	await expect(preview).toBeVisible();
	const size = await preview.evaluate(async (img: HTMLImageElement) => {
		await img.decode();
		return [img.naturalWidth, img.naturalHeight];
	});
	expect(size).toEqual([2400, 1260]);

	const download = page.waitForEvent('download');
	await dialog.getByRole('button', { name: 'Save image' }).click();
	expect((await download).suggestedFilename()).toBe('keyboard-x-ray.png');

	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
});
