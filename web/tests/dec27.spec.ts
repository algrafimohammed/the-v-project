import { expect, test, type Page } from '@playwright/test';

/** The notes of December 27: one search for every language, trees that come whole, cards, hints, and the page's own zoom. */

const LOCALES = ['ar', 'en', 'it', 'fa'] as const;
/** The hints are off unless a test is about them. */
const quiet = (page: Page, keep: string[] = []) =>
	page.addInitScript(
		(keys) => keys.forEach((k) => localStorage.setItem(k, '1')),
		['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'].filter((k) => !keep.includes(k))
	);
async function ready(page: Page, path: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.controls .ctl.primary').first()).toBeEnabled();
}
async function etySearch(page: Page, text: string) {
	await ready(page, '/en/canvas/');
	await page.getByRole('button', { name: 'Choose what to add' }).click();
	await page.getByRole('group', { name: 'Add to the study board' }).getByRole('button', { name: 'Etymology' }).click();
	await page.keyboard.press('Enter');
	await page.getByRole('combobox', { name: 'Which word’s etymology?' }).fill(text);
}

test('one search finds a word in every language that spells it so, each with its language beside it', async ({ page }) => {
	await quiet(page);
	await ready(page, '/en/');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const box = page.getByRole('combobox', { name: 'Add a word' });
	await expect(box).toBeFocused();
	await box.fill('come');
	const come = page.getByRole('option').filter({ has: page.locator('.hw', { hasText: /^come$/ }) });
	await expect(come.filter({ hasText: 'Italian' }).first()).toBeVisible();
	await expect(come.filter({ hasText: 'English' }).first()).toBeVisible();
	await come.filter({ hasText: 'English' }).first().click();
	await expect(page).toHaveURL(/w=en%3Acome/);
	// With nothing typed, the next search offers the nearest words of the other languages.
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await expect(page.getByRole('list', { name: /^Closest to come/ }).getByRole('button').first()).toBeVisible();
});

test('an Arabic root opens as a tree with its words around it', async ({ page }) => {
	await quiet(page);
	await etySearch(page, 'كتب');
	const first = page.getByRole('option').first();
	await expect(first).toContainText('ك ت ب');
	await first.click();
	const tree = page.getByRole('region', { name: 'Etymology of ك ت ب' });
	await expect(tree.locator('.circ.word')).toContainText('ك ت ب');
	await expect(tree.locator('.circ', { hasText: 'كتاب' }).first()).toBeAttached();
	expect(await tree.locator('.circ').count()).toBeGreaterThan(8);
	// They stand around it, on every side.
	const at = await tree.locator('.circ').evaluateAll((els) => els.map((e) => ((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, word: e.classList.contains('word') }))(e.getBoundingClientRect())));
	const mid = at.find((p) => p.word)!;
	for (const side of [(p: typeof mid) => p.x < mid.x - 5, (p: typeof mid) => p.x > mid.x + 5, (p: typeof mid) => p.y < mid.y - 5, (p: typeof mid) => p.y > mid.y + 5]) expect(at.some(side)).toBe(true);
	// As a list, the root has the same words.
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await expect(page.locator('.ety-steps').getByText('كتاب', { exact: true })).toBeVisible();
});

test('an older form of any language is found by its letters, and opens its own tree', async ({ page }) => {
	await quiet(page);
	await etySearch(page, 'clene');
	const old = page.getByRole('option').filter({ hasText: 'Middle English' }).first();
	await expect(old).toContainText('clene');
	await old.click();
	const tree = page.getByRole('region', { name: 'Etymology of clene' });
	await expect(tree.locator('.circ.word')).toContainText('Middle English');
	// The word it became goes straight on from it.
	await expect(tree.locator('.circ', { hasText: /^\s*.*clean/ }).first()).toBeAttached();
	await page.reload();
	await expect(page.getByRole('region', { name: 'Etymology of clene' }).locator('.circ.word')).toBeVisible();
});

