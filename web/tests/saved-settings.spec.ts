import { openSetting } from './settings';
import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { bucketOf } from '../src/lib/db/pack';

/** A saved item opens with the settings it was made with, over the person's own, which stay as they are. */

const item = (id: string, word: string, settings?: Record<string, boolean>) => ({
	id,
	type: 'diagram',
	title: word,
	screen: 'compare',
	query: `?w=en%3A${word}`,
	at: '2026-12-26T00:00:00Z',
	layout: { circles: [{ uid: 'c1', kind: 'w', id: `en:${word}`, x: 0, y: 0, s: 1 }], lastUid: 'c1', extras: [] },
	...(settings ? { settings } : {})
});
/** What a device holds before the page opens; a reload finds what the page has written since. */
async function device(page: Page, items: unknown[], own: Record<string, unknown> = {}) {
	await page.addInitScript(
		([items, own]) => {
			if (localStorage.getItem('saved-items')) return;
			localStorage.setItem('saved-items', JSON.stringify(items));
			localStorage.setItem('advanced-settings', JSON.stringify({ v: 2, ...(own as object) }));
		},
		[items, own]
	);
}
/** A meaning that a dictionary marks offensive for every word that has it, from the build's own files. */
function rudeMeaning(): { id: string; gloss: string } {
	const json = (at: string) => JSON.parse(readFileSync(`build/data/${at}`, 'utf8'));
	const m = json('manifest.json');
	type Packed = { e: { s: unknown[][] } };
	const entry = (id: string): Packed => {
		const l = m.languages[id.slice(0, 2)];
		return json(`${id.slice(0, 2)}/${l.version}/eb/${bucketOf(id, l.eb.count)}.json`)[id];
	};
	const rude = (s: unknown[]) => JSON.stringify(s).includes('"offensive"');
	for (const w of ['fuck', 'shit', 'cunt', 'whore', 'bitch', 'dick', 'ass', 'piss'])
		for (const s of entry(`en:${w}`).e.s.filter(rude)) {
			const id = String(s[0]);
			const c = id && (json(`concepts/${m.concepts.version}/cb/${bucketOf(id, m.concepts.cb.count)}.json`)[id] as { c: [Record<string, string>]; q: [string][] } | undefined);
			if (!c || c.q.length < 2 || !/^[a-z ]{4,40}$/.test(c.c[0].en ?? '')) continue;
			if (c.q.every(([x]) => entry(x).e.s.filter((y) => y[0] === id).every(rude))) return { id, gloss: c.c[0].en };
		}
	throw new Error('no such meaning');
}

const ownSettings = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('advanced-settings')!));
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('saved-items')!));
const quick = (page: Page) => page.getByRole('group', { name: 'Quick settings' });
const ipa = (page: Page) => quick(page).getByRole('button', { name: 'IPA under each word', exact: true });
const back = (page: Page) => page.getByRole('button', { name: 'Back to Saved' });
const ready = (page: Page) => expect(page.locator('.bigword').first()).toBeVisible();

test('an item opens with its own settings, those that differ are on the screen, and the person’s own come back', async ({ page }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true, bubbles: true, hideOld: true })], { quick: ['hideOld'], hideOld: true });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await expect(page.locator('.c-ipa').first()).toBeVisible();
	// IPA differs from the person's own and joins the row, marked; "Hide old" is the same in both.
	await expect(page.locator('.quick [data-opt]')).toHaveCount(2);
	await expect(ipa(page)).toHaveAttribute('aria-pressed', 'true');
	await expect(ipa(page)).toHaveClass(/differs/);
	await expect(page.locator('.q-btn.differs')).toHaveCount(1);
	await expect(page.locator('.quick-hint')).toContainText('Yours come back when you leave');
	expect(await ownSettings(page)).toEqual({ v: 2, quick: ['hideOld'], hideOld: true });
	await back(page).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
	expect(await ownSettings(page)).toEqual({ v: 2, quick: ['hideOld'], hideOld: true });
	// The person's own canvas: no IPA, and only their own option on the screen.
	await page.goto('/en/?w=en%3Apig');
	await ready(page);
	await expect(page.locator('.c-ipa')).toHaveCount(0);
	await expect(page.locator('.quick [data-opt]')).toHaveCount(1);
});

