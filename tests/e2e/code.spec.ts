import { expect, test } from '@playwright/test';
import { shownText, storedSessions } from './helpers';

/** What a person types for the code shown: Enter at each ↵, and no indentation. */
const keystrokesFor = (shown: string) => shown.replaceAll('↵', '\n').replace(/\n[ \t]+/g, '\n');

test('code is typed line by line, with indentation skipped', async ({ page }) => {
	await page.goto('/code');
	await shownText(page); // the page is live once the typing surface has focus
	await page.getByRole('button', { name: 'Python', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Python', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	const shown = await shownText(page);
	await page.keyboard.type(keystrokesFor(shown));

	await expect(page.getByRole('heading', { name: /wpm at 100% accuracy/ })).toBeVisible();
	await expect(page.locator('.char.auto').first()).toBeVisible();

	const [session] = await storedSessions(page);
	expect(session.mode).toBe('code');
});

test('your own code can be pasted and typed', async ({ page }) => {
	await page.goto('/code');
	await shownText(page);
	await page.getByText('Type your own code').click();
	await page.getByLabel('Your code').fill('fn main() {\n    println!("hi");\n}\n');
	await page.getByRole('button', { name: 'Type this' }).click();

	await expect(page.getByText('Your own code.')).toBeVisible();
	await page.keyboard.type(keystrokesFor(await shownText(page)));
	await expect(page.getByRole('button', { name: 'Type it again' })).toBeVisible();
});
