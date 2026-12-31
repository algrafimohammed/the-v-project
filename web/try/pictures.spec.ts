import { expect, test, type Page } from '@playwright/test';
// Temporary: pictures of the sentence board, for looking it over.
test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		for (const k of ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen', 'circle-canvas-tip']) localStorage.setItem(k, '1');
	});
});
const NAMES: Record<string, string> = { en: 'Sentence', ar: 'جملة', it: 'Frase', fa: 'جمله' };
async function open(page: Page, locale: string) {
	await page.goto(`/${locale}/canvas/`);
	await page.waitForLoadState('networkidle');
	await page.locator('[aria-controls=add-menu]').first().click();
	await page.locator('#add-menu').getByRole('button', { name: NAMES[locale], exact: true }).click();
	await page.keyboard.press('Enter');
	await expect(page.locator('.picks button')).toHaveCount(6);
	await page.waitForTimeout(300);
}
let mobile = false;
const shot = async (page: Page, name: string) => { await page.waitForTimeout(700); await page.screenshot({ path: `pictures/${mobile ? 'phone' : 'computer'}-${name}.jpg`, type: 'jpeg', quality: 62 }); };
const point = async (page: Page, sel: string) => { const l = page.locator(sel).first(); try { if (mobile) await l.tap(); else await l.hover(); } catch (e) { console.log('COULD NOT POINT', sel, String(e).slice(0, 900)); } };
test('pictures', async ({ page, isMobile }) => {
	test.setTimeout(200_000);
	page.setDefaultTimeout(8000);
	mobile = isMobile;
	page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
	for (const [n, locale, text, l, theme, all] of [[1, 'en', 'The book is on the table.', 'it', 'dark', false], [2, 'en', 'Mio zio', 'ar', 'dark', false], [3, 'ar', 'أبي', 'it', 'light', true], [4, 'en', 'قهوه', 'ar', 'light', true], [5, 'fa', 'I don’t like', 'fa', 'dark', true], [6, 'it', 'Mio zio', 'fa', 'light', true]] as const) {
		await page.goto('/en/about/');
		await page.evaluate(([theme, all]) => { sessionStorage.clear(); for (const k of Object.keys(localStorage)) if (k.includes('canvas') || k.includes('board')) localStorage.removeItem(k); localStorage.setItem('theme', theme as string); localStorage.setItem('advanced-settings', JSON.stringify({ allOrders: all, v: 2 })); }, [theme, all] as const);
		try {
		await open(page, locale);
		if (n === 1) await shot(page, `${n}a-pick`);
		const pick = page.locator('.picks button').filter({ hasText: text });
		await ((await pick.count()) ? pick.first() : page.locator('.picks button').nth(n % 6)).click();
		await page.waitForTimeout(500);
		if (n === 1) await shot(page, `${n}b-placed`);
		const at = (await page.locator(`[data-to=${l}]`).count()) ? l : 'en';
		await point(page, `[data-to=${at}] h3`);
		await shot(page, `${n}c-${at}`);
		if (n === 2) {
			await point(page, `[data-to=${at}] .row:nth-child(3) .says`);
			await shot(page, `${n}d-order`);
			await page.locator(`[data-to=${at}] .row:nth-child(3) .up`).click();
			await shot(page, `${n}e-first`);
			await point(page, `[data-to=fa] h3`);
			await shot(page, `${n}f-below`);
		}
		} catch (e) { console.log('STOPPED', n, String(e).slice(0, 1200)); await shot(page, `${n}-stopped`); }
	}
	const menu = page.getByRole('button', { name: 'Expand menu' });
	await page.goto('/en/canvas/');
	await page.waitForLoadState('networkidle');
	if (await menu.isVisible()) await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	await shot(page, '7a-settings');
	const w = page.locator('.disc[data-key=allOrders] .whole');
	await w.focus();
	await w.press('Enter');
	await shot(page, '7b-setting');
});