test('a tree comes whole: nothing joins it after it shows', async ({ page }) => {
	await quiet(page);
	await page.addInitScript(() => {
		const counts: number[] = ((window as unknown as { counts: number[] }).counts = []);
		new MutationObserver(() => {
			const n = document.querySelectorAll('.ety .circ').length;
			if (n && counts.at(-1) !== n) counts.push(n);
		}).observe(document, { childList: true, subtree: true });
	});
	await ready(page, '/en/canvas/?ety=en%3Aclean');
	await expect(page.locator('.ety .circ.word')).toBeVisible();
	await page.waitForTimeout(1200);
	expect(await page.evaluate(() => (window as unknown as { counts: number[] }).counts.length)).toBe(1);
});

for (const l of LOCALES)
	test(`the etymologies of one word are turned through one at a time (${l})`, async ({ page }) => {
		await quiet(page);
		await page.goto(`/${l}/canvas/?ety=en%3Atan`);
		const bar = page.locator('.ety .turn');
		await expect(bar.locator('.turn-n')).toHaveText(/[1۱١]\/[6۶٦]/);
		const names = new Set<string>();
		for (let i = 0; i < 6; i++) {
			names.add((await bar.locator('.turn-t').textContent())!);
			await bar.getByRole('button').last().focus();
			await page.keyboard.press('Enter');
			await expect(bar.locator('.turn-n')).toHaveText(new RegExp(`^${['[2۲٢]', '[3۳٣]', '[4۴٤]', '[5۵٥]', '[6۶٦]', '[1۱١]'][i]}/`));
		}
		// No two read the same.
		expect(names.size).toBe(6);
	});

test('the card of an etymology’s step stays on the canvas, like any other card, and opens the step’s tree', async ({ page, isMobile }) => {
	await quiet(page);
	await ready(page, '/en/canvas/?ety=en%3Aclean');
	const step = page.getByRole('button', { name: 'Details of clene' });
	if (!isMobile) {
		await step.hover();
		await expect(page.locator('#card-panel:not([inert])')).toContainText('Middle English');
	}
	await step.focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.world');
	await expect(card).toHaveCount(1);
	await expect(card).toContainText('Went on to');
	await page.reload();
	await expect(card).toHaveCount(1);
	await card.getByRole('button', { name: 'Show the etymology of clene' }).focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.ety')).toHaveCount(2);
});

test('Delete takes a step’s card pressed again, not the tree', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'A phone has no Delete key');
	await quiet(page);
	await ready(page, '/en/canvas/?ety=en%3Aclean');
	const step = page.getByRole('button', { name: 'Details of clene' });
	const card = page.locator('.hcard.world');
	await step.click();
	await expect(card).toHaveCount(1);
	// Out of the way of its step, then pressed again.
	const hold = (await card.locator('.hc-head').boundingBox())!;
	await page.mouse.move(hold.x + hold.width / 2, hold.y + 8);
	await page.mouse.down();
	await page.mouse.move(hold.x + hold.width / 2 + 40, hold.y + 220, { steps: 6 });
	await page.mouse.up();
	await step.click();
	await expect(card.locator(':focus')).toHaveCount(1);
	await page.keyboard.press('Delete');
	await expect(card).toHaveCount(0);
	await expect(page.locator('.ety')).toHaveCount(1);
});

test('a meaning that only names an English word has that word around it, and its card opens', async ({ page }) => {
	await quiet(page);
	await ready(page, '/en/?w=ar%3Aنعم');
	const id = (await page.locator('li > .meaning', { hasText: /^yes/ }).first().getAttribute('data-concept'))!;
	// The meaning as a circle of its own, as it opens from the Saved screen.
	await ready(page, `/en/canvas/?c=${encodeURIComponent(id)}`);
	const circle = page.locator('.circle');
	await expect(circle).toHaveCount(1);
	await expect(page.locator('li > .meaning').filter({ hasText: /^yes/ })).toHaveCount(1);
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.hcard').last()).toContainText('yes');
});

test('a step the dictionary gives no word for says so', async ({ page }) => {
	await quiet(page);
	await page.goto('/ar/canvas/?ety=ar%3Aبركان');
	await expect(page.locator('.ety .circ.blank').first()).toContainText('الكلمة غير مدوّنة');
	await expect(page.locator('.ety')).not.toContainText('…');
});

test('Delete takes the card pressed last and leaves the word', async ({ page }) => {
	await quiet(page);
	await ready(page, '/en/?w=en%3Aeye');
	await page.locator('.bigword').focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.hcard.world')).toHaveCount(1);
	await page.keyboard.press('Delete');
	await expect(page.locator('.hcard.world')).toHaveCount(0);
	await expect(page.locator('.circle')).toHaveCount(1);
});

