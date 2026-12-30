import { readFileSync, readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { bucketOf } from '../src/lib/db/pack';

const WORDS = '/en/?w=en%3Aeye,it%3Aocchio';
const QUESTION = 'Can this site show ads from Google?';

/**
 * Stands in for Google's code. Like the real one, it brings more scripts in by itself, runs text as code,
 * and says in data-ad-status whether an ad came.
 */
const standIn = (status: 'filled' | 'unfilled') => `
	(() => {
		const more = document.createElement('script');
		more.src = 'https://pagead2.googlesyndication.com/more.js';
		document.head.append(more);
		eval('window.adsRanText = true');
		document.cookie = '__gads=test; path=/';
		localStorage.setItem('google_test', '1');
		const fill = () => {
			for (const ins of document.querySelectorAll('ins.adsbygoogle:not([data-ad-status])')) {
				const f = document.createElement('iframe');
				f.src = 'https://googleads.g.doubleclick.net/ad.html';
				f.title = 'Advertisement';
				f.style.cssText = 'border:0;width:100%;height:100%';
				ins.append(f);
				ins.dataset.adStatus = '${status}';
			}
		};
		window.npa = window.adsbygoogle.requestNonPersonalizedAds;
		window.adsbygoogle.push = fill;
		if (window.adsbygoogle.length) fill();
	})();`;

/** Everything asked of any address but the site's own, answered here. */
async function google(page: Page, how: 'filled' | 'unfilled' | 'blocked' = 'filled') {
	const asked: string[] = [];
	const own = new URL(test.info().project.use.baseURL!).origin;
	await page.route(
		(url) => url.origin !== own && url.protocol.startsWith('http'),
		(route) => {
			asked.push(route.request().url());
			if (how === 'blocked') return route.abort('blockedbyclient');
			const u = route.request().url();
			if (u.includes('/adsbygoogle.js')) return route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: standIn(how) });
			if (u.endsWith('/more.js')) return route.fulfill({ contentType: 'text/javascript', body: 'window.adsRanMore = true' });
			return route.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#cde">Ad</body>' });
		}
	);
	return asked;
}

async function violations(page: Page) {
	const seen: string[] = [];
	page.on('console', (m) => /Content Security Policy|Refused to/i.test(m.text()) && seen.push(m.text()));
	return seen;
}

/** Waits until the service worker gives this site's pages. */
const kept = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller ?? new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }))).then(() => {}));

const circles = (page: Page) => expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
const question = (page: Page) => page.getByRole('complementary', { name: 'Ads from Google' });
const ad = (page: Page) => page.getByRole('complementary', { name: 'Advertisements' });

async function allow(page: Page, at = WORDS) {
	await page.goto(at);
	await question(page).getByRole('button', { name: 'Allow ads' }).click();
	await expect(question(page).getByRole('status')).toContainText('from the next time you open the site');
	// OK takes the focus once the answer is kept where the service worker reads it.
	await expect(question(page).getByRole('button', { name: 'OK' })).toBeFocused();
	await kept(page);
}

test('nobody is asked before there are words, and nothing is loaded from Google until they say yes', async ({ page }) => {
	const asked = await google(page);
	await page.goto('/en/');
	await expect(page.locator('.stage')).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(question(page)).toHaveCount(0);
	await page.goto(WORDS);
	await circles(page);
	await expect(question(page)).toContainText(QUESTION);
	await kept(page);
	await page.reload();
	await expect(question(page)).toContainText(QUESTION);
	expect(asked).toEqual([]);
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
});

test('the question can be read and answered by everyone, and says in full what a yes means', async ({ page }) => {
	await google(page);
	await page.goto(WORDS);
	await expect(question(page)).toBeVisible();
	await question(page).getByRole('button', { name: 'What this means' }).click();
	const about = page.getByRole('dialog', { name: 'Ads from Google' });
	await expect(about).toContainText('You can take it back at any time in Advanced settings, under Preferences.');
	await expect(about.getByRole('link')).toHaveAttribute('href', 'https://policies.google.com/technologies/partner-sites');
	const found = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
	expect(found.violations.map((v) => v.id)).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(about).toBeHidden();
	const [yes, no] = await Promise.all(['Allow ads', 'No ads'].map((name) => question(page).getByRole('button', { name }).evaluate((b) => getComputedStyle(b).cssText || [getComputedStyle(b).backgroundColor, getComputedStyle(b).color, getComputedStyle(b).fontWeight].join())));
	expect(yes).toBe(no);
});

