import { expect, test, type Locator, type Page } from '@playwright/test';
import { openSetting } from './settings';

const HINTS = ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen', 'circle-canvas-tip'];
test.beforeEach(async ({ page }) => {
	await page.addInitScript((keys) => {
		for (const k of keys) localStorage.setItem(k, '1');
		localStorage.setItem('dl-auto', '0');
	}, HINTS);
});
async function settings(page: Page): Promise<Locator> {
	await page.goto('/en/canvas/');
	await page.waitForLoadState('networkidle');
	const menu = page.getByRole('button', { name: 'Expand menu' });
	if (await menu.isVisible()) await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await expect(dialog.getByRole('tab', { name: 'Customization' })).toBeVisible();
	await expect(dialog.locator('.disc').first()).toBeVisible();
	return dialog;
}
const middle = async (l: Locator) => {
	const b = (await l.boundingBox())!;
	return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 };
};
const drag = async (page: Page, l: Locator, dx: number, dy: number) => {
	const at = await middle(l);
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.move(at.x + dx, at.y + dy, { steps: 6 });
	await page.mouse.up();
	await page.waitForTimeout(350);
};

/** No two circles overlap, and no heading is under one. */
const overlapping = (d: Locator) =>
	d.locator('.disc, .stage h3').evaluateAll((els) => {
		const b = els.map((e) => ({ n: e.getAttribute('data-key') ?? e.textContent, disc: e.classList.contains('disc'), r: e.getBoundingClientRect() }));
		const out: string[] = [];
		for (const [i, p] of b.entries())
			for (const q of b.slice(i + 1)) {
				if (!p.disc && !q.disc) continue;
				const [c, o] = p.disc ? [p, q] : [q, p];
				const x = c.r.x + c.r.width / 2;
				const y = c.r.y + c.r.height / 2;
				const far = o.disc ? Math.hypot(x - o.r.x - o.r.width / 2, y - o.r.y - o.r.height / 2) - o.r.width / 2 : Math.hypot(Math.max(o.r.left - x, 0, x - o.r.right), Math.max(o.r.top - y, 0, y - o.r.bottom));
				if (far < c.r.width / 2 - 1) out.push(`${p.n} and ${q.n}`);
			}
		return out;
	});
const places = (d: Locator) => d.locator('.disc').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-key')} ${['x', 'y', 'width'].map((k) => Math.round(e.getBoundingClientRect()[k as 'x'])).join()}`));
const again = (d: Page | Locator) => d.getByRole('button', { name: 'Return the canvas to its original shape' });
const tabOf = (d: Locator, name: string) => d.getByRole('tab', { name, exact: true });

test('every settings tab is a canvas of its own, each setting a circle on it that overlaps no other', async ({ page }) => {
	const d = await settings(page);
	const { width, height } = page.viewportSize()!;
	await expect.poll(() => d.boundingBox()).toEqual({ x: 0, y: 0, width, height });
	for (const [name, n] of [['Customization', 19], ['Languages', 5], ['Accessibility', 5], ['Account', 1], ['Licensing', 2], ['About', 14]] as const) {
		await tabOf(d, name).click();
		await expect(d.getByRole('tabpanel', { name })).toBeVisible();
		await expect(d.locator('.disc')).toHaveCount(n);
		await page.waitForTimeout(400);
		expect(await overlapping(d), name).toEqual([]);
		await expect(again(d)).toHaveCount(0);
	}
	// The arrow keys go from tab to tab.
	await tabOf(d, 'About').press('ArrowRight');
	await expect(tabOf(d, 'Customization')).toBeFocused();
	await expect(d.locator('.disc')).toHaveCount(19);
	await d.getByRole('button', { name: 'Back to the app' }).click();
	await expect(d).toBeHidden();
	await expect(page.getByRole('button', { name: 'Advanced settings' })).toBeFocused();
});

