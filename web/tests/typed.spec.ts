import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Typed sentences, translated by the real translator: these need the files scripts/typed-files.mjs fetches. */
const HINTS = ['help-seen', 'help-across-seen', 'help-canvas-seen', 'ety-hint-seen', 'search-hint-seen', 'to-help-seen', 'to-board-seen'];
test.beforeEach(async ({ page, request }) => {
	test.skip(!(await request.get('/typed/manifest.json')).ok(), 'built without the translator');
	test.setTimeout(120_000);
	await page.addInitScript((keys) => {
		for (const k of keys) localStorage.setItem(k, '1');
		localStorage.setItem('dl-auto', '0');
	}, HINTS);
});
const board = (page: Page) => page.locator('.sent');
async function open(page: Page) {
	await page.goto('/en/canvas/');
	await page.waitForLoadState('networkidle');
	await page.locator('.add-more, [aria-controls=add-menu]').first().click();
	await page.locator('#add-menu').getByRole('button', { name: 'Sentence', exact: true }).click();
	await page.keyboard.press('Enter');
	await expect(board(page).locator('.write textarea')).toBeVisible();
}
async function type(page: Page, text: string) {
	await board(page).locator('.write textarea').fill(text);
	await board(page).getByRole('button', { name: 'Translate', exact: true }).click();
	await expect(board(page).locator('.to')).toHaveCount(3, { timeout: 90_000 });
	await expect(board(page).locator('.busy')).toHaveCount(0, { timeout: 90_000 });
}
const first = (page: Page, l: string) => board(page).locator(`[data-to=${l}] .row .says`).first();

test('a typed sentence is translated, linked and given other word orders, and is there again after a reload without a connection', async ({ page, context, isMobile }) => {
	await open(page);
	await expect(board(page).locator('.write .fine')).toContainText(/downloads \d+ MB/);
	await type(page, 'The students read the book yesterday.');
	await expect(first(page, 'it')).toContainText('libro');
	const it = board(page).locator('[data-to=it]');
	// On a phone the Arabic card comes first, and can fill the screen.
	const near = isMobile ? board(page).locator('[data-to=ar]') : it;
	await (isMobile ? near.locator('h2').tap() : near.hover());
	await expect(board(page).locator('.lines path')).not.toHaveCount(0);
	// "book" and "libro", or "الكتاب", have the same color: they are linked.
	const color = (side: string, t: string) => board(page).locator(`[data-chip^="${side}."]`, { hasText: t }).first().getAttribute('style');
	expect(await color('src', 'book')).toBe(await color('to', isMobile ? 'الكتاب' : 'libro'));
	expect(await it.locator('.row').count()).toBeGreaterThan(1);
	await expect(it).toContainText('Firefox');
	expect((await new AxeBuilder({ page }).include('.sent').analyze()).violations).toEqual([]);

	// The board keeps the sentence whole, and another one can be translated offline.
	await page.waitForTimeout(600);
	await page.evaluate(() => navigator.serviceWorker?.ready);
	await page.reload();
	await expect(first(page, 'it')).toContainText('libro');
	await page.waitForFunction(() => !!navigator.serviceWorker.controller);
	await context.setOffline(true);
	await board(page).getByRole('button', { name: 'Change the sentence' }).click();
	await expect(board(page).locator('.write textarea')).toHaveValue('The students read the book yesterday.');
	await type(page, 'My sister drinks tea in the evening.');
	await expect(first(page, 'it')).toContainText('sorella');
	await context.setOffline(false);
});

test('a translation can do without "لقد", and nothing stands before it while it is there', async ({ page }) => {
	await open(page);
	await type(page, 'The effort paid off.');
	const ar = board(page).locator('[data-to=ar]');
	const rows = await ar.locator('.row .says').evaluateAll((all) => all.map((p) => (p.getAttribute('aria-label') ?? p.querySelector('.sr-only')!.textContent!).trim()));
	expect(rows[0]).toContain('لقد أثمر');
	expect(rows.some((t) => /^أثمر/.test(t))).toBe(true);
	expect(rows.some((t) => /\S+ لقد/.test(t))).toBe(false);
	// Put first, the shorter one still joins the words it has, and only those.
	const short = ar.locator('.row').nth(rows.findIndex((t) => /^أثمر/.test(t)));
	await short.locator('.up').click();
	await expect(first(page, 'ar')).not.toContainText('لقد');
	await expect(board(page).locator('.lines path')).not.toHaveCount(0);
	await expect(board(page).locator('[data-chip^="src."]', { hasText: 'effort' }).first()).toHaveClass(/linked/);
	await expect(board(page).locator('[data-chip^="src."][aria-label*="لقد"]')).toHaveCount(0);
});

test('the language is guessed and can be changed; translating can be stopped', async ({ page }) => {
	await open(page);
	const box = board(page).locator('.write textarea');
	const lang = board(page).locator('.write select');
	await box.fill('Mia sorella beve il tè la sera.');
	await expect(lang).toHaveValue('it');
	await box.fill('أختي تشرب الشاي');
	await expect(lang).toHaveValue('ar');
	await lang.selectOption('fa');
	await expect(lang).toHaveValue('fa');
	await lang.selectOption('en');
	await box.fill('My sister drinks tea.');
	await box.press('Enter');
	await board(page).getByRole('button', { name: 'Stop' }).click();
	await expect(board(page).locator('.busy')).toHaveCount(0);
});

test.describe('a build without the translator', () => {
	// The service worker would ask for the list itself.
	test.use({ serviceWorkers: 'block' });
	test('without the translator the ready sentences still work', async ({ page }) => {
		await page.route('**/typed/manifest.json', (r) => r.abort());
		await page.goto('/en/canvas/');
		await page.waitForLoadState('networkidle');
		await page.locator('.add-more, [aria-controls=add-menu]').first().click();
		await page.locator('#add-menu').getByRole('button', { name: 'Sentence', exact: true }).click();
		await page.keyboard.press('Enter');
		await expect(board(page).locator('.write')).toHaveCount(0);
		await expect(board(page)).toContainText('only the ready sentences work');
		await expect(board(page).locator('.picks button')).toHaveCount(6);
	});
});

test('a sentence in another language after it is taken for what it is, and its English gets orders too', async ({ page }) => {
	await open(page);
	await type(page, 'We will travel to Rome with our friends next week.');
	await expect(board(page).locator('[data-to=ar] .row')).not.toHaveCount(1);
	await board(page).getByRole('button', { name: 'Change the sentence' }).click();
	await type(page, 'ذهب الأولاد إلى المدرسة صباح أمس.');
	await expect(board(page).locator('[data-to=en]')).toContainText('school');
	expect(await board(page).locator('[data-to=en] .row').count()).toBeGreaterThan(1);
});