test('a no is kept: nothing from Google, no room taken, and no second question', async ({ page }) => {
	const asked = await google(page);
	await page.goto(WORDS);
	await question(page).getByRole('button', { name: 'No ads' }).click();
	await expect(question(page).getByRole('status')).toContainText('No ads.');
	await question(page).getByRole('button', { name: 'OK' }).click();
	await expect(question(page)).toHaveCount(0);
	await kept(page);
	await page.reload();
	await circles(page);
	await page.waitForTimeout(1500);
	await expect(question(page)).toHaveCount(0);
	await expect(ad(page)).toHaveCount(0);
	expect(await page.evaluate(() => document.querySelector('main')!.clientHeight === innerHeight)).toBe(true);
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
	expect(asked).toEqual([]);
});

test('after a yes the next page has the ad under the canvas, and the app works as before', async ({ page }) => {
	test.setTimeout(90_000);
	const asked = await google(page);
	const refused = await violations(page);
	await allow(page);
	expect(asked).toEqual([]);
	await page.reload();
	await circles(page);
	await expect(ad(page).locator('iframe')).toBeVisible();
	const seen = await page.evaluate(() => {
		const w = window as unknown as Record<string, unknown>;
		const box = (q: string) => document.querySelector(q)!.getBoundingClientRect();
		return { npa: w.npa, text: w.adsRanText, over: box('main').bottom - box('ins').top, fits: box('ins').bottom <= innerHeight };
	});
	expect(seen).toMatchObject({ npa: 1, text: true, fits: true });
	expect(seen.over).toBeLessThanOrEqual(0);
	await expect.poll(() => page.evaluate(() => (window as unknown as Record<string, unknown>).adsRanMore)).toBe(true);
	expect(asked.filter((u) => u.includes('adsbygoogle.js'))).toEqual(['https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000']);
	// The dictionary still opens in its worker, and a word added doesn't bring another ad.
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('عين');
	await page.getByRole('option', { name: /عين/ }).first().click();
	await expect(page.locator('.bigword')).toHaveCount(3);
	expect(asked.filter((u) => u.includes('ad.html'))).toHaveLength(1);
	expect(refused).toEqual([]);
});

test('Persian pages, the study board and an emptied canvas have no ad', async ({ page }) => {
	const asked = await google(page);
	await allow(page);
	for (const at of ['/fa/?w=en%3Aeye,it%3Aocchio', '/en/canvas/?w=en%3Aeye', '/en/across/', '/en/about/', '/en/languages/']) {
		await page.goto(at);
		await expect(page.locator('main')).toBeVisible();
		await page.waitForTimeout(1200);
		await expect(page.locator('ins')).toHaveCount(0);
	}
	await page.goto('/fa/?w=en%3Aeye,it%3Aocchio');
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
	expect(asked).toEqual([]);
});

test('no ad beside a word that a dictionary marks offensive', async ({ page }) => {
	const asked = await google(page);
	await allow(page);
	await page.goto('/en/?w=en%3Abitch,it%3Aocchio');
	await expect(page.locator('.bigword').first()).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(page.locator('ins')).toHaveCount(0);
	expect(asked).toEqual([]);
});

