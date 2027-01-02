import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openSetting } from './settings';

const HINTS = ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'];
test.beforeEach(async ({ page }) => {
	await page.addInitScript((keys) => {
		for (const k of keys) localStorage.setItem(k, '1');
		localStorage.setItem('dl-auto', '0');
	}, HINTS);
});

const board = (page: Page) => page.locator('.sent');
const card = (page: Page, l: string) => board(page).locator(`[data-to=${l}]`);
const shown = (at: Locator) => at.locator('.row .says').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? e.querySelector('.sr-only')?.textContent ?? '').trim()));
const box = async (l: Locator) => (await l.boundingBox())!;

/** Puts a sentence in the middle of an empty study board. */
async function place(page: Page, text: string, locale = 'en') {
	await page.goto(`/${locale}/canvas/`);
	await page.waitForLoadState('networkidle');
	await page.locator('.add-more, [aria-controls=add-menu]').first().click();
	const names = { en: 'Sentence', ar: 'جملة', it: 'Frase', fa: 'جمله' } as Record<string, string>;
	await page.locator('#add-menu').getByRole('button', { name: names[locale], exact: true }).click();
	await page.keyboard.press('Enter');
	const picks = board(page).locator('.picks button');
	await expect(picks).toHaveCount(6);
	// The box for one's own sentence has the focus, but not on a phone, where the keyboard would come up over the board.
	const phone = await page.evaluate(() => !matchMedia('(hover: hover)').matches);
	await expect(phone ? picks.first() : board(page).locator('.write textarea')).toBeFocused();
	const pick = picks.filter({ hasText: text });
	await (phone ? pick.tap() : pick.click());
	await expect(board(page).locator('.to')).toHaveCount(3);
	// Away from the cards that came up under the pointer.
	if (!phone) await page.mouse.move(2, 2);
	await page.waitForTimeout(400);
}
/** A finger that goes up or down the screen. */
async function swipe(page: Page, from: { x: number; y: number }, by: number) {
	const touch = await page.context().newCDPSession(page);
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: from.x, y }] });
	await send('touchStart', from.y);
	for (let i = 1; i <= 8; i++) await send('touchMove', from.y + (by * i) / 8);
	await send('touchEnd');
	// A flick this fast has the browser itself drop a tap that follows at once (no click is sent, on the empty canvas too).
	await page.waitForTimeout(1000);
}
/** Points at a translation, or taps it on a phone, where the board may have to come up first. */
async function point(page: Page, isMobile: boolean, at: Locator) {
	if (isMobile) {
		for (let n = 0; n < 8 && (await box(at)).y > page.viewportSize()!.height - 160; n++) await swipe(page, { x: 200, y: 600 }, -300);
		await at.tap();
		// The browser can still drop the first tap after a flick.
		await page.waitForTimeout(400);
		if (!(await at.evaluate((el) => !!el.closest('.to.on')))) await at.tap();
	} else await at.hover();
}

test('a sentence is placed with its translations to the left, to the right and below; on a phone they stand under it', async ({ page, isMobile }) => {
	await place(page, 'The book is on the table.');
	const s = await box(board(page).locator('.orig'));
	const [a, b, c] = [await box(card(page, 'ar')), await box(card(page, 'it')), await box(card(page, 'fa'))];
	if (isMobile) {
		for (const x of [a, b, c]) {
			expect(x.y).toBeGreaterThan(s.y + s.height);
			expect(x.x).toBeGreaterThanOrEqual(0);
			expect(x.x + x.width).toBeLessThanOrEqual(page.viewportSize()!.width);
		}
		expect(b.y).toBeGreaterThan(a.y + a.height);
		expect(c.y).toBeGreaterThan(b.y + b.height);
	} else {
		expect(a.x + a.width).toBeLessThan(b.x);
		expect(c.y).toBeGreaterThan(Math.max(a.y + a.height, b.y + b.height));
		expect(c.x).toBeGreaterThan(a.x + a.width);
		expect(c.x + c.width).toBeLessThan(b.x);
		for (const x of [a, b, c]) expect(x.y).toBeGreaterThan(s.y + s.height);
	}
	expect(await shown(card(page, 'it'))).toEqual(['Il libro è sul tavolo.']);
	// Nothing is joined until a translation is pointed at: the mouse may rest where a card came to stand.
	if (!isMobile) await page.mouse.move(2, 2);
	await expect(board(page).locator('.lines')).toHaveCount(0);
	await expect(page.getByText('Point at a translation, or tap it')).toBeVisible();
});