test('a card’s corner makes all of it larger, with nothing to scroll', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'On a phone a card keeps to the screen and scrolls');
	await quiet(page);
	await ready(page, '/en/?w=en%3Aeye');
	await page.locator('.bigword').focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.world');
	const word = card.locator('.hw').first();
	await page.waitForTimeout(400);
	const [a, t] = [(await card.boundingBox())!, (await word.boundingBox())!];
	await page.mouse.move(a.x + a.width - 6, a.y + a.height - 6);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width + 54, a.y + a.height + 54, { steps: 5 });
	await page.mouse.up();
	await expect.poll(async () => (await word.boundingBox())!.height).toBeGreaterThan(t.height * 1.1);
	// The corner went as far as the pointer did.
	const grown = (await card.boundingBox())!;
	expect(Math.abs(grown.width / a.width - (1 + (60 * a.width + 60 * a.height) / (a.width ** 2 + a.height ** 2)))).toBeLessThan(0.08);
	expect(await card.evaluate((e) => [e, ...e.querySelectorAll('*')].some((x) => /auto|scroll/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight + 2))).toBe(false);
});

test('while the whole circle is in view every meaning is, and نعم has the word yes', async ({ page, isMobile }) => {
	await quiet(page);
	if (!isMobile) {
		await ready(page, '/en/across/?x=en%3Aclean~ar');
		await page.waitForTimeout(600);
		const seen = await page.locator('.pocket').evaluateAll((els) => els.map((e) => +getComputedStyle(e).opacity));
		expect(seen.length).toBeGreaterThan(30);
		expect(seen.every((o) => o === 1)).toBe(true);
	}
	await ready(page, '/en/across/?x=ar%3Aنعم~en');
	await expect(page.getByRole('list', { name: 'English' }).getByRole('button', { name: 'yes', exact: true })).toHaveCount(1);
	await ready(page, '/en/?w=ar%3Aنعم,en%3Ayes');
	await expect(page.locator('.meaning.shared', { hasText: /^yes$/ })).toHaveCount(1);
});

test('a finger on a meaning moves the canvas, never the meaning', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Phones only: with a mouse a meaning is held and moved (tests/review.spec.ts)');
	await quiet(page);
	await ready(page, '/en/?w=en%3Aeye');
	const at = await page.evaluate(() => {
		for (const e of document.querySelectorAll('button.meaning')) {
			const r = e.getBoundingClientRect();
			const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
			if (e.contains(document.elementFromPoint(x, y))) return { x, y, key: e.getAttribute('data-key')! };
		}
		throw new Error('no meaning in the open');
	});
	const spot = page.locator(`.region > li:has([data-key="${at.key}"])`);
	const was = await spot.getAttribute('style');
	const world = page.locator('.plane .world');
	const left = () => world.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
	const x0 = await left();
	const cdp = await page.context().newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at.y }] });
	await touch('touchStart', at.x);
	await page.waitForTimeout(600);
	for (let i = 1; i <= 6; i++) await touch('touchMove', at.x + i * 8);
	await expect(page.locator('.held')).toHaveCount(0);
	await touch('touchEnd', at.x);
	expect(Math.abs((await left()) - x0)).toBeGreaterThan(20);
	expect(await spot.getAttribute('style')).toBe(was);
});

test('a pinch beside the canvas does not enlarge the page, and Ctrl with the wheel still does', async ({ page }) => {
	await quiet(page);
	await ready(page, '/en/?w=en%3Aeye');
	const stopped = (on: string) =>
		page.evaluate((sel) => {
			const ev = new WheelEvent('wheel', { ctrlKey: true, deltaY: -40, bubbles: true, cancelable: true });
			document.querySelector(sel)!.dispatchEvent(ev);
			return ev.defaultPrevented;
		}, on);
	// The browser sends a pinch as the wheel with Ctrl, though no one holds the key.
	for (const on of ['.sidebar, .rail-btn.float', '.controls', '.plane']) expect(await stopped(on)).toBe(true);
	await page.locator('body').press('Escape');
	await page.keyboard.down('Control');
	expect(await stopped('.controls')).toBe(false);
	await page.keyboard.up('Control');
	expect(await stopped('.controls')).toBe(true);
});

