import base from './playwright.config.ts';
import { defineConfig } from '@playwright/test';

/**
 * The app with ads switched on, for a made-up account, and with a stand-in for Google's code: nothing is
 * asked of Google. The site must be built for it first:
 *   VITE_ADS_TRIAL=ca-pub-0000000000000000,1111111111,2222222222 npm run build
 *   npx playwright test -c playwright.ads.config.ts
 * Set BASE_URL to test the same build where the host sends static/_headers (`wrangler dev`).
 */
const url = process.env.BASE_URL;
export default defineConfig({
	...base,
	testDir: 'tests-ads',
	projects: [base.projects![0]],
	use: { ...base.use, ...(url ? { baseURL: url, storageState: { cookies: [], origins: [{ origin: url, localStorage: [{ name: 'dl-auto', value: '0' }] }] } } : {}) },
	webServer: url ? undefined : base.webServer
});
