import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Until the site has an account for ads, nobody is asked about them and no page is any different. */
test('with no account there is no question, no strip, no setting and no looser policy', async ({ page }) => {
	test.skip(!readFileSync('src/lib/ads.ts', 'utf8').includes("client: ''"), 'the site has an account: tests-ads checks it');
	const outside: string[] = [];
	page.on('request', (r) => /google|doubleclick/.test(new URL(r.url()).host) && outside.push(r.url()));
	await page.goto('/en/?w=en%3Aeye,it%3Aocchio');
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	// Even where a note from a time with ads is left behind.
	await page.evaluate(async () => {
		localStorage.setItem('ads-answer', JSON.stringify({ answer: 'yes', v: 1 }));
		await (await caches.open('ads-allowed')).put('/ads-allowed', new Response('yes'));
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
	});
	await page.reload();
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	await page.waitForTimeout(1000);
	await expect(page.locator('ins, aside.ask, aside.ad')).toHaveCount(0);
	expect(await page.evaluate(() => document.querySelector('main')!.clientHeight === innerHeight)).toBe(true);
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
	expect(outside).toEqual([]);
});