test('no ad beside a translation that is offensive, nor beside a meaning with such a word around it', async ({ page }) => {
	// An English word with nothing offensive about it, and an Italian one that is for the same meaning, from the build's own files.
	const json = (at: string) => JSON.parse(readFileSync(`build/data/${at}`, 'utf8'));
	const { en, it } = json('manifest.json').languages;
	const rude = (s: unknown) => JSON.stringify(s).includes('"offensive"');
	const rudeIn = (id: string, c: string) => json(`it/${it.version}/eb/${bucketOf(id, it.eb.count)}.json`)[id]?.e.s.some((s: unknown[]) => s[0] === c && rude(s));
	const example = () => {
		for (const f of readdirSync(`build/data/en/${en.version}/eb`))
			for (const [id, r] of Object.entries(json(`en/${en.version}/eb/${f}`) as Record<string, { e: { s: unknown[] }; q: Record<string, [string][]> }>)) {
				if (!/^en:[a-z]{4,9}$/.test(id) || rude(r.e.s)) continue;
				for (const [c, q] of Object.entries(r.q)) if (q.some(([w]) => w.startsWith('it:') && rudeIn(w, c))) return { word: id, c };
			}
		throw new Error('no such word');
	};
	const { word, c } = example();
	const asked = await google(page);
	await allow(page);
	for (const at of [`/en/across/?x=${encodeURIComponent(word)}~it`, `/en/meaning/?c=${encodeURIComponent(c)}`]) {
		await page.goto(at);
		await expect(page.locator('.bigword').first()).toBeVisible();
		await page.waitForTimeout(1500);
		await expect(page.locator('ins')).toHaveCount(0);
	}
	expect(asked).toEqual([]);
	// Where nothing is offensive there is one.
	await page.goto('/en/across/?x=en%3Ariver~it');
	await expect(ad(page).locator('iframe')).toBeVisible();
});

test('a no said in one tab takes away what the ads kept in another', async ({ page, context }) => {
	await google(page);
	await allow(page);
	const other = await context.newPage();
	await google(other);
	await other.goto(WORDS);
	await circles(other);
	await other.evaluate(() => sessionStorage.setItem('google_probe', '1'));
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	await page.getByRole('switch', { name: 'Ads from Google' }).click();
	await expect.poll(() => other.evaluate(() => sessionStorage.getItem('google_probe'))).toBeNull();
	await expect(ad(other)).toHaveCount(0);
});

for (const answered of [true, false])
	test(`a strip that comes as the window grows leaves the whole canvas in sight, ${answered ? 'with an ad' : 'with the question'}`, async ({ page }) => {
		await google(page);
		if (answered) await allow(page);
		const view = async () => {
			let last = '';
			const read = () => page.locator('.plane .world').evaluate((e) => getComputedStyle(e).transform);
			await expect.poll(async () => { const now = await read(); const same = now === last; last = now; return same; }, { intervals: [400] }).toBe(true);
			return last;
		};
		await page.setViewportSize({ width: 1280, height: 600 });
		await page.goto('/en/?w=en%3Aeye');
		await expect(page.locator('.bigword')).toHaveText('eye');
		await view();
		await page.setViewportSize({ width: 1280, height: 650 });
		await expect(answered ? ad(page).locator('iframe') : question(page)).toBeVisible();
		const seen = await view();
		// What 0 on the keyboard does: all of it in sight.
		await page.locator('.plane').focus();
		await page.keyboard.press('0');
		expect(await view()).toBe(seen);
	});

