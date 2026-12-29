import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ADS_CACHE, ADS_FLAG } from '../src/lib/ads-policy';

/** What the app itself goes by; its file can't be loaded outside a build. */
const ads = readFileSync('src/lib/ads.ts', 'utf8');
const said = (what: RegExp) => {
	const got = ads.match(what);
	if (!got) throw new Error(`src/lib/ads.ts no longer says ${what}`);
	return got[1];
};
const ACCOUNT = said(/client: '([^']*)'/);
const ANSWER_KEY = said(/ANSWER_KEY = '([^']+)'/);
const YES = JSON.stringify({ answer: 'yes', v: Number(said(/ANSWER_VERSION = (\d+)/)) });

/** Until the site has an account for ads, nobody is asked about them and no page is any different. */
test('with no account there is no question, no strip, no setting and no looser policy', async ({ page, context }) => {
	test.skip(!!ACCOUNT, 'the site has an account: tests-ads checks it');
	const outside: string[] = [];
	// The service worker's own requests count too.
	context.on('request', (r) => /google|doubleclick/.test(new URL(r.url()).host) && outside.push(r.url()));
	await page.goto('/en/?w=en%3Aeye,it%3Aocchio');
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	// Even where a note from a time with ads is left behind. It is put there once the service worker gives the pages: as it starts, it clears such notes.
	await page.evaluate(
		async ([key, answer, cache, flag]) => {
			await navigator.serviceWorker.ready;
			if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
			await new Promise((r) => setTimeout(r, 500));
			localStorage.setItem(key, answer);
			await (await caches.open(cache)).put(flag, new Response('yes'));
		},
		[ANSWER_KEY, YES, ADS_CACHE, ADS_FLAG]
	);
	const left = () => page.evaluate(async ([key, cache, flag]) => [localStorage.getItem(key), !!(await caches.match(flag, { cacheName: cache })), !!navigator.serviceWorker.controller], [ANSWER_KEY, ADS_CACHE, ADS_FLAG]);
	await page.reload();
	// Both were there for this page to go by, and the service worker gave it.
	expect(await left()).toEqual([expect.stringContaining('yes'), true, true]);
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	await page.waitForTimeout(1000);
	await expect(page.locator('ins, aside.ask, aside.ad')).toHaveCount(0);
	expect(await page.evaluate(() => document.querySelector('main')!.clientHeight === innerHeight)).toBe(true);
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
	expect(outside).toEqual([]);
});
