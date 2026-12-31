import { test, type Page } from '@playwright/test';
const HINTS = ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'];
async function place(page: Page) {
	await page.addInitScript((keys) => {
		for (const k of keys) localStorage.setItem(k, '1');
		localStorage.setItem('dl-auto', '0');
	}, HINTS);
	await page.goto('/en/canvas/');
	await page.waitForLoadState('networkidle');
	await page.locator('.add-more, [aria-controls=add-menu]').first().click();
	await page.locator('#add-menu').getByRole('button', { name: 'Sentence', exact: true }).click();
	await page.keyboard.press('Enter');
	await page.locator('.sent .picks button').filter({ hasText: 'The book is on the table.' }).click();
	await page.waitForTimeout(900);
	await page.evaluate(() => {
		const w = window as unknown as { log: string[] };
		w.log = [];
		const name = (e: EventTarget | null) => (e instanceof Element ? `${e.tagName.toLowerCase()}.${e.getAttribute('class')?.split(' ')[0] ?? ''}` : 'doc');
		for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'gotpointercapture', 'lostpointercapture', 'touchstart', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'click', 'focusin'])
			addEventListener(t, (ev) => {
				const p = ev as PointerEvent;
				w.log.push(`${t}>${name(ev.target)} ${Math.round(p.clientX)},${Math.round(p.clientY)} id${p.pointerId} prim${p.isPrimary} det${p.detail}`);
			}, true);
		addEventListener('click', (ev) => w.log.push(`  bubbled click prevented=${ev.defaultPrevented}`));
	});
}
async function swipe(page: Page, x: number, y: number, by: number) {
	const cdp = await page.context().newCDPSession(page);
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x, y: at }] });
	await send('touchStart', y);
	for (let i = 1; i <= 8; i++) await send('touchMove', y + (by * i) / 8);
	await send('touchEnd');
}
async function tell(page: Page, what: string) {
	const got = await page.evaluate(() => {
		const w = window as unknown as { log: string[] };
		const out = w.log.filter((l, i, a) => !l.startsWith('pointermove') || !a[i + 1]?.startsWith('pointermove'));
		w.log = [];
		const h = [...document.querySelectorAll('.sent .to h2')].map((e) => Math.round(e.getBoundingClientRect().y));
		return [...out, `lines=${document.querySelectorAll('.sent .lines').length} on=${document.querySelector('.sent .to.on')?.getAttribute('data-to')} h2=${h} sent=${document.querySelectorAll('.sent').length}`];
	});
	for (const l of got) console.log(`${what} | ${l}`);
}
for (const [what, from, wait] of [['no swipe', '', 0], ['from a card', 'card', 300], ['from the canvas', 'canvas', 300], ['from a card, 1 s', 'card', 1000]] as const)
	test(what, async ({ page }) => {
		await place(page);
		const title = page.locator('.sent [data-to=it] h2');
		const b = (await title.boundingBox())!;
		if (from === 'card') await swipe(page, b.x + 20, b.y + 10, -120);
		if (from === 'canvas') await swipe(page, 4, b.y + 10, -120);
		await page.waitForTimeout(wait);
		await tell(page, `${what}: swipe`);
		await title.tap();
		await page.waitForTimeout(500);
		await tell(page, `${what}: tap 1`);
		await title.tap();
		await page.waitForTimeout(500);
		await tell(page, `${what}: tap 2`);
	});
