import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { completePart, completeTest, shownText } from './helpers';

// axe's results don't depend on the engine, so one browser is enough.
test.skip(({ browserName }) => browserName !== 'chromium', 'Accessibility checks run in Chromium');

async function expectNoViolations(page: Page) {
	// Colours measured in the middle of a fade aren't the ones people read.
	await page.evaluate(() =>
		Promise.allSettled(
			document
				.getAnimations()
				.filter(
					(a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity
				)
				.map((a) => a.finished)
		)
	);
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze();
	const report = violations.map(
		(v) =>
			`${v.id} (${v.impact}): ${v.help}\n` +
			v.nodes
				.map((n) => `    ${n.target.join(' ')}\n      ${n.failureSummary?.split('\n')[1]?.trim()}`)
				.join('\n')
	);
	expect(report, report.join('\n\n')).toEqual([]);
}

const states: [string, (page: Page) => Promise<void>][] = [
	['typing test', (page) => page.goto('/').then(() => undefined)],
	['X-Ray report', completeTest],
	[
		'share dialog',
		async (page) => {
			await completeTest(page);
			await page.getByRole('button', { name: 'Share my X-Ray' }).click();
			await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
		}
	],
	['library', (page) => page.goto('/read').then(() => undefined)],
	[
		'book contents',
		(page) => page.goto('/read/adventures-of-sherlock-holmes').then(() => undefined)
	],
	[
		'reading a part',
		(page) =>
			page.goto('/read/adventures-of-sherlock-holmes/a-scandal-in-bohemia/1').then(() => undefined)
	],
	[
		'finished part',
		async (page) => {
			await page.goto('/read/adventures-of-sherlock-holmes/a-scandal-in-bohemia/1');
			await completePart(page);
		}
	],
	[
		'practice plan',
		async (page) => {
			await completeTest(page);
			await page.getByRole('link', { name: 'Start today’s practice' }).click();
			await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
		}
	],
	[
		'practice drill',
		async (page) => {
			await completeTest(page);
			await page.getByRole('link', { name: 'Start today’s practice' }).click();
			await page.getByRole('button', { name: 'Start' }).click();
			await page.keyboard.type(await shownText(page));
			await expect(page.getByText('Warm-up done')).toBeVisible();
		}
	],
	['practice before an X-Ray', (page) => page.goto('/practice').then(() => undefined)],
	[
		'progress',
		async (page) => {
			await completeTest(page);
			await page.getByRole('link', { name: 'Progress' }).click();
			await page.getByRole('group', { name: /Words per minute by day/ }).focus();
		}
	],
	[
		'race',
		async (page) => {
			await completeTest(page);
			await page.goto('/race');
			await expect(page.getByText('Its caret is the faint one.')).toBeVisible();
		}
	],
	[
		'rhythm',
		async (page) => {
			await completeTest(page);
			await page.goto('/rhythm');
			await expect(page.getByText('Rhythm · block 1 of 4')).toBeVisible();
		}
	],
	['code', (page) => page.goto('/code').then(() => undefined)],
	[
		'your texts',
		async (page) => {
			await page.goto('/texts');
			// The form fades in from its disabled state once the page is live.
			await expect(page.getByRole('button', { name: 'Add text' })).toBeEnabled();
		}
	],
	['languages', (page) => page.goto('/languages').then(() => undefined)],
	['switch layouts', (page) => page.goto('/switch').then(() => undefined)],
	['not found', (page) => page.goto('/read/nope/1').then(() => undefined)]
];

for (const scheme of ['light', 'dark'] as const) {
	for (const [name, reach] of states) {
		test(`${name} has no WCAG 2.2 AA violations (${scheme})`, async ({ page }) => {
			await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
			await reach(page);
			await expectNoViolations(page);
		});
	}
}

test('every control on the X-Ray report shows a focus ring when tabbed to', async ({ page }) => {
	await completeTest(page);
	const unmarked: string[] = [];

	for (let i = 0; i < 25; i++) {
		await page.keyboard.press('Tab');
		const focused = await page.evaluate(() => {
			const el = document.activeElement as HTMLElement | null;
			if (!el || el === document.body) return null;
			const style = getComputedStyle(el);
			const ring =
				(style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
				style.boxShadow !== 'none';
			return {
				ring,
				name: `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`
			};
		});
		if (focused && !focused.ring) unmarked.push(focused.name);
	}

	expect(unmarked).toEqual([]);
});

test('pages reflow at 320px wide without sideways scrolling', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	const overflowing: string[] = [];

	for (const path of [
		'/',
		'/read',
		'/read/adventures-of-sherlock-holmes',
		'/read/adventures-of-sherlock-holmes/a-scandal-in-bohemia/1',
		'/practice',
		'/progress',
		'/race',
		'/rhythm',
		'/code',
		'/texts',
		'/languages',
		'/switch'
	]) {
		await page.goto(path);
		const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
		if (wide) overflowing.push(path);
	}
	await completeTest(page);
	if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
		overflowing.push('X-Ray report');
	}

	expect(overflowing).toEqual([]);
});