test('a press opens a circle where it stands: the others make room, and a second press or one beside it closes it', async ({ page }) => {
	const d = await settings(page);
	await page.waitForTimeout(300);
	const before = await places(d);
	const font = d.getByRole('button', { name: 'Font', exact: true });
	await font.click();
	await expect(font).toHaveAttribute('aria-expanded', 'true');
	await expect(d.getByText('The letters of the whole app, in every language.')).toBeVisible();
	await d.getByRole('combobox', { name: 'Font' }).selectOption('classic');
	await page.waitForTimeout(300);
	expect(await overlapping(d)).toEqual([]);
	// Opened is not changed: there is nothing to put back.
	await expect(again(d)).toHaveCount(0);
	await font.press('Enter');
	await expect(font).toHaveAttribute('aria-expanded', 'false');
	await d.getByRole('button', { name: 'Recenter' }).click();
	await page.waitForTimeout(350);
	expect(await places(d)).toEqual(before);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('look') ?? '{}').font)).toBe('classic');
});

test('circles are moved, resized and hidden, and the button at the top right puts them all back; what is set stays', async ({ page }) => {
	const d = await settings(page);
	await page.waitForTimeout(300);
	const before = await places(d);
	const colors = await openSetting(d, 'palette');
	await colors.getByRole('combobox').selectOption({ index: 1 });
	// Moved by the symbol on its edge.
	const was = await middle(colors);
	await drag(page, d.getByRole('button', { name: 'Move Colors' }), 40, 110);
	expect((await middle(colors)).y - was.y).toBeGreaterThan(60);
	expect(await overlapping(d)).toEqual([]);
	const back = again(d);
	await expect(back).toBeVisible();
	const b = (await back.boundingBox())!;
	expect(b.x + b.width).toBeGreaterThan(page.viewportSize()!.width - 30);
	expect(b.y).toBeLessThan(40);
	await expect(d.locator('.hint-say')).toHaveText('Return the canvas to its original shape');
	await back.click();
	await page.waitForTimeout(400);
	expect(await places(d)).toEqual(before);
	await expect(back).toHaveCount(0);

	// Resized by the dot: smaller, it holds less.
	await openSetting(d, 'font');
	const font = d.locator('.disc[data-key=font]');
	const big = (await middle(font)).r;
	await drag(page, d.getByRole('slider', { name: 'Size of Font' }), -60, -60);
	expect((await middle(font)).r).toBeLessThan(big - 30);
	expect(await overlapping(d)).toEqual([]);
	await d.getByRole('slider', { name: 'Size of Font' }).press('ArrowUp');

	// Hidden: only the circle goes.
	await openSetting(d, 'palette');
	await d.getByRole('button', { name: 'Hide Colors' }).click();
	await expect(d.getByRole('button', { name: 'Colors', exact: true })).toHaveCount(0);
	await expect(d.locator('.hint-say')).toContainText('The setting itself stays as it is.');
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('look')!).palette)).not.toBe('standard');
	await back.click();
	await page.waitForTimeout(400);
	expect(await places(d)).toEqual(before);
});

test('a tab that is left, or settings that are closed, come back in their original shape', async ({ page, isMobile }) => {
	const d = await settings(page);
	await page.waitForTimeout(300);
	const before = await places(d);
	await openSetting(d, 'font');
	await d.getByRole('button', { name: 'Hide Font' }).click();
	await expect(d.locator('.disc')).toHaveCount(18);
	await tabOf(d, 'Languages').click();
	await expect(again(d)).toHaveCount(0);
	await tabOf(d, 'Customization').click();
	await page.waitForTimeout(400);
	expect(await places(d)).toEqual(before);
	await openSetting(d, 'palette');
	await d.getByRole('button', { name: 'Hide Colors' }).click();
	await d.getByRole('button', { name: 'Back to the app' }).click();
	const menu = page.getByRole('button', { name: 'Expand menu' });
	if (isMobile && (await menu.getAttribute('aria-expanded')) === 'false') await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	await page.waitForTimeout(500);
	expect(await places(d)).toEqual(before);
	await expect(again(d)).toHaveCount(0);
});

