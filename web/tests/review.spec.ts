import { expect, test, type Page } from '@playwright/test';
import { openSetting } from './settings';

/** The fixes from the Dec 20 review: undo and redo, the save button, show-only filters, linking, moving a meaning, pocket words. */

const EYE_PAIR = '/en/?w=ar%3A%D8%B9%D9%8A%D9%86,en%3Aeye'; // عين and eye

async function ready(page: Page, path = EYE_PAIR) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
}

const controls = (page: Page) => page.locator('.controls');

test('undo and redo sit first in the toolbar and step through changes', async ({ page }) => {
	await ready(page);
	await controls(page).getByRole('button', { name: 'Clear the diagram' }).click();
	await expect(page.locator('.bigword')).toHaveCount(0);
	const undo = controls(page).getByRole('button', { name: 'Undo the last change' });
	const redo = controls(page).getByRole('button', { name: 'Redo the change' });
	await undo.click();
	await expect(page.locator('.bigword')).toHaveCount(2);
	await expect(redo).toBeEnabled();
	await redo.click();
	await expect(page.locator('.bigword')).toHaveCount(0);
	// The keyboard does the same.
	await page.locator('main').first().click({ position: { x: 5, y: 5 }, force: true });
	await page.keyboard.press('ControlOrMeta+z');
	await expect(page.locator('.bigword')).toHaveCount(2);
	// Redo comes before Undo, and both before delete and save.
	const labels = await controls(page).locator('button[aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
	const at = (name: string) => labels.findIndex((l) => l?.startsWith(name));
	expect(at('Redo the change')).toBeLessThan(at('Undo the last change'));
	expect(at('Undo the last change')).toBeLessThan(at('Clear the diagram'));
	expect(at('Clear the diagram')).toBeLessThan(at('Save this diagram'));
});

test('the save button fills once saved, and goes back after a change', async ({ page }) => {
	await ready(page, '/en/?w=en%3Aeye');
	await controls(page).getByRole('button', { name: 'Save this diagram' }).click();
	const saved = controls(page).getByRole('button', { name: /^Saved/ });
	await expect(saved).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: 'Move eye', exact: true }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(controls(page).getByRole('button', { name: 'Save this diagram' })).toHaveAttribute('aria-pressed', 'false');
	// Undo brings back the saved canvas, and the button shows it is saved again.
	await controls(page).getByRole('button', { name: 'Undo the last change' }).click();
	await expect(saved).toHaveAttribute('aria-pressed', 'true');
});

test('Sort shows only the meanings with the picked tag, with no strike line', async ({ page }) => {
	await ready(page);
	const count = await page.locator('.meaning').count();
	await controls(page).getByRole('button', { name: 'Sort' }).click();
	const panel = page.locator('#filter-panel');
	const box = panel.getByRole('checkbox').first();
	await box.check();
	await expect(box).toBeChecked();
	await expect.poll(() => page.locator('.meaning').count()).toBeLessThan(count);
	// Those with the tag stay: hiding every one would pass the line above too.
	await expect.poll(() => page.locator('.meaning').count()).toBeGreaterThan(0);
	const label = panel.locator('label.filter-chip').first();
	expect(await label.evaluate((el) => getComputedStyle(el).textDecorationLine)).not.toContain('line-through');
	await panel.getByRole('button', { name: 'Show all' }).click();
	await expect(box).not.toBeChecked();
	await expect.poll(() => page.locator('.meaning').count()).toBe(count);
});