test('a setting changed in an open item is the item’s: leaving asks, saving keeps it, and a reload does not lose it', async ({ page }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true })]);
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await expect(page.locator('.controls').getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true');
	await ipa(page).click();
	await expect(page.locator('.c-ipa')).toHaveCount(0);
	// The same as the person's own now, and still there to be changed back.
	await expect(ipa(page)).not.toHaveClass(/differs/);
	await page.reload();
	await ready(page);
	await expect(page.locator('.c-ipa')).toHaveCount(0);
	await back(page).click();
	const ask = page.getByRole('dialog');
	await expect(ask).toBeVisible();
	await ask.getByRole('button', { name: 'Save changes' }).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
	expect((await stored(page))[0].settings.ipaUnder).toBe(false);
	expect((await ownSettings(page)).ipaUnder).toBeUndefined();
});

test('a setting changed while the item is still loading is asked about too', async ({ page, isMobile }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true })]);
	let go = () => {};
	const wait = new Promise<void>((r) => (go = r));
	await page.context().route(/\/data\/(en|ar|it|fa)\//, async (r) => {
		await wait;
		await r.continue().catch(() => {});
	});
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await expect(back(page)).toBeVisible();
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const set = page.getByRole('dialog', { name: 'Advanced settings' }).getByRole('switch', { name: 'IPA under each word' });
	await expect(set).toBeChecked();
	// From the keyboard, which brings its circle into view: on a phone it may lie under the zoom buttons.
	await set.press('Space');
	await expect(set).not.toBeChecked();
	await page.keyboard.press('Escape');
	await expect(page.locator('.bigword')).toHaveCount(0);
	await back(page).click();
	const ask = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Save changes' }) });
	await expect(ask).toBeVisible();
	go();
	await ask.getByRole('button', { name: 'Save changes' }).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
	const [kept] = await stored(page);
	expect(kept.settings.ipaUnder).toBe(false);
	expect(kept.layout.circles).toHaveLength(1);
});

test('leaving a changed setting out puts nothing into the item or the person’s settings', async ({ page }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true })]);
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await ipa(page).click();
	await back(page).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
	expect((await stored(page))[0].settings).toEqual({ ipaUnder: true });
	await page.locator('.tile-link').first().click();
	await ready(page);
	await expect(page.locator('.c-ipa').first()).toBeVisible();
});

test('changes to an open item’s canvas that were discarded are gone when it is opened again', async ({ page }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true })]);
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	const circle = page.locator('.circle');
	const size = () => circle.evaluate((e) => (e as HTMLElement).style.width);
	const was = await size();
	await page.locator('.knob').focus();
	await page.keyboard.press('PageUp');
	await expect.poll(size).not.toBe(was);
	await back(page).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
	await page.locator('.tile-link').first().click();
	await ready(page);
	await expect.poll(size).toBe(was);
});

test('an item saved before items had settings opens with the person’s own, and changes them as before', async ({ page }) => {
	await device(page, [item('s1', 'pig')], { quick: ['ipaUnder'], ipaUnder: true });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await expect(page.locator('.c-ipa').first()).toBeVisible();
	await expect(page.locator('.q-btn.differs')).toHaveCount(0);
	await expect(page.locator('.quick-hint')).toHaveCount(0);
	await ipa(page).click();
	expect((await ownSettings(page)).ipaUnder).toBe(false);
	await back(page).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
});

test('a diagram is saved with the settings in use, and with others it is no longer saved as it is', async ({ page }) => {
	await device(page, [], { quick: ['ipaUnder'], ipaUnder: true });
	await page.goto('/en/?w=en%3Apig');
	await ready(page);
	const save = page.locator('.controls').getByRole('button', { name: /^Save this diagram$|^Saved/ });
	await save.click();
	await expect(save).toHaveAttribute('aria-pressed', 'true');
	const kept = (await stored(page))[0].settings;
	expect(kept).toMatchObject({ ipaUnder: true, bubbles: true });
	expect(kept).not.toHaveProperty('hideOffensive');
	await ipa(page).click();
	await expect(save).toHaveAttribute('aria-pressed', 'false');
	await save.click();
	expect(await stored(page)).toHaveLength(1);
	expect((await stored(page))[0].settings.ipaUnder).toBe(false);
});

