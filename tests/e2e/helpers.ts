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

const SEED_TEXT =
	'the quick brown fox jumps over the lazy dog and keeps running past the old mill, out round about the house our young cousin found';

/**
 * A stored session as the app saves it: `SEED_TEXT` typed evenly at `wpm`, `daysAgo`
 * days back. `source` defaults to an X-Ray test.
 */
export function seededSession(
	daysAgo: number,
	wpm: number,
	{
		mode = 'test',
		source = { kind: 'words' } as Record<string, unknown>,
		/** Extra milliseconds on the second letter of each of these pairs. */
		slowPairs = [] as string[]
	} = {}
) {
	const gap = 60_000 / (wpm * 5);
	let t = 0;
	const log = [...SEED_TEXT].map((char, index) => {
		if (index) t += gap + (slowPairs.includes(SEED_TEXT.slice(index - 1, index + 1)) ? 400 : 0);
		return { t: Math.round(t), code: '', key: char, expected: char, index, kind: 'char' };
	});
	return {
		id: `${mode}-${daysAgo}-${wpm}`,
		startedAt: Date.now() - daysAgo * 86_400_000,
		mode,
		layout: 'qwerty',
		source,
		text: SEED_TEXT,
		stats: { wpm, trueWpm: wpm, rawWpm: wpm, accuracy: 1, durationMs: 60_000 },
		log,
		synced: 0
	};
}

/**
 * Adds sessions to the local database. The app must have created it already, as it
 * does on the practice and progress pages; otherwise this fails rather than creating
 * an empty database the app would then have to upgrade.
 */
export async function seedSessions(page: Page, sessions: object[]): Promise<void> {
	await page.evaluate(
		(records) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open('keyxray');
				open.onupgradeneeded = () => open.transaction?.abort();
				open.onerror = () => reject(new Error('The app has not created its database yet'));
				open.onsuccess = () => {
					try {
						const tx = open.result.transaction('sessions', 'readwrite');
						for (const record of records) tx.objectStore('sessions').put(record);
						tx.oncomplete = () => resolve();
						tx.onerror = () => reject(tx.error);
					} catch (error) {
						reject(error);
					}
				};
			}),
		sessions
	);
}