test('everything on a circle works from the keyboard, and the focus goes on after a circle is hidden', async ({ page }) => {
	const d = await settings(page);
	await page.waitForTimeout(300);
	const font = d.getByRole('button', { name: 'Font', exact: true });
	await font.focus();
	await page.keyboard.press('Enter');
	await page.keyboard.press('Tab');
	await expect(d.getByRole('combobox', { name: 'Font' })).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(d.getByRole('button', { name: 'Move Font' })).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(again(d)).toBeVisible();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(font).toHaveCount(0);
	await expect(d.getByRole('button', { name: 'Colors', exact: true })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(d).toBeHidden();
});

test('Account and Licensing show their words in a note, and About opens notes that Escape closes one at a time', async ({ page }) => {
	const d = await settings(page);
	await tabOf(d, 'Licensing').click();
	await expect(d.getByRole('group', { name: 'Licensing', exact: true })).toContainText('CC BY-SA 4.0');
	await expect(d.getByRole('group', { name: 'Licensing', exact: true })).toBeInViewport({ ratio: 0.99 });
	await expect(d.getByRole('link')).toHaveAttribute('href', /credits/);
	await tabOf(d, 'Account').click();
	await expect(d.getByRole('group', { name: 'Account', exact: true })).toBeInViewport({ ratio: 0.99 });
	await tabOf(d, 'About').click();
	await expect(d.getByRole('link', { name: 'Help' })).toHaveCount(0);
	await d.getByRole('button', { name: 'Contact', exact: true }).press('Enter');
	const note = d.getByRole('group', { name: 'Contact', exact: true });
	await expect(note.getByRole('link')).toHaveAttribute('href', /^mailto:/);
	await expect(note).toBeInViewport({ ratio: 0.95 });
	await page.keyboard.press('Escape');
	await expect(note).toHaveCount(0);
	await expect(d).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(d).toBeHidden();
});

test('About and its pages are canvases of circles and notes; none of their circles overlap, and what is hidden comes back', async ({ page }) => {
	for (const path of ['about', 'credits', 'etymology', 'contribute', 'words']) {
		await page.goto(`/en/${path}/`);
		await page.waitForLoadState('networkidle');
		await expect(page.locator('.plane .disc').first()).toBeVisible();
		await page.waitForTimeout(600);
		expect(await overlapping(page.locator('main')), path).toEqual([]);
		await expect(page.locator('main a[href*="/help/"]')).toHaveCount(0);
	}
	const add = page.getByRole('button', { name: 'Add a word', exact: true });
	await page.getByRole('button', { name: /^Arabic/ }).focus();
	const n = await page.locator('.disc').count();
	await page.getByRole('button', { name: /^Hide Arabic/ }).press('Enter');
	await expect(page.locator('.disc')).toHaveCount(n - 1);
	await again(page).click();
	await expect(page.locator('.disc')).toHaveCount(n);
	await expect(add).toHaveCount(1);
});

test('About counts only real links, and as shared only the meanings of two languages, in every language', async ({ page, request }) => {
	const { counts } = await (await request.get('/data/manifest.json')).json();
	const real = counts.links_by_status.proposed + counts.links_by_status.approved;
	for (const locale of ['en', 'ar', 'it', 'fa']) {
		await page.goto(`/${locale}/about/`);
		// The digits of the page's own language, whatever separates them.
		const shown = async (key: string) => Number([...((await page.locator(`.disc[data-key="${key}"]`).innerText()).match(/\p{Nd}/gu) ?? [])].map((d) => (d > '9' ? (d.codePointAt(0)! & 15) : d)).join(''));
		await expect.poll(() => shown('links'), locale).toBe(real);
		await expect.poll(() => shown('concepts'), locale).toBe(counts.shared_concepts);
	}
});

test('contributing: a circle picks what to add, and what is written shows in the circle beside it', async ({ page }) => {
	await page.goto('/en/contribute/');
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'An etymology', exact: true }).click();
	await expect(page.getByRole('button', { name: 'An etymology', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('textbox', { name: 'Word', exact: true }).fill('dental');
	await page.getByRole('textbox', { name: 'Form', exact: true }).fill('dentalis');
	await page.getByRole('button', { name: 'Add an older step' }).press('Enter');
	await page.getByRole('textbox', { name: 'Form', exact: true }).last().fill('dens');
	await expect(page.locator('.disc[data-key=look]')).toContainText('dental');
	await expect(page.locator('.disc[data-key^=old]')).toHaveText([/dentalis/, /dens.*oldest/]);
	await page.waitForTimeout(300);
	expect(await overlapping(page.locator('main'))).toEqual([]);
	await page.getByRole('textbox', { name: 'Word', exact: true }).press('Enter');
	await expect(page.getByText('This is only a preview: nothing was sent.')).toBeAttached();
});

test('all words: a language’s circle looks in that one only, and each word found is a circle that opens it', async ({ page }) => {
	await page.goto('/en/words/');
	await page.waitForLoadState('networkidle');
	await page.getByRole('searchbox', { name: 'Search words' }).fill('casa');
	const found = page.locator('.disc a.whole');
	await expect(found.first()).toBeAttached();
	await expect(page.getByRole('link', { name: 'casa, Italian' })).toHaveAttribute('href', /\?w=it%3Acasa/);
	await page.getByRole('button', { name: /^English/ }).click();
	await expect(page.getByRole('button', { name: /^English/ })).toHaveAttribute('aria-pressed', 'true');
	await expect(page.getByRole('link', { name: 'casa, Italian' })).toHaveCount(0);
});

test('resting on a quick setting explains it beside the row: neither over its x nor over the canvas above', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'A finger does not rest on a button');
	await page.addInitScript(() => localStorage.setItem('advanced-settings', JSON.stringify({ quick: ['bubbles', 'ownPathOnly', 'hideOld'], v: 2 })));
	await page.goto('/en/canvas/');
	await page.waitForLoadState('networkidle');
	const item = page.locator('.quick [data-opt=ownPathOnly]');
	await item.locator('.q-btn').hover();
	const x = item.locator('.q-x');
	await expect(x).toHaveCSS('opacity', '1');
	await expect(page.locator('.q-hint')).toHaveCount(0);
	const hint = page.locator('.q-hint');
	await expect(hint).toBeVisible();
	await page.waitForTimeout(250);
	const [h, xb, row] = await Promise.all([hint, x, page.locator('.cluster.quick')].map(async (l) => (await l.boundingBox())!));
	expect(h.x + h.width).toBeLessThanOrEqual(row.x);
	expect(h.y + h.height).toBeLessThanOrEqual(row.y + row.height + 1);
	expect(h.height).toBeLessThan(90);
	expect(xb.x).toBeGreaterThan(h.x + h.width);
	await x.click();
	await expect(item).toHaveCount(0);
	await expect(hint).toHaveCount(0);
});