test('opening an item in one tab leaves the settings of another tab alone', async ({ context }) => {
	const a = await context.newPage();
	await device(a, [item('s1', 'pig', { ipaUnder: true })], { quick: ['ipaUnder'] });
	await a.goto('/en/?w=en%3Apig');
	await ready(a);
	const b = await context.newPage();
	await b.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(b);
	await expect(b.locator('.c-ipa').first()).toBeVisible();
	await expect(a.locator('.c-ipa')).toHaveCount(0);
	// Changed in the item: the other tab doesn't follow. Changed in the other tab: the item keeps its own.
	await ipa(b).click();
	await ipa(b).click();
	await expect(a.locator('.c-ipa')).toHaveCount(0);
	await ipa(a).click();
	await expect(a.locator('.c-ipa').first()).toBeVisible();
	await expect(ipa(b)).not.toHaveClass(/differs/);
	await ipa(a).click();
	await expect(ipa(b)).toHaveClass(/differs/);
	await expect(b.locator('.c-ipa').first()).toBeVisible();
});

test('a setting put on the screen by an item can be taken off, and Advanced settings say what is the item’s', async ({ page, isMobile }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true })], { quick: ['hideOld'] });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await ipa(page).focus();
	await page.keyboard.press('Shift+ArrowLeft');
	await expect(page.locator('.quick [data-opt]').first()).toHaveAttribute('data-opt', 'ipaUnder');
	await page.keyboard.press('Delete');
	await expect(page.locator('.quick [data-opt]')).toHaveCount(1);
	await expect(page.locator('.c-ipa').first()).toBeVisible();
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await expect(dialog.getByRole('switch', { name: 'IPA under each word' })).toBeChecked();
	await openSetting(dialog, 'ipaUnder');
	await expect(dialog.getByText('This changes only the saved item that is open.').first()).toBeVisible();
	// "Hide offensive words" is always the person's own.
	const mine = await openSetting(dialog, 'hideOffensive');
	await expect(mine).not.toContainText('This changes only the saved item');
	await mine.getByRole('switch').check();
	expect((await ownSettings(page)).hideOffensive).toBe(true);
	expect((await ownSettings(page)).quick).toEqual(['hideOld']);
});

test('offensive meanings are covered in an open item for a person who hides them, and a press shows them', async ({ page, isMobile }) => {
	await device(page, [item('s1', 'pig', { bubbles: false })], { hideOffensive: true });
	// On the person's own canvas they are left out, as before.
	await page.goto('/en/?w=en%3Apig');
	await ready(page);
	const all = page.locator('.region .meaning');
	const without = await all.count();
	await expect(page.locator('.covered')).toHaveCount(0);
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	const covered = page.locator('.region .covered');
	const n = await covered.count();
	expect(n).toBeGreaterThan(0);
	expect(await all.count()).toBeGreaterThan(without);
	await expect(covered.first()).toHaveText('Hidden');
	// The canvas has come to rest: while it still moves into place, another meaning can come under the mouse.
	await expect(page.locator('.plane .world.animate')).toHaveCount(0);
	// No card says what it hides.
	await covered.first().focus();
	if (!isMobile) await covered.first().hover();
	await page.waitForTimeout(300);
	await expect(page.locator('.hcard')).toHaveCount(0);
	await covered.first().press('Enter');
	await expect(covered).toHaveCount(n - 1);
	// The keyboard stays on the meaning that shows now, so its card shows as for any other.
	await expect(page.locator('.region .meaning:focus')).toHaveAttribute('data-concept', /./);
	await page.keyboard.press('Escape');
	// The button shows them all, and covers them all again.
	const button = page.locator('.controls').getByRole('button', { name: 'Show hidden words' });
	await button.click();
	await expect(button).toHaveAttribute('aria-pressed', 'true');
	await expect(covered).toHaveCount(0);
	await button.click();
	await expect(covered).toHaveCount(n);
	// The list covers them too.
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	const inList = page.locator('.li-cover');
	await expect(inList).toHaveCount(n);
	await inList.first().press('Enter');
	await expect(inList).toHaveCount(n - 1);
	await expect(page.locator('.li-gloss:focus')).toHaveCount(1);
	// Looking is no change to the item.
	await back(page).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
});