test('a phone has no ad and no question on the canvas, only at the end of a word’s page', async ({ page }) => {
	await google(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(WORDS);
	await circles(page);
	await page.waitForTimeout(1500);
	await expect(question(page)).toHaveCount(0);
	await allow(page, '/en/word/en/eye/');
	await page.reload();
	await ad(page).scrollIntoViewIfNeeded();
	await expect(ad(page).locator('iframe')).toBeVisible();
	const box = await page.evaluate(() => {
		const ins = document.querySelector('ins')!.getBoundingClientRect();
		const main = document.querySelector('main')!;
		return { width: ins.width, sideways: main.scrollWidth > main.clientWidth, last: [...main.querySelectorAll('.meaning')].pop()!.getBoundingClientRect().bottom < ins.top };
	});
	expect(box).toMatchObject({ sideways: false, last: true });
	expect(box.width).toBeLessThanOrEqual(320);
});

for (const how of ['blocked', 'unfilled'] as const) {
	test(`an ad that is ${how} leaves no gap`, async ({ page }) => {
		await google(page, how);
		await allow(page);
		await page.reload();
		await circles(page);
		await expect(ad(page)).toHaveCount(0);
		await expect.poll(() => page.evaluate(() => document.querySelector('main')!.clientHeight === innerHeight)).toBe(true);
	});
}

test('without a connection the site opens as before, with no ad', async ({ page, context }) => {
	const asked = await google(page);
	await allow(page);
	await page.reload();
	await circles(page);
	await expect(ad(page).frameLocator('iframe').getByText('Ad')).toBeVisible();
	asked.length = 0;
	await context.setOffline(true);
	await expect(ad(page)).toHaveCount(0);
	await page.reload();
	await circles(page);
	await page.waitForTimeout(1000);
	await expect(ad(page)).toHaveCount(0);
	expect(asked).toEqual([]);
});

test('the yes can be taken back in the settings: the ad and its cookies go at once', async ({ page }) => {
	const asked = await google(page);
	await allow(page);
	await page.reload();
	await expect(ad(page).locator('iframe')).toBeVisible();
	expect(await page.evaluate(() => document.cookie)).toContain('__gads');
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const toggle = page.getByRole('switch', { name: 'Ads from Google' });
	await expect(toggle).toBeChecked();
	await toggle.click();
	await expect(toggle).not.toBeChecked();
	await page.keyboard.press('Escape');
	await expect(ad(page)).toHaveCount(0);
	expect(await page.evaluate(() => [document.cookie.includes('__gads'), localStorage.getItem('google_test')])).toEqual([false, null]);
	asked.length = 0;
	await page.reload();
	await circles(page);
	await page.waitForTimeout(1500);
	expect(asked).toEqual([]);
	expect(await page.locator('meta[http-equiv="content-security-policy" i]').count()).toBe(1);
});

test('the circles stay in sight above the strip, and don’t slide from visit to visit', async ({ page }) => {
	await google(page);
	await allow(page);
	const top = () => page.locator('.bigword').first().evaluate((e) => Math.round(e.getBoundingClientRect().top));
	const seen: number[] = [];
	for (let i = 0; i < 3; i++) {
		await page.reload();
		await circles(page);
		await expect(ad(page).locator('iframe')).toBeVisible();
		await page.waitForTimeout(600);
		seen.push(await top());
	}
	expect(Math.max(...seen) - Math.min(...seen)).toBeLessThanOrEqual(1);
});

test('an English page about a Persian word has an ad, as about any other', async ({ page }) => {
	await google(page);
	await allow(page);
	const at = `/en/word/fa/${encodeURIComponent('چشم')}/`;
	await page.goto(at);
	await ad(page).scrollIntoViewIfNeeded();
	await expect(ad(page).locator('iframe')).toBeVisible();
	await page.goto(`/fa/word/fa/${encodeURIComponent('چشم')}/`);
	await expect(page.locator('main')).toBeVisible();
	await page.waitForTimeout(1200);
	await expect(page.locator('ins')).toHaveCount(0);
});

test('a screen too narrow for any ad has no empty strip, and has one as soon as it is wide enough', async ({ page }) => {
	const asked = await google(page);
	await allow(page, '/en/word/en/eye/');
	asked.length = 0;
	await page.setViewportSize({ width: 280, height: 700 });
	await page.reload();
	await expect(page.locator('main')).toBeVisible();
	await page.waitForTimeout(1200);
	const strip = page.locator('aside.ad');
	await expect(strip).toHaveCount(1);
	await expect(strip).toBeHidden();
	expect(await strip.evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(0);
	await expect(page.locator('ins')).toHaveCount(0);
	expect(asked).toEqual([]);
	await page.setViewportSize({ width: 390, height: 844 });
	await strip.scrollIntoViewIfNeeded();
	await expect(ad(page).locator('iframe')).toBeVisible();
});

test('a no said while Google’s code is still loading counts: no ad is asked for', async ({ page }) => {
	await google(page);
	await allow(page);
	let go = () => {};
	const wait = new Promise<void>((r) => (go = r));
	await page.route(/adsbygoogle\.js/, async (r) => {
		await wait;
		await r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.pushed = 0; window.adsbygoogle.push = () => window.pushed++;' });
	});
	const loading = page.waitForRequest(/adsbygoogle\.js/);
	await page.reload();
	await loading;
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	await page.getByRole('switch', { name: 'Ads from Google' }).click();
	go();
	await page.waitForFunction(() => 'pushed' in window);
	await page.waitForTimeout(500);
	expect(await page.evaluate(() => (window as unknown as { pushed: number }).pushed)).toBe(0);
});
