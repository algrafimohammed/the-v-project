import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use a Chromium that is already installed instead of Playwright's download.
const executablePath = process.env.CHROMIUM_PATH || undefined;
const launchOptions = executablePath
	? { executablePath, args: (process.env.CHROMIUM_ARGS ?? '--no-sandbox').split(' ') }
	: {};

export default defineConfig({
	testDir: 'tests',
	fullyParallel: false,
	workers: 1,
	reporter: [['list']],
	use: {
		baseURL: 'http://localhost:4173',
		launchOptions,
		// Whole dictionaries don't download by themselves here (tests/downloads.spec.ts turns it back on).
		storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'dl-auto', value: '0' }] }] }
	},
	webServer: { command: 'npm run preview', port: 4173, reuseExistingServer: true },
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions } },
		{ name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, launchOptions } }
	]
});