test('a setting changed in an open item and changed back after a reload is no change, and neither is a circle moved back', async ({ page }) => {
	await device(page, [item('s1', 'pig', { ipaUnder: true, bubbles: true })], { quick: ['ipaUnder', 'bubbles'] });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	const mark = page.locator('.controls').getByRole('button', { name: /^(Saved|Save this diagram)/ });
	await expect(mark).toHaveAttribute('aria-pressed', 'true');
	const bubbles = page.locator('.quick [data-opt="bubbles"] .q-btn');
	await ipa(page).click();
	await bubbles.click();
	await expect(mark).toHaveAttribute('aria-pressed', 'false');
	await page.reload();
	await ready(page);
	await expect(mark).toHaveAttribute('aria-pressed', 'false');
	await ipa(page).click();
	await bubbles.click();
	await expect(mark).toHaveAttribute('aria-pressed', 'true');
	// The canvas itself: changed, reloaded, and changed back.
	const size = page.getByRole('slider', { name: 'Size of the circle for pig' });
	const was = await size.getAttribute('aria-valuenow');
	await size.focus();
	await page.keyboard.press('ArrowRight');
	await expect(mark).toHaveAttribute('aria-pressed', 'false');
	await page.reload();
	await ready(page);
	await expect(mark).toHaveAttribute('aria-pressed', 'false');
	await size.focus();
	await page.keyboard.press('ArrowLeft');
	await expect(size).toHaveAttribute('aria-valuenow', was!);
	await expect(mark).toHaveAttribute('aria-pressed', 'true');
	await back(page).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a circle whose meaning is offensive itself is covered whole: its name, its card and the list say nothing until it is shown', async ({ page, isMobile }) => {
	const { id, gloss } = rudeMeaning();
	const own = { ...item('s1', 'x'), screen: 'meaning', query: `?c=${encodeURIComponent(id)}`, layout: { circles: [{ uid: 'c1', kind: 'c', id, x: 0, y: 0, s: 1 }], lastUid: 'c1', extras: [] } };
	await device(page, [own], { hideOffensive: true });
	await page.goto(`/en/saved/?open=s1&c=${encodeURIComponent(id)}`);
	await ready(page);
	const middle = page.locator('.bigword');
	await expect(middle).toHaveText('Hidden');
	await expect(page.getByText(gloss)).toHaveCount(0);
	await expect(page).not.toHaveTitle(new RegExp(gloss.replace(/[^\w ]/g, '.')));
	await expect(page.getByRole('button', { name: 'Move Hidden', exact: true })).toBeAttached();
	if (!isMobile) await middle.hover();
	await middle.focus();
	await page.waitForTimeout(400);
	await expect(page.locator('.hcard')).toHaveCount(0);
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await expect(page.locator('.list-view .list-head')).toContainText('Hidden');
	await expect(page.getByText(gloss)).toHaveCount(0);
	await page.locator('.list-view .back').click();
	await middle.press('Enter');
	await expect(middle).toHaveText(gloss);
	await expect(middle).toBeFocused();
	await middle.press('Enter');
	await expect(page.locator('.hcard.world')).toContainText(gloss.slice(0, 12));
});

test('on a phone a drag from a covered meaning moves the canvas, and a press still shows the meaning', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'With a mouse a meaning is held and moved');
	await device(page, [item('s1', 'pig', { bubbles: false })], { hideOffensive: true });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await page.waitForTimeout(600);
	const covered = page.locator('.region .covered');
	const n = await covered.count();
	const at = await covered.evaluateAll((els) => {
		for (const e of els) {
			const r = e.getBoundingClientRect();
			const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
			if (e.contains(document.elementFromPoint(x, y))) return { x, y };
		}
		return null;
	});
	// (Zoomed out, a phone may show none of them: then one is brought into the open.)
	expect(at).not.toBeNull();
	const left = () => page.locator('.plane .world').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
	const was = await left();
	const cdp = await page.context().newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at!.y }] });
	await touch('touchStart', at!.x);
	for (let i = 1; i <= 6; i++) await touch('touchMove', at!.x + i * 8);
	await touch('touchEnd', at!.x);
	expect(Math.abs((await left()) - was)).toBeGreaterThan(20);
	await expect(covered).toHaveCount(n);
});

