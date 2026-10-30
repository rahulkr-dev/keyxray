/**
 * Renders scripts/og-image.html to static/og.png, the 1200×630 link-preview image.
 *
 *   node scripts/build-og-image.ts
 */
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const source = new URL('./og-image.html', import.meta.url);
const target = fileURLToPath(new URL('../static/og.png', import.meta.url));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(source.href);
await page.screenshot({ path: target });
await browser.close();
console.log(`Wrote ${target}`);