test('pointing at a translation joins each part to where it went and explains the difference, with its source', async ({ page, isMobile }) => {
	await place(page, 'The book is on the table.');
	const it_ = card(page, 'it');
	await point(page, isMobile, it_.locator('h2'));
	// the, book, is, on + the (one word: sul), table.
	await expect(board(page).locator('.lines path')).toHaveCount(6);
	await expect(it_.getByRole('button', { name: 'sul: on the' })).toBeVisible();
	const why = page.getByLabel('Explanation: Italian');
	await expect(why).toBeVisible();
	await expect(why.getByRole('link').first()).toHaveAttribute('href', /^https:/);
	// Each line ends at the parts it joins.
	const ends = await board(page).evaluate((el) => {
		const s = el.getBoundingClientRect();
		const k = s.width / (el as HTMLElement).offsetWidth;
		const chips = [...el.querySelectorAll('[data-chip^="to."]')].map((c) => c.getBoundingClientRect());
		return [...el.querySelectorAll('.lines circle')].every((c) => {
			const [x, y] = [s.left + Number(c.getAttribute('cx')) * k, s.top + Number(c.getAttribute('cy')) * k];
			return chips.some((r) => Math.abs((r.left + r.right) / 2 - x) < 2 && Math.abs(r.top - y) < 2);
		});
	});
	expect(ends).toBe(true);
	// Another translation takes over: Arabic has no word for "is", which stands apart and is explained.
	await point(page, isMobile, card(page, 'ar').locator('h2'));
	await expect(board(page).locator('.orig .chip.lone')).toHaveText('is');
	await expect(page.getByLabel('Explanation: Arabic')).toContainText('Not said in Arabic');
	await expect(page.getByLabel('Explanation: Italian')).toHaveCount(0);
	if (isMobile) {
		// It comes up to the sentence.
		await expect.poll(async () => (await box(card(page, 'ar'))).y).toBeLessThan((await box(card(page, 'it'))).y);
	}
	await page.keyboard.press('Escape');
});

test('a card turns to other translations, and a word order put first takes the links', async ({ page, isMobile }) => {
	await place(page, 'mio zio');
	const ar = card(page, 'ar');
	await expect(ar.locator('.n')).toHaveText('1/2');
	const first = await shown(ar);
	expect(first.length).toBeGreaterThan(2);
	// The first tap on a card that isn't open yet turns it too, though the card moves up.
	await ar.getByRole('button', { name: 'Next translation' }).click();
	await expect(ar.locator('.n')).toHaveText('2/2');
	expect(await shown(ar)).not.toEqual(first);
	await ar.getByRole('button', { name: 'Previous translation' }).click();
	expect(await shown(ar)).toEqual(first);
	// The last one goes first.
	await ar.getByRole('button', { name: `Put first: ${first.at(-1)}` }).click();
	await expect.poll(async () => (await shown(ar))[0]).toBe(first.at(-1));
	await expect(ar.locator('.row').first().locator('button.chip').first()).toBeVisible();
	// What is explained is that order, not the one that slid under the pointer.
	await page.waitForTimeout(400);
	await expect(page.getByLabel('Explanation: Arabic').locator('.order-said')).toHaveText(first.at(-1)!);
	await expect(board(page).locator('.lines path').first()).toBeAttached();
	// It is a step to undo, and it is there after a reload.
	await page.reload();
	await expect.poll(async () => (await shown(card(page, 'ar')))[0]).toBe(first.at(-1));
	// Dragged by its handle to the second place.
	if (!isMobile) {
		await page.waitForTimeout(400);
		const rows = card(page, 'ar').locator('.row');
		const [from, to] = [await box(rows.nth(0).locator('.grab')), await box(rows.nth(1))];
		await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
		await page.mouse.down();
		await page.mouse.move(from.x + from.width / 2, to.y + to.height * 0.8, { steps: 8 });
		await page.mouse.up();
		await expect.poll(async () => (await shown(card(page, 'ar')))[1]).toBe(first.at(-1));
		await page.keyboard.press('Control+z');
		await expect.poll(async () => (await shown(card(page, 'ar')))[0]).toBe(first.at(-1));
	}
});

test('pointing at a word order says what it changes', async ({ page, isMobile }) => {
	await place(page, 'mio zio');
	const en = card(page, 'en');
	const text = await shown(en);
	await point(page, isMobile, en.locator('.row').nth(1).locator('.says'));
	const why = page.getByLabel('Explanation: English');
	await expect(why.locator('.order-said')).toHaveText(text[1]);
	await expect(why.locator('.part').first().getByRole('link')).toBeVisible();
});

