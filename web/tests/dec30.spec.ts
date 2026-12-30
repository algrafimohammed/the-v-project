import { expect, test, type Page } from '@playwright/test';

/** What the review of main found (December 30), each as a person would meet it. */

const quiet = (page: Page) =>
	page.addInitScript(() => ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'].forEach((k) => localStorage.setItem(k, '1')));
const world = (page: Page) => page.locator('.plane .world:not(.hcard)').evaluate((e) => ((m) => [m.a, m.e, m.f])(new DOMMatrix(getComputedStyle(e).transform)));
/** Waits until the canvas has come to rest. */
async function still(page: Page) {
	let last = '';
	await expect.poll(async () => { const now = JSON.stringify(await world(page)); const same = now === last; last = now; return same; }, { intervals: [400] }).toBe(true);
	return world(page);
}

test('on a computer with a touch screen a finger that starts on a meaning moves the canvas, and a mouse still moves the meaning', async ({ page, isMobile }) => {
	test.skip(isMobile, 'A phone has no mouse');
	await quiet(page);
	await page.goto('/en/?w=en%3Aeye');
	await expect(page.locator('.bigword')).toHaveText('eye');
	const was = await still(page);
	const at = await page.locator('.region .meaning').evaluateAll((els) => {
		for (const e of els) {
			const r = e.getBoundingClientRect();
			const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
			if (r.width && e.contains(document.elementFromPoint(x, y))) return { x, y };
		}
		return null;
	});
	expect(at).not.toBeNull();
	const cdp = await page.context().newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at!.y }] });
	await touch('touchStart', at!.x);
	for (let i = 1; i <= 6; i++) await touch('touchMove', at!.x + i * 10);
	await touch('touchEnd', at!.x);
	const moved = await still(page);
	expect(moved[1] - was[1]).toBeGreaterThan(25);
	// The mouse: the canvas stays, and the meaning is held.
	await page.mouse.move(at!.x + 60, at!.y);
	await page.mouse.down();
	await page.mouse.move(at!.x + 80, at!.y, { steps: 4 });
	await expect(page.locator('.region li.held')).toHaveCount(1);
	await page.mouse.up();
	expect(await still(page)).toEqual(moved);
});

for (const [locale, way] of [['en', 'left to right'], ['ar', 'right to left']] as const)
	test(`what is linked with a card keeps its place beside it as the card grows, ${way}`, async ({ page }) => {
		await quiet(page);
		await page.addInitScript(() =>
			localStorage.getItem('layout:canvas') || localStorage.setItem(
				'layout:canvas',
				JSON.stringify({
					circles: [{ uid: 'c1', kind: 'w', id: 'en:eye', x: -900, y: 0, s: 1 }],
					lastUid: 'c1',
					extras: [
						{ uid: 'k1', kind: 'card', x: 0, y: 0, w: 640, h: 800, g: 'g1', card: { k: 'word', id: 'en:eye', s: 2, w: 320 } },
						{ uid: 'n1', kind: 'note', x: 1000, y: 0, w: 200, h: 120, g: 'g1', text: 'beside it' }
					]
				})
			)
		);
		await page.goto(`/${locale}/canvas/?w=en%3Aeye`);
		await expect(page.locator('.bigword').first()).toBeVisible();
		await still(page);
		const kept = () =>
			page.evaluate(() => {
				const k = Object.keys(localStorage).find((x) => x.startsWith('tab:') && x.endsWith(':layout:canvas')) ?? 'layout:canvas';
				const [card, note] = ['k1', 'n1'].map((id) => JSON.parse(localStorage.getItem(k)!).extras.find((e: { uid: string }) => e.uid === id));
				return { x: card.x, s: card.card.s, note: note.x };
			});
		const knob = page.locator('.card-host .hc-size');
		await knob.press('ArrowDown');
		await knob.press('ArrowDown');
		await expect.poll(async () => (await kept()).s).not.toBe(2);
		await page.waitForTimeout(400);
		const now = await kept();
		// The edge that stays, and how far the note is from it.
		const edge = locale === 'ar' ? now.x + 320 * now.s : now.x;
		const from = locale === 'ar' ? 640 : 0;
		expect(Math.abs(edge - from)).toBeLessThanOrEqual(2);
		expect(Math.abs(now.note - edge - ((1000 - from) * now.s) / 2)).toBeLessThanOrEqual(6);
	});
