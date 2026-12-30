import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { bucketOf } from '../src/lib/db/pack';

/** What the review of the faster, smaller app found (December 29), each as a person would meet it. */

const quiet = (page: Page) =>
	page.addInitScript(() => ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'].forEach((k) => localStorage.setItem(k, '1')));
async function ready(page: Page, path: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.controls .ctl.primary').first()).toBeEnabled();
}
const hideRude = (page: Page) => page.addInitScript(() => localStorage.getItem('advanced-settings') || localStorage.setItem('advanced-settings', JSON.stringify({ v: 2, hideOffensive: true })));
async function etySearch(page: Page, text: string) {
	await ready(page, '/en/canvas/');
	await page.getByRole('button', { name: 'Choose what to add' }).click();
	await page.getByRole('group', { name: 'Add to the study board' }).getByRole('button', { name: 'Etymology' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('combobox', { name: 'Which word’s etymology?' }).fill(text);
}
/** Opens an Arabic root's card from the box that adds words. */
async function rootCard(page: Page, path: string, box: string) {
	await ready(page, path);
	await page.locator('.controls .ctl.primary').first().click();
	await page.getByRole('combobox', { name: box }).fill('استكتابي');
	await expect(page.locator('.rootopt').first()).toBeVisible();
	await page.keyboard.press('Enter');
	const card = page.locator('#root-card');
	await expect(card.locator('.words a').first()).toBeVisible();
	await page.waitForTimeout(300);
	return card;
}
const world = (page: Page) => page.locator('.plane .world').evaluate((e) => ((m) => [m.a, m.e, m.f])(new DOMMatrix(getComputedStyle(e).transform)));
/** Waits until the canvas has come to rest. */
async function still(page: Page) {
	let last = '';
	await expect.poll(async () => { const now = JSON.stringify(await world(page)); const same = now === last; last = now; return same; }, { intervals: [400] }).toBe(true);
	return world(page);
}

/** The build's own files of the earlier forms and of the words, to choose an example that is there. */
const DATA = 'build/data';
const json = (at: string) => JSON.parse(readFileSync(`${DATA}/${at}`, 'utf8'));
const manifest = () => json('manifest.json');
function* all(folder: string): Generator<[string, any]> {
	for (const f of readdirSync(`${DATA}/${folder}`)) yield* Object.entries(json(`${folder}/${f}`));
}

test('an earlier form with only offensive meanings is left out of the search for a person who hides those', async ({ page }) => {
	const at = `ety/${manifest().etymology.version}/st`;
	let form: any[] | undefined;
	// One that heads its list, so that it is sure to show to everyone else.
	for (const [key, rows] of all(at)) if (/^[a-z]{3}$/.test(key) && rows[0][6] === 1 && rows[0][3] > 1) { form = rows[0]; break; }
	expect(form).toBeTruthy();
	await quiet(page);
	const option = page.getByRole('option').filter({ has: page.locator('.hw').getByText(form![1], { exact: true }) });
	await etySearch(page, form![1].replace(/^\*/, ''));
	await expect(option.first()).toBeVisible();
	await page.evaluate(() => localStorage.setItem('advanced-settings', JSON.stringify({ v: 2, hideOffensive: true })));
	await etySearch(page, form![1].replace(/^\*/, ''));
	await expect(page.getByRole('combobox', { name: 'Which word’s etymology?' })).toHaveValue(/./);
	await page.waitForTimeout(1500);
	await expect(option).toHaveCount(0);
});

test('two letters are enough for an earlier form', async ({ page }) => {
	await quiet(page);
	await etySearch(page, 'fr');
	await expect(page.locator('.rootopt').first()).toBeVisible();
	expect(await page.locator('.rootopt .hw').first().textContent()).toMatch(/^\*?fr/i);
});

test('with offensive words hidden, a word whose first meaning is one shows its next meaning in the list', async ({ page }) => {
	const rude = (s: any[]) => JSON.stringify(s).includes('"offensive"');
	let word = '';
	for (const [id, r] of all(`en/${manifest().languages.en.version}/eb`)) if (/^en:[a-z]{4,8}$/.test(id) && r.e.s.length > 1 && r.e.s.length < 9 && rude(r.e.s[0]) && r.e.s.slice(1).every((s: any[]) => !rude(s))) { word = id.slice(3); break; }
	expect(word).not.toBe('');
	await quiet(page);
	await hideRude(page);
	await ready(page, '/en/');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill(word);
	const own = page.getByRole('option').filter({ hasText: 'English' }).filter({ has: page.locator('.hw').getByText(word, { exact: true }) });
	await expect(own.first().locator('.line2')).toHaveText(/\w{2}/);
	// The next one, not the first: by the texts of the build's own record.
	const en = manifest().languages.en;
	const rec = json(`en/${en.version}/eb/${bucketOf(`en:${word}`, en.eb.count)}.json`)[`en:${word}`];
	const [first, next] = rec.e.s.map((x: any[]) => (x[0] ? rec.c[x[0]][0].en : x[4].g) as string);
	await expect(own.first().locator('.line2')).toContainText(next);
	await expect(own.first().locator('.line2')).not.toContainText(first);
});

test('with offensive words hidden, none stands around a meaning or in a pocket, also before anything is downloaded', async ({ page }) => {
	await quiet(page);
	await hideRude(page);
	const words = async (path: string, at: string) => {
		await ready(page, path);
		await expect(page.locator('.bigword')).toHaveCount(1);
		return (await page.locator(at).allTextContents()).map((x) => x.trim());
	};
	// A meaning with both kinds of words, from the build's own files.
	const m = manifest();
	const has = (id: string) => json(`${id.slice(0, 2)}/${m.languages[id.slice(0, 2)].version}/eb/${bucketOf(id, m.languages[id.slice(0, 2)].eb.count)}.json`)[id];
	const rude = (id: string, c: string) => has(id).e.s.some((s: any[]) => s[0] === c && JSON.stringify(s).includes('"offensive"'));
	const mixed = Object.entries(has('en:prostitute').q as Record<string, [string][]>).find(([c, q]) => q.some(([w]) => rude(w, c)) && q.some(([w]) => !rude(w, c)))!;
	expect(mixed).toBeTruthy();
	const [c, q] = mixed;
	const [bad, good] = [q.filter(([w]) => rude(w, c)), q.filter(([w]) => !rude(w, c))].map((x) => x.map(([w]) => w.slice(3)));
	const shown = await words(`/en/meaning/?c=${encodeURIComponent(c)}`, '.region .meaning .w-text');
	expect(shown.length).toBeGreaterThan(0);
	for (const w of bad.filter((x) => !good.includes(x))) expect(shown).not.toContain(w);
	const back = q.map(([w]) => w).find((w) => w.startsWith('it:') && !rude(w, c)) ?? 'it:prostituta';
	const pocket = await words(`/en/across/?x=${encodeURIComponent(back)}~en`, '.pk-word');
	for (const w of bad.filter((x) => !good.includes(x))) expect(pocket).not.toContain(w);
	// A pocket whose own words are of both kinds: the others are there, and the offensive ones aren't.
	const italian = (offensive: boolean) => q.map(([w]) => w).filter((w) => w.startsWith('it:') && rude(w, c) === offensive).map((w) => w.slice(3));
	expect(italian(true).length).toBeGreaterThan(0);
	expect(italian(false).length).toBeGreaterThan(0);
	await ready(page, `/en/across/?x=${encodeURIComponent('en:prostitute')}~it`);
	const inPocket = (w: string) => page.locator('.pk-word').filter({ hasText: w });
	for (const w of italian(false)) await expect(inPocket(w)).not.toHaveCount(0);
	for (const w of italian(true)) await expect(inPocket(w)).toHaveCount(0);
});

test('Ctrl and 0 is the browser’s own on the canvas, and 0 alone still shows all of it', async ({ page, isMobile }) => {
	test.skip(isMobile, 'keyboard');
	await quiet(page);
	await ready(page, '/en/?w=en%3Aeye');
	await page.locator('.plane').focus();
	const whole = await still(page);
	for (let i = 0; i < 4; i++) await page.keyboard.press('+');
	const close = await still(page);
	expect(close[0]).toBeGreaterThan(whole[0]);
	await page.evaluate(() => window.addEventListener('keydown', (e) => ((window as any).kept = e.key === '0' && !e.defaultPrevented)));
	await page.keyboard.press('Control+0');
	expect(await page.evaluate(() => (window as any).kept)).toBe(true);
	expect(await still(page)).toEqual(close);
	await page.keyboard.press('0');
	expect(await page.evaluate(() => (window as any).kept)).toBe(false);
	await expect.poll(async () => (await world(page))[0]).toBeLessThan(close[0]);
});

for (const size of [1.6, 3])
	test(`the card of a root opens whole on the screen when it was made ${size} times as large`, async ({ page }) => {
		await quiet(page);
		await page.addInitScript((size) => localStorage.setItem('card-size', JSON.stringify({ root: size })), size);
		const card = await rootCard(page, '/en/', 'Add a word');
		const [b, w] = [(await card.boundingBox())!, page.viewportSize()!];
		expect(b.x).toBeGreaterThanOrEqual(0);
		expect(b.y).toBeGreaterThanOrEqual(0);
		expect(b.x + b.width).toBeLessThanOrEqual(w.width + 1);
		expect(b.y + b.height).toBeLessThanOrEqual(w.height + 1);
		await card.locator('.hc-x').last().click();
		await expect(card).toHaveCount(0);
	});

for (const l of ['ar', 'fa'] as const)
	test(`a card made larger in a page that reads from the right keeps its right side where it is (${l})`, async ({ page }) => {
		await quiet(page);
		const card = await rootCard(page, `/${l}/`, l === 'ar' ? 'أضف كلمة' : 'افزودن واژه');
		const right = async () => ((b) => b.x + b.width)((await card.boundingBox())!);
		const was = await right();
		const h = (await card.locator('.hc-size').boundingBox())!;
		await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
		await page.mouse.down();
		for (const d of [15, 30, 60]) {
			await page.mouse.move(h.x + h.width / 2 - d / 2, h.y + h.height / 2 + d);
			expect(Math.abs((await right()) - was)).toBeLessThan(1.5);
		}
		await page.mouse.up();
		await card.locator('.hc-size').press(l === 'ar' ? 'ArrowDown' : 'ArrowLeft');
		expect(Math.abs((await right()) - was)).toBeLessThan(1.5);
	});

test('a root whose words can’t load says so on its tree and in the list, and brings them when asked again', async ({ page }) => {
	await quiet(page);
	let down = false;
	await page.context().route(/\/data\/ar\/[^/]+\/rt\//, (r) => (down ? r.abort() : r.continue()));
	const at = '/en/canvas/?ety=' + encodeURIComponent('~ar|ك ت ب|');
	down = true;
	await page.goto(at);
	const tree = page.getByRole('region', { name: 'Etymology of ك ت ب' });
	const missed = tree.getByRole('alert');
	await expect(missed).toContainText('The words of this root could not be loaded.');
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	const list = page.locator('.list-view');
	await expect(list.getByRole('alert')).toContainText('The words of this root could not be loaded.');
	down = false;
	await list.getByRole('button', { name: 'Try again' }).click();
	await expect(list.locator('.ety-steps').getByText('كتاب', { exact: true })).toBeVisible();
	await expect(list.getByRole('alert')).toHaveCount(0);
	await list.getByRole('button').first().click();
	await expect(missed.or(tree.locator('.circ', { hasText: 'كتاب' }).first()).first()).toBeAttached();
	if (await missed.count()) await missed.getByRole('button', { name: 'Try again' }).evaluate((e) => (e as HTMLElement).click());
	await expect(tree.locator('.circ', { hasText: 'كتاب' }).first()).toBeAttached();
	await expect(missed).toHaveCount(0);
});

test('a linked circle at its largest holds a card back, and they shrink together', async ({ page }) => {
	await quiet(page);
	await page.addInitScript(() =>
		localStorage.setItem(
			'layout:canvas',
			JSON.stringify({
				circles: [{ uid: 'c1', kind: 'w', id: 'en:eye', x: 0, y: 0, s: 3, g: 'g1' }],
				lastUid: 'c1',
				extras: [{ uid: 'k1', kind: 'card', x: 1800, y: 0, w: 3840, h: 4800, g: 'g1', card: { k: 'word', id: 'en:eye', s: 12, w: 320 } }]
			})
		)
	);
	await ready(page, '/en/canvas/?w=en%3Aeye');
	const circle = page.getByRole('slider', { name: 'Size of the circle for eye' });
	await expect(circle).toHaveAttribute('aria-valuenow', '300');
	const host = page.locator('.card-host');
	const size = () => host.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
	const place = () => page.locator('.bigword').first().getAttribute('style');
	const [was, there] = [await size(), await place()];
	const knob = host.locator('.hc-size');
	await knob.press('ArrowRight');
	await page.waitForTimeout(100);
	expect(await size()).toBeCloseTo(was, 5);
	expect(await place()).toBe(there);
	await knob.press('ArrowLeft');
	await expect.poll(size).toBeLessThan(was);
	await expect.poll(async () => Number(await circle.getAttribute('aria-valuenow'))).toBeLessThan(300);
	const by = (await size()) / was;
	expect(Number(await circle.getAttribute('aria-valuenow')) / 300).toBeCloseTo(by, 1);
});

test('picking an earlier form while Enter still waits for its words adds only that', async ({ page }) => {
	await quiet(page);
	let slow = false;
	await page.context().route(/\.bin$/, (r) => r.abort());
	await page.context().route(/\/data\/(en|ar|it|fa|ety)\/[^/]+\/(kb|eb|st)\//, async (r) => {
		if (slow) await new Promise((done) => setTimeout(done, 1500));
		await r.continue();
	});
	await etySearch(page, 'clene');
	const old = page.getByRole('option').filter({ hasText: 'Middle English' }).first();
	await expect(old).toContainText('clene');
	// Something else typed: the list still has what was found before, while its own words are asked for.
	slow = true;
	const box = page.getByRole('combobox', { name: 'Which word’s etymology?' });
	await box.fill('river');
	await page.keyboard.press('Enter');
	await old.click();
	await expect(page.getByRole('region', { name: 'Etymology of clene' })).toBeVisible();
	await page.waitForTimeout(6000);
	await expect(page.locator('section.ety')).toHaveCount(1);
});

test('the focus shows on the language the site is in, and has a place after the report box closes on a small screen', async ({ page, isMobile }) => {
	await quiet(page);
	await page.goto('/en/about/');
	await page.waitForLoadState('networkidle');
	const menu = page.getByRole('button', { name: 'Expand menu' });
	if (isMobile) await menu.click();
	await page.getByRole('button', { name: 'Site language' }).press('Enter');
	const now = page.locator('.site-langs a[aria-current]');
	const looks = () => now.evaluate((e) => ((s) => [s.outlineStyle, s.outlineColor, s.outlineWidth])(getComputedStyle(e)));
	await now.focus();
	await page.keyboard.press('ArrowDown');
	expect(await now.evaluate((e) => e.matches(':focus-visible'))).toBe(true);
	const [style, color, width] = await looks();
	expect(style).not.toBe('none');
	expect(color).not.toMatch(/, 0\)$|transparent/);
	expect(parseFloat(width)).toBeGreaterThan(1);
	if (!isMobile) return;
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'Report a problem', exact: true }).press('Enter');
	const box = page.getByRole('dialog', { name: 'Report a problem or send a comment' });
	await expect(box).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(box).toBeHidden();
	await page.waitForTimeout(300);
	const [on, inert] = await page.evaluate(() => [document.activeElement?.tagName, !!document.activeElement?.closest('[inert]')]);
	expect([on, inert]).toEqual(['BUTTON', false]);
});

test.describe('a browser that has no place for files', () => {
	test.use({ storageState: { cookies: [], origins: [] } });
	test('still keeps the app, and opens it without a connection', async ({ page, context }) => {
		await quiet(page);
		// As such a browser has it: the worker's code runs where the place for files isn't there.
		const own = readFileSync('build/service-worker.js', 'utf8');
		await context.route('**/service-worker.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `delete StorageManager.prototype.getDirectory;\n${own}` }));
		await context.addInitScript(() => delete (StorageManager.prototype as { getDirectory?: unknown }).getDirectory);
		await page.goto('/en/');
		const active = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(r, 15_000, false))]));
		expect(active).toBe(true);
		await page.waitForFunction(() => !!navigator.serviceWorker.controller);
		await context.setOffline(true);
		await page.reload();
		await expect(page.locator('.controls .ctl.primary').first()).toBeVisible();
	});
});
