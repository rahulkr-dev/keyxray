import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the production build, served by Cloudflare's local
 * runtime. WebKit needs system libraries that may be missing on a dev machine;
 * `npm run test:e2e:docker` runs everything in Playwright's image instead.
 */
export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: [['list']],
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'retain-on-failure'
	},
	webServer: {
		command: 'npm run build && npm run preview',
		url: 'http://localhost:4173',
		reuseExistingServer: !process.env.CI,
		timeout: 240_000
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'] } },
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } },
		{ name: 'mobile-safari', use: { ...devices['iPhone 13'] } }
	]
});