test('linked circles move together', async ({ page }) => {
	await ready(page);
	// The button comes with a circle picked.
	await expect(controls(page).getByRole('button', { name: 'Link things' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Move eye', exact: true }).focus();
	await controls(page).getByRole('button', { name: 'Link things' }).click();
	// The circle it was pressed for is picked already.
	await page.getByRole('button', { name: 'Pick عين to link', exact: true }).focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Link them' }).click();
	const other = page.locator('.bigword').nth(0);
	const before = (await other.boundingBox())!;
	await page.getByRole('button', { name: 'Move eye', exact: true }).focus();
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
	await expect.poll(async () => (await other.boundingBox())!.y).toBeGreaterThan(before.y + 10);
});

test('a meaning moves after a hold, inside its own part of the diagram; on a phone the canvas moves instead', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'Meanings stay in place on a phone: tests/dec27.spec.ts');
	await ready(page);
	// A meaning that nothing covers, and a place with room for it in its own part: on a full one it goes to the nearest free place.
	const all = page.locator('button.meaning:not(.shared)');
	const go = await all.evaluateAll((els) => {
		const box = (e: Element) => e.getBoundingClientRect();
		const rings = [...document.querySelectorAll('.board .ring circle')].map(box).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }));
		const things = [...document.querySelectorAll('.board button, .board .bubble, .controls, .tools')].filter((e) => !e.closest('.ring') && box(e).width);
		for (const [i, e] of els.entries()) {
			const r = box(e);
			const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
			if (!e.contains(document.elementFromPoint(cx, cy))) continue;
			const others = things.filter((o) => o !== e && !e.contains(o)).map(box);
			const within = (x: number, y: number) => rings.map((c) => Math.hypot(x - c.x, y - c.y) < c.r - 12).join();
			const without = (x: number, y: number) => rings.map((c) => Math.hypot(x - c.x, y - c.y) < c.r + 12).join();
			const part = within(cx, cy);
			for (let d = 15; d <= 240; d += 5)
				for (let a = 0; a < 24; a++) {
					const [dx, dy] = [d * Math.cos((a * Math.PI) / 12), d * Math.sin((a * Math.PI) / 12)];
					const corners = [r.left, r.right].flatMap((x) => [r.top, r.bottom].map((y) => [x + dx, y + dy] as const));
					if (!corners.every(([x, y]) => within(x, y) === part && without(x, y) === part)) continue;
					if (others.some((o) => o.left < r.right + dx + 10 && o.right > r.left + dx - 10 && o.top < r.bottom + dy + 10 && o.bottom > r.top + dy - 10)) continue;
					return { i, dx, dy };
				}
		}
		return null;
	});
	expect(go).toBeTruthy();
	const m = all.nth(go!.i);
	const text = (await m.textContent())!.trim();
	const b = (await m.boundingBox())!;
	await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
	await page.mouse.down();
	await page.waitForTimeout(500);
	await page.mouse.move(b.x + b.width / 2 + go!.dx, b.y + b.height / 2 + go!.dy, { steps: 6 });
	await expect(page.locator('.held')).toHaveCount(1);
	await page.mouse.up();
	await expect(page.locator('.held')).toHaveCount(0);
	// The same meaning is still there, and no card opened from the hold, nor from the mouse resting on it after the drop.
	await page.waitForTimeout(500);
	await expect(page.locator('button.meaning', { hasText: text }).first()).toBeVisible();
	// It is where it was put, not back in its old place.
	await expect(page.getByRole('status').filter({ hasText: /^Moved .+\.$/ })).toBeAttached();
	const now = (await page.locator('button.meaning:not(.shared)', { hasText: text }).first().boundingBox())!;
	expect(Math.hypot(now.x + now.width / 2 - (b.x + b.width / 2 + go!.dx), now.y + now.height / 2 - (b.y + b.height / 2 + go!.dy))).toBeLessThan(2);
	await expect(page.locator('#card-panel:not([inert])')).toBeHidden();
});

test('words in a pocket stand side by side in rows, not on top of each other', async ({ page }) => {
	await ready(page, '/en/across/?x=ar%3A%D8%A8%D9%82%D8%B1~fa');
	const words = page.locator('.pk-words > li');
	await expect.poll(() => words.count()).toBeGreaterThan(1);
	const lists = await page.locator('.pk-words').evaluateAll((els) =>
		els.map((ul) => [...ul.children].map((li) => li.getBoundingClientRect()).map((r) => [r.left, r.right, r.top, r.bottom]).filter((r) => r[1] > r[0]))
	);
	for (const ws of lists)
		for (const [i, a] of ws.entries()) for (const b of ws.slice(i + 1)) expect(a[1] <= b[0] + 1 || b[1] <= a[0] + 1 || a[3] <= b[2] + 1 || b[3] <= a[2] + 1).toBe(true);
});

test('the quick-setting hint closes on the first click', async ({ page, isMobile }) => {
	await ready(page, '/en/?w=en%3Aeye');
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await openSetting(dialog, 'ipaUnder');
	await dialog.getByRole('switch', { name: 'IPA under each word' }).check();
	await dialog.getByRole('checkbox', { name: 'Add to the screen: IPA under each word' }).check();
	// The first Escape closes the circle, the next the settings.
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	if (isMobile) await page.keyboard.press('Escape');
	const hint = page.getByText('is now on the canvas', { exact: false });
	await expect(hint).toBeVisible();
	const quick = page.getByRole('group', { name: 'Quick settings' });
	await quick.getByRole('button', { name: 'IPA under each word', exact: true }).click();
	await expect(hint).toBeHidden();
	await expect(quick.getByRole('button', { name: 'IPA under each word', exact: true })).toHaveAttribute('aria-pressed', 'false');
});
