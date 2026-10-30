import { expect, test } from '@playwright/test';
import { seededSession, seedSessions, shownText } from './helpers';

test('a plateau switches practice to accuracy-first drills', async ({ page }) => {
	await page.goto('/progress');
	await expect(page.getByText('Nothing to show yet')).toBeVisible();

	// Four weeks at a flat 60 wpm, with a week and more of targeted drills.
	const tests = [1, 3, 5, 7, 9, 16, 18, 20, 22, 24].map((daysAgo) => seededSession(daysAgo, 60));
	const drills = [10, 6, 2].map((daysAgo) =>
		seededSession(daysAgo, 55, {
			mode: 'drill',
			source: { kind: 'practice', step: 'drill', targets: ['th'], protocol: 'targeted' }
		})
	);
	await seedSessions(page, [...tests, ...drills]);

	await page.reload();
	await expect(page.getByText('Your speed has held at about 60 wpm for two weeks')).toBeVisible();

	await page.goto('/practice');
	await expect(page.getByText('so the drill is trying a new approach')).toBeVisible();
	await page.getByRole('button', { name: 'Start' }).click();
	await page.keyboard.type(await shownText(page));
	await page.keyboard.press('Enter');

	await expect(page.getByText(/^Accuracy first/)).toBeVisible();
	const first = (await shownText(page))[0];
	await page.keyboard.type(first === 'z' ? 'q' : 'z');
	await expect(page.locator('.char.error')).toHaveCount(1);
	await page.keyboard.type(first);
	await expect(page.locator('.char.corrected')).toHaveCount(1);
	await expect(page.locator('.char.pending').first()).toHaveText((await shownText(page))[1]);
});
