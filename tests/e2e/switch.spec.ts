import { expect, test } from '@playwright/test';
import { LAYOUTS } from '../../src/lib/engine/layouts';
import { shownText, storedSessions } from './helpers';

test('a Colemak programme translates keys and counts the day’s lesson', async ({ page }) => {
	await page.goto('/practice');
	await page.getByRole('link', { name: /^Switch layouts/ }).click();
	await expect(page.getByRole('button', { name: 'Start day 1' })).toBeVisible();
	await page.getByRole('button', { name: 'Start day 1' }).click();

	await expect(page.getByText('Colemak · day 1 of 30')).toBeVisible();
	const text = await shownText(page);
	expect(text).toMatch(/^[arstdhneio ]+$/);

	// Press the physical keys a Colemak typist would, on a computer still set to QWERTY.
	for (const char of text) {
		await page.keyboard.press(char === ' ' ? 'Space' : LAYOUTS.colemak.positionOf(char)!.code);
	}

	await expect(page.getByRole('heading', { name: /wpm at 100% accuracy/ })).toBeVisible();
	await expect(page.getByText('Day 1 is done. Come back tomorrow for day 2.')).toBeVisible();
	await expect(page.getByRole('row', { name: /^1 / })).toBeVisible();

	const sessions = await storedSessions(page);
	expect(sessions.map((s) => s.mode)).toEqual(['switch']);

	await page.reload();
	await expect(page.getByText('Today’s lesson is done')).toBeVisible();
});