test('help: comparing words is done, not shown: add one, add another, pull them apart', async ({ page, isMobile }) => {
	await page.goto('/en/help/');
	await page.waitForLoadState('networkidle');
	const demo = page.locator('.player');
	const line = demo.locator('.line');
	const add = demo.getByRole('button', { name: 'Add +' });
	await expect(line).toContainText('Add a word.');
	await add.click();
	await demo.getByRole('button', { name: /^head/ }).click();
	await expect(line).toContainText('Add another');
	await add.click();
	await demo.getByRole('button', { name: /^رأس/ }).click();
	await expect(line).toContainText('Drag one away');
	await expect(demo.getByRole('list', { name: 'head, رأس' }).getByRole('button')).toHaveCount(2);
	await demo.scrollIntoViewIfNeeded();
	const by = page.viewportSize()!.width * 0.3;
	await drag(page, demo.getByRole('button', { name: 'Move رأس', exact: true }), isMobile ? 0 : by, isMobile ? 130 : 0);
	await expect(demo.getByRole('list', { name: 'head, رأس' })).toHaveCount(0);
	await expect(line).toContainText('✓');
	// The last step's button goes on to the next screen.
	await demo.getByRole('button', { name: 'Translate a word' }).last().click();
	await expect(line).toContainText('Pick a word and a language');
});