for (const l of LOCALES)
	test(`a page that was enlarged says how to get back, and is whole again after (${l})`, async ({ page }) => {
		await quiet(page);
		await ready(page, `/${l}/?w=en%3Aeye`);
		const cdp = await page.context().newCDPSession(page);
		await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
		await expect(page.locator('.zoomed')).toBeVisible();
		await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
		await expect(page.locator('.zoomed')).toHaveCount(0);
	});

test('hints come one at a time, each once: after three minutes of use the one to Help, there the one to the study board', async ({ page }) => {
	await quiet(page, ['help-seen', 'to-help-seen', 'to-board-seen']);
	await page.addInitScript(() => localStorage.getItem('used-seconds') || localStorage.setItem('used-seconds', '178'));
	await page.clock.install();
	await ready(page, '/en/');
	const tip = page.locator('.start-tip');
	const hint = page.locator('.new-hint');
	await expect(tip).toBeVisible();
	await page.clock.runFor(6000);
	// Its time has come, but another is showing.
	await expect(hint).toHaveCount(0);
	await tip.getByRole('button', { name: 'Hide this tip' }).click();
	await expect(hint).toContainText('Help page');
	await hint.getByRole('link', { name: 'Open Help' }).click();
	await expect(page).toHaveURL(/\/en\/help\/$/);
	await expect(hint).toHaveCount(0);
	await page.clock.runFor(50_000);
	await expect(hint).toContainText('study board');
	await hint.getByRole('button', { name: 'Hide this tip' }).click();
	await expect(hint).toHaveCount(0);
	await page.reload();
	await page.clock.runFor(60_000);
	await expect(hint).toHaveCount(0);
});

test('a word without a pronunciation takes one of the person’s own, kept on the device', async ({ page }) => {
	await quiet(page);
	await ready(page, '/en/?w=ar%3Aناطحة%20سحاب');
	await page.locator('.bigword').focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.world');
	await card.getByRole('button', { name: 'Add pronunciation' }).focus();
	await page.keyboard.press('Enter');
	await expect(card.getByRole('textbox', { name: 'Pronunciation (IPA)' })).toBeFocused();
	await page.keyboard.type('naːtˤiħa');
	await page.keyboard.press('Enter');
	await expect(card).toContainText('/naːtˤiħa/');
	await expect(card).toContainText('added by you');
	await page.reload();
	await expect(card).toContainText('/naːtˤiħa/');
});

test('hiding offensive words leaves out words that have no other meaning', async ({ page }) => {
	await quiet(page);
	const list = async () => {
		await ready(page, '/en/');
		await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
		await page.getByRole('combobox', { name: 'Add a word' }).fill('fucker');
		await expect(page.getByRole('option').or(page.locator('#add-pop-picker-none')).first()).toBeVisible();
		await page.waitForTimeout(700);
		return page.getByRole('option').filter({ has: page.locator('.hw', { hasText: /^fucker$/ }) }).count();
	};
	expect(await list()).toBe(1);
	await page.evaluate(() => localStorage.setItem('advanced-settings', JSON.stringify({ hideOffensive: true, v: 2 })));
	expect(await list()).toBe(0);
});

test('changing the app’s language leaves the menu, the buttons and the columns where they are', async ({ page, isMobile }) => {
	await quiet(page);
	const places: Record<string, unknown> = {};
	for (const l of LOCALES) {
		await ready(page, `/${l}/?w=en%3Aeye`);
		const menu = isMobile ? '.rail-btn.float' : '.sidebar';
		const left = (await page.locator(menu).boundingBox())!.x;
		const add = (await page.locator('.controls .ctl.primary').first().boundingBox())!;
		await page.goto(`/${l}/languages/`);
		const tiles = await page.locator('main h2').first().boundingBox();
		places[l] = { atLeft: left < 20, addAtRight: page.viewportSize()!.width - add.x - add.width < 40, seen: !!tiles };
		expect(await page.evaluate(() => document.documentElement.dir)).toBe(l === 'ar' || l === 'fa' ? 'rtl' : 'ltr');
	}
	for (const l of LOCALES) expect(places[l]).toEqual(places.en);
});
