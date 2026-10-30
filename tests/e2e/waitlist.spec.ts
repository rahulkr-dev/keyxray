import { expect, test } from '@playwright/test';

// The preview server runs without Supabase settings, so the production build must
// say sign-ups aren't open rather than pretend to save the address.

test('the sign-up form reports that sign-ups are closed when unconfigured', async ({ page }) => {
	await page.goto('/waitlist');
	await page.getByLabel('Email address').fill('reader@example.com');
	await page.getByRole('button', { name: 'Notify me' }).click();

	await expect(page.getByRole('alert')).toHaveText(/Sign-ups aren’t open yet/);
	await expect(page).toHaveURL(/\/waitlist$/);
});

test('the sign-up form works without JavaScript', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await page.goto('/waitlist');
	await page.getByLabel('Email address').fill('no-js@example.com');
	await page.getByRole('button', { name: 'Notify me' }).click();

	await expect(page.getByRole('alert')).toHaveText(/Sign-ups aren’t open yet/);
	await context.close();
});
