import { expect, test, type Locator, type Page } from '@playwright/test';
import { openBubble } from './settings';

const HINTS = ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'];
test.beforeEach(async ({ page }) => {
	await page.addInitScript((keys) => {
		for (const k of keys) localStorage.setItem(k, '1');
		localStorage.setItem('dl-auto', '0');
	}, HINTS);
});
async function settings(page: Page): Promise<Locator> {
	await page.goto('/en/canvas/?nobar=1');
	await page.waitForLoadState('networkidle');
	const menu = page.getByRole('button', { name: 'Expand menu' });
	if (await menu.isVisible()) await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await expect(dialog.getByRole('heading', { name: 'Customization' })).toBeVisible();
	return dialog;
}
const middle = async (l: Locator) => {
	const b = (await l.boundingBox())!;
	return { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 };
};
const ring = (d: Locator, tab: string) => middle(d.locator(`[data-tab=${tab}] > .ring`));
const gap = (a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
const drag = async (page: Page, l: Locator, dx: number, dy: number) => {
	const at = await middle(l);
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.move(at.x + dx, at.y + dy, { steps: 6 });
	await page.mouse.up();
	await page.waitForTimeout(350);
};

test('settings fill the screen as a canvas: a back arrow, and tabs as circles that overlap only where they share options', async ({ page }) => {
	const d = await settings(page);
	const { width, height } = page.viewportSize()!;
	await expect.poll(() => d.boundingBox()).toEqual({ x: 0, y: 0, width, height });
	const tabs = ['customization', 'accessibility', 'languages', 'about', 'account', 'licensing'];
	const at = await Promise.all(tabs.map((t) => ring(d, t)));
	for (const [i, a] of at.entries())
		for (const [j, b] of at.entries()) {
			if (j <= i) continue;
			if (i === 0 && j === 1) expect(gap(a, b)).toBeLessThan(-20);
			else expect(gap(a, b), `${tabs[i]} and ${tabs[j]}`).toBeGreaterThan(0);
		}
	await d.getByRole('button', { name: 'Back to the app' }).click();
	await expect(d).toBeHidden();
	await expect(page.getByRole('button', { name: 'Advanced settings' })).toBeFocused();
});

test('pulled apart, both circles have the options they shared; pushed together or put back, they share them again', async ({ page, isMobile }) => {
	const d = await settings(page);
	const grip = d.getByRole('button', { name: 'Move Accessibility' });
	const font = d.getByRole('button', { name: 'Font', exact: true });
	await expect(font).toHaveCount(1);
	const back = d.getByRole('button', { name: 'Put everything back' });
	await expect(back).toBeDisabled();
	const far = page.viewportSize()!.height * (isMobile ? 0.2 : 0.3);
	await drag(page, grip, isMobile ? 0 : 150, far);
	await expect(font).toHaveCount(2);
	expect(gap(await ring(d, 'customization'), await ring(d, 'accessibility'))).toBeGreaterThan(0);
	// Let go over the other circle, they are one diagram again.
	const c = await ring(d, 'customization');
	const a = await ring(d, 'accessibility');
	await drag(page, grip, (c.x - a.x) * 0.6, (c.y - a.y) * 0.6);
	await expect(font).toHaveCount(1);
	await back.click();
	await expect(back).toBeDisabled();
	// From the keyboard too.
	await grip.focus();
	await page.keyboard.press('Shift+ArrowDown');
	await page.keyboard.press('Shift+ArrowDown');
	await page.keyboard.press('Shift+ArrowDown');
	await expect(font).toHaveCount(2);
});

test('a circle dropped on one it shares nothing with goes to a free place beside it', async ({ page }) => {
	const d = await settings(page);
	const about = await ring(d, 'about');
	const lang = await ring(d, 'languages');
	await drag(page, d.getByRole('button', { name: 'Move Languages' }), about.x - lang.x, about.y - lang.y);
	expect(gap(await ring(d, 'about'), await ring(d, 'languages'))).toBeGreaterThan(0);
});

test('an option switches on its own circle, and About opens notes that Escape closes one at a time', async ({ page }) => {
	const d = await settings(page);
	await openBubble(d, 'Words');
	const ipa = d.getByRole('switch', { name: 'IPA under each word' });
	await ipa.check();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('advanced-settings')!).ipaUnder)).toBe(true);
	await d.getByRole('button', { name: 'Recenter' }).click();
	await page.waitForTimeout(350);
	await d.getByRole('button', { name: 'About', exact: true }).click();
	await page.waitForTimeout(350);
	await d.getByRole('button', { name: 'Contact', exact: true }).click();
	const note = d.getByRole('group', { name: 'Contact', exact: true });
	await expect(note.getByRole('link')).toHaveAttribute('href', /^mailto:/);
	await expect(note).toBeInViewport({ ratio: 0.95 });
	await page.keyboard.press('Escape');
	await expect(note).toHaveCount(0);
	await expect(d).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(d).toBeHidden();
});

test('resting on a quick setting explains it beside the row: neither over its x nor over the canvas above', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'A finger does not rest on a button');
	await page.addInitScript(() => localStorage.setItem('advanced-settings', JSON.stringify({ quick: ['bubbles', 'ownPathOnly', 'hideOld'], v: 2 })));
	await page.goto('/en/canvas/?nobar=1');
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
	await page.goto('/en/help/?nobar=1');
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
	await page.goto('/en/help/?nobar=1');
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
	await page.goto('/en/help/?nobar=1');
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