test('help: on the study board, things that are linked move together', async ({ page }) => {
	await page.goto('/en/help/');
	await page.waitForLoadState('networkidle');
	const demo = page.locator('.player');
	await demo.getByRole('button', { name: 'Study board', exact: true }).first().click();
	await demo.getByRole('button', { name: 'Choose what to add' }).click();
	await demo.getByRole('button', { name: 'Word', exact: true }).click();
	const frame = demo.getByRole('group', { name: 'Study board' });
	await frame.scrollIntoViewIfNeeded();
	const f = (await frame.boundingBox())!;
	await page.mouse.click(f.x + f.width * 0.9, f.y + f.height * 0.8);
	await expect(demo.locator('.circle')).toHaveCount(2);
	const link = demo.getByRole('button', { name: 'Link things' });
	await expect(link).toHaveCount(0);
	await demo.locator('.bigword').first().click();
	await link.click();
	await demo.locator('.bigword').last().click();
	await demo.getByRole('button', { name: 'Link them' }).click();
	await frame.evaluate((e) => e.scrollIntoView({ block: 'center' }));
	const before = await Promise.all([0, 1].map((i) => middle(demo.locator('.circle').nth(i))));
	await drag(page, demo.getByRole('button', { name: 'Move رأس', exact: true }), 0, 24);
	const after = await Promise.all([0, 1].map((i) => middle(demo.locator('.circle').nth(i))));
	for (const i of [0, 1]) expect(after[i].y - before[i].y).toBeGreaterThan(15);
});

test('help: a number lights its part, and folds the tree when its part is folded steps', async ({ page }) => {
	await page.goto('/en/help/');
	await page.waitForLoadState('networkidle');
	const board = page.locator('.figure').first();
	await board.getByRole('button', { name: 'Show part 3: The shared part' }).last().click();
	await expect(board.locator('.lit')).toBeVisible();
	const tree = page.locator('.duo');
	await expect(tree.getByRole('button', { name: 'Show 3 earlier steps' })).toHaveCount(0);
	await tree.locator('.parts').getByRole('button').nth(8).click();
	await expect(tree.getByRole('button', { name: 'Show 3 earlier steps' })).toBeVisible();
	await tree.getByRole('button', { name: 'Show the older steps' }).click();
	await expect(tree.getByRole('button', { name: /^\*kap-/ })).toBeVisible();
	await tree.getByRole('button', { name: 'inherited' }).click();
	await expect(tree.getByRole('status')).toContainText('Passed down');
});

test('text a machine translated carries a letter of the app’s language with a spark, and screen readers hear what it says', async ({ page }) => {
	const drawn: Record<string, string | null> = {};
	for (const [locale, says] of [
		['ar', 'مترجم آليًا'],
		['fa', 'ترجمهٔ ماشینی'],
		['it', 'tradotto automaticamente']
	] as const) {
		await page.goto(`/${locale}/?w=en%3Ahead`);
		const mark = page.locator('.marker[data-mark="mt"]').first();
		await expect(mark).toBeAttached({ timeout: 15_000 });
		await expect(mark.locator('.sr-only')).toHaveText(`(${says})`);
		await expect(mark.locator('svg')).toHaveAttribute('aria-hidden', 'true');
		// The letter, and the spark.
		await expect(mark.locator('svg path')).toHaveCount(2);
		drawn[locale] = await mark.locator('svg path').first().getAttribute('d');
	}
	expect(drawn.fa).toBe(drawn.ar);
	expect(drawn.it).not.toBe(drawn.ar);
});
