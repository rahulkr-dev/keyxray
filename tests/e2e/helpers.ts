import { expect, test, type Page } from '@playwright/test';

/**
 * The text currently shown in the typing surface, once it is ready for keystrokes.
 * The text is rendered on the server, but keys pressed before the page hydrates are
 * lost; the surface focuses its input once it is live.
 */
export async function shownText(page: Page): Promise<string> {
	await expect(page.locator('.char').first()).toBeVisible();
	await expect(page.locator('input[autocomplete="off"]')).toBeFocused();
	return (await page.locator('.char').allTextContents()).join('');
}

/**
 * Finishes the timed test early by typing every word, which ends it at once.
 * Typing ~1,500 characters takes a while in slower engines, so the test gets extra time.
 */
export async function completeTest(page: Page): Promise<void> {
	test.slow();
	await page.goto('/');
	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Your Keyboard X-Ray')).toBeVisible();
}

/** Types the whole passage on a reading page. */
export async function completePart(page: Page): Promise<void> {
	test.slow();
	await page.keyboard.type(await shownText(page));
	await expect(page.getByText('Part complete')).toBeVisible();
}

/** Sessions saved in this browser's local database. */
export async function storedSessions(
	page: Page
): Promise<{ mode: string; log: unknown[]; synced: number }[]> {
	return page.evaluate(
		() =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open('keyxray');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const request = open.result.transaction('sessions').objectStore('sessions').getAll();
					request.onsuccess = () => resolve(request.result);
					request.onerror = () => reject(request.error);
				};
			})
	);
}