test('a card about an offensive meaning is covered with it, in the menu too, and an open one goes when another tab hides them', async ({ page, context, isMobile }) => {
	test.skip(isMobile, 'Right click and hover');
	await device(page, [item('s1', 'pig', { bubbles: false })], { hideOffensive: true });
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	const covered = page.locator('.region .covered');
	const n = await covered.count();
	await covered.first().click();
	const shown = page.locator('.region .meaning:focus');
	const concept = (await shown.getAttribute('data-concept'))!;
	const text = (await shown.textContent())!.trim();
	await shown.click();
	const card = page.locator('.card-host');
	await expect(card).toContainText(text.slice(0, 12));
	const button = page.locator('.controls').getByRole('button', { name: 'Show hidden words' });
	await button.click();
	await button.click();
	await expect(covered).toHaveCount(n);
	await expect(card).toHaveText('Hidden');
	await card.click({ button: 'right', position: { x: 4, y: 4 } });
	await expect(page.getByRole('menuitem', { name: 'Remove Hidden' })).toBeVisible();
	await page.keyboard.press('Escape');
	await card.getByRole('button').press('Enter');
	await expect(card).toContainText(text.slice(0, 12));
	await expect(card.locator(':focus')).toHaveCount(1);
	// Shown while the person doesn't hide them, with the pointer on its card; then another tab hides them.
	const other = await context.newPage();
	const hide = (on: boolean) => other.evaluate((on) => localStorage.setItem('advanced-settings', JSON.stringify({ v: 2, hideOffensive: on })), on);
	await other.goto('/en/about/');
	await hide(false);
	await expect(covered).toHaveCount(0);
	await card.click({ button: 'right', position: { x: 20, y: 8 } });
	await page.getByRole('menuitem', { name: /^Remove/ }).click();
	await expect(card).toHaveCount(0);
	await page.locator(`.region .meaning[data-concept="${concept}"]`).hover();
	await expect(page.locator('#card-panel')).toBeVisible();
	await page.locator('#card-panel').hover();
	await hide(true);
	await expect(covered).toHaveCount(n);
	// The pointer may rest on another meaning once the card is gone, and that one's card may open.
	await expect(page.locator('#card-panel', { hasText: text.slice(0, 12) })).toHaveCount(0);
});

test('the tree of an open etymology is not marked saved while the item’s settings are changed', async ({ page }) => {
	await device(page, [], { quick: ['compactEty'] });
	await page.goto('/en/canvas/?ety=en%3Apig');
	const tree = page.locator('[data-ety]');
	await expect(tree).toBeVisible();
	await tree.getByRole('button', { name: 'Save', exact: true }).click();
	await expect.poll(async () => (await stored(page)).length).toBe(1);
	const id = (await stored(page))[0].id;
	await page.goto(`/en/saved/?open=${id}`);
	await expect(tree).toBeVisible();
	const mark = tree.getByRole('button', { name: /^Saved?$/ });
	await expect(mark).toHaveAttribute('aria-pressed', 'true');
	await page.locator('.quick [data-opt="compactEty"] .q-btn').click();
	await expect(mark).toHaveAttribute('aria-pressed', 'false');
	await mark.click();
	await expect(mark).toHaveAttribute('aria-pressed', 'true');
	expect(await stored(page)).toHaveLength(1);
	expect((await stored(page))[0].settings.compactEty).toBe(true);
	await back(page).click();
	await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
});

test('offensive meanings show as any other in an open item for a person who doesn’t hide them, whatever the author chose', async ({ page }) => {
	await device(page, [item('s1', 'pig', { hideOffensive: true })]);
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	await expect(page.locator('.region .meaning').first()).toBeAttached();
	await expect(page.locator('.covered')).toHaveCount(0);
	await expect(page.locator('.controls').getByRole('button', { name: 'Show hidden words' })).toHaveCount(0);
});

for (const [locale, dir] of [['en', 'ltr'], ['ar', 'rtl'], ['it', 'ltr'], ['fa', 'rtl']] as const) {
	test(`an open item with covered meanings and its own settings passes the accessibility check (${locale})`, async ({ page }) => {
		await device(page, [item('s1', 'pig', { ipaUnder: true, bubbles: false })], { hideOffensive: true });
		await page.goto(`/${locale}/saved/?open=s1&w=en%3Apig`);
		await ready(page);
		await expect(page.locator('.covered').first()).toBeAttached();
		await expect(page.locator('.quick-hint')).toHaveAttribute('dir', dir);
		await page.waitForTimeout(400);
		const got = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
		expect(got.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(' ')}`)).toEqual([]);
	});
}