test('the setting shows every valid word order, and starts on the ones people use', async ({ page, isMobile }) => {
	await place(page, 'The book is on the table.');
	const ar = card(page, 'ar');
	expect(await shown(ar)).toEqual(['الكتاب على الطاولة.']);
	const menu = page.getByRole('button', { name: 'Expand menu' });
	if (await menu.isVisible()) await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	const circle = await openSetting(dialog, 'allOrders');
	await circle.getByRole('switch').click();
	await dialog.getByRole('button', { name: 'Back to the app' }).click();
	if (isMobile) await page.keyboard.press('Escape');
	expect(await shown(ar)).toEqual(['الكتاب على الطاولة.', 'على الطاولة الكتاب.']);
	await expect(ar.locator('.rare')).toHaveText('unusual');
});

test('all of it works from the keyboard', async ({ page, isMobile }) => {
	test.skip(isMobile, 'a keyboard');
	await place(page, 'mio zio');
	const ar = card(page, 'ar');
	// The keyboard is in use from the first Tab on.
	await page.keyboard.press('Tab');
	await ar.getByRole('button', { name: 'Next translation' }).focus();
	await expect(page.getByLabel('Explanation: Arabic')).toBeVisible();
	const order = await shown(ar);
	await ar.locator('.grab').first().focus();
	await page.keyboard.press('ArrowDown');
	await expect.poll(async () => (await shown(ar))[1]).toBe(order[0]);
	await expect(ar.locator('.row').nth(1).locator('.grab')).toBeFocused();
	// Along the parts of the first order: right to left, so the left arrow goes on.
	const chips = ar.locator('button.chip');
	await chips.first().focus();
	await page.keyboard.press('ArrowLeft');
	await expect(chips.nth(1)).toBeFocused();
	await expect(board(page).locator('.lines g.hot')).not.toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(board(page).locator('.lines')).toHaveCount(0);
});

test('the parts of a word in Arabic letters keep the shapes they have in one word', async ({ page }) => {
	await place(page, 'The book is on the table.');
	const row = card(page, 'ar').locator('.row').first();
	const [cut, whole] = await row.evaluate((el) => {
		const says = el.querySelector<HTMLElement>('.says')!;
		const chips = [...says.querySelectorAll<HTMLElement>('.chip')].slice(0, 2);
		const plain = document.createElement('span');
		plain.textContent = 'الكتاب';
		plain.style.cssText = 'display:inline-block';
		says.append(plain);
		const w = plain.offsetWidth;
		plain.remove();
		return [chips.reduce((a, c) => a + c.offsetWidth - parseFloat(getComputedStyle(c).paddingLeft) - parseFloat(getComputedStyle(c).paddingRight), 0), w];
	});
	expect(Math.abs(cut - whole)).toBeLessThan(4);
});

for (const locale of ['en', 'ar'])
	test(`a sentence has no accessibility faults and names what it is (${locale})`, async ({ page, isMobile }) => {
		await place(page, 'The book is on the table.', locale);
		await point(page, isMobile, card(page, 'fa').locator('h2'));
		await expect(board(page).locator('.why')).toBeVisible();
		const r = await new AxeBuilder({ page }).include('.sent').analyze();
		expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
	});

test('the list has the sentence and its translations as text; its cross takes it off the board', async ({ page, isMobile }) => {
	await place(page, 'The book is on the table.');
	if (!isMobile) {
		await page.getByRole('button', { name: 'List', exact: true }).click();
		await expect(page.locator('.list-view').getByRole('heading', { name: /The book is on the table/ })).toBeVisible();
		await expect(page.locator('.list-view').getByText('Il libro è sul tavolo.')).toBeVisible();
		await page.locator('.list-view .back').click();
	}
	await board(page).locator('.orig .hc-x').last().click();
	await expect(board(page)).toHaveCount(0);
});

test('on a phone a finger that moves on a card moves the board, and opens nothing', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'one column');
	await place(page, 'The book is on the table.');
	const title = card(page, 'it').locator('h2');
	const at = await box(title);
	await swipe(page, { x: at.x + 20, y: at.y + 10 }, -120);
	expect((await box(title)).y).toBeCloseTo(at.y - 120, -1);
	await expect(board(page).locator('.lines')).toHaveCount(0);
	await title.tap();
	await expect(board(page).locator('.lines')).toHaveCount(1);
});
