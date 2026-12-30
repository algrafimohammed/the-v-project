import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The box for reports. Nothing stands behind it under `vite preview`, so each test answers for the program
// that takes them (src/worker/index.ts, which has tests of its own).
test.use({ serviceWorkers: 'block' });

const TWO = '/en/?w=en%3Aeye,it%3Aocchio';
const NAMES = { en: ['Settings', 'Report a problem', 'Expand menu'], ar: ['الإعدادات', 'أبلغ عن مشكلة', 'وسّع القائمة'], it: ['Impostazioni', 'Segnala un problema', 'Espandi il menu'], fa: ['تنظیمات', 'گزارش مشکل', 'باز کردن منو'] } as const;

/** Opens the box as a person does: from the settings at the bottom of the side menu, behind the gear when the menu is a rail, behind the menu's own button on a phone. */
async function openBox(page: Page, l: keyof typeof NAMES = 'en') {
	const [settings, report, expand] = NAMES[l];
	const menu = page.getByRole('button', { name: expand, exact: true });
	const phone = page.viewportSize()!.width < 600;
	const button = page.getByRole('button', { name: report, exact: true });
	if (phone && !(await button.isVisible())) await menu.click();
	const gear = page.getByRole('button', { name: settings, exact: true });
	if (!phone && (await gear.count()) && (await gear.getAttribute('aria-expanded')) === 'false') await gear.click();
	await button.click();
	const box = page.locator('dialog[aria-labelledby="report-title"]');
	await expect(box).toBeVisible();
	return box;
}
async function answers(page: Page, status: number) {
	const got: Record<string, string>[] = [];
	await page.route('**/api/report', async (route) => {
		got.push(route.request().postDataJSON());
		await route.fulfill({ status, json: {} });
	});
	return got;
}

test('a report shows what goes with it, and sends exactly that', async ({ page }) => {
	const got = await answers(page, 201);
	await page.goto(TWO);
	await expect(page.locator('.bigword')).toHaveText(['eye', 'occhio']);
	const box = await openBox(page);
	const field = box.getByRole('textbox', { name: 'What went wrong?' });
	await expect(field).toBeFocused();
	// Sending is in view from the start, on a phone too.
	await expect(box.getByRole('button', { name: 'Send', exact: true })).toBeInViewport({ ratio: 1 });
	const shown = await box.locator('dd').allTextContents();
	expect(shown[0]).toBe('/en/?w=en:eye,it:occhio');
	expect(shown[1]).toBe('eye · occhio');
	expect(shown[2]).toMatch(/^Chrome \d+, /);
	expect(shown[3]).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d UTC, words [0-9a-f]+$/);

	// Nothing written: it says so and sends nothing.
	await box.getByRole('button', { name: 'Send', exact: true }).click();
	await expect(box.getByRole('alert')).toHaveText('Write something first.');
	await expect(field).toBeFocused();
	expect(got).toEqual([]);

	await field.fill('The circle is gone');
	await expect(box.getByRole('alert')).toBeEmpty();
	await box.getByRole('button', { name: 'Send', exact: true }).click();
	await expect(box.getByText('Thank you. Your report is in the list.')).toBeVisible();
	expect(got).toEqual([{ kind: 'problem', text: 'The circle is gone', page: shown[0], words: shown[1], browser: shown[2], version: shown[3], more: '' }]);
	expect(await page.evaluate(() => localStorage.getItem('report-draft'))).toBeNull();

	// Closed and opened again, it is empty.
	await box.getByRole('button', { name: 'Close', exact: true }).last().click();
	await expect(box).toBeHidden();
	await openBox(page);
	await expect(field).toHaveValue('');
});

test('a report that could not be sent says so, and what was written is kept', async ({ page, context }) => {
	await answers(page, 502);
	await page.goto(TWO);
	await expect(page.locator('.bigword')).toHaveCount(2);
	let box = await openBox(page);
	await box.getByText('A comment', { exact: true }).click();
	await box.getByRole('textbox', { name: 'Your comment' }).fill('More words, please');
	const send = box.getByRole('button', { name: 'Send', exact: true });
	await send.click();
	await expect(box.getByRole('alert')).toContainText('Not sent: something went wrong');
	await context.setOffline(true);
	await send.click();
	await expect(box.getByRole('alert')).toContainText('Not sent: you are offline');
	await context.setOffline(false);
	await page.unroute('**/api/report');
	await answers(page, 429);
	await send.click();
	await expect(box.getByRole('alert')).toContainText('Not sent: too many reports');
	// Still there after the app is closed and opened again.
	await page.reload();
	await expect(page.locator('.bigword')).toHaveCount(2);
	box = await openBox(page);
	await expect(box.getByRole('radio', { name: 'A comment' })).toBeChecked();
	await expect(box.getByRole('textbox', { name: 'Your comment' })).toHaveValue('More words, please');
});

test('the box works from the keyboard, and gives the focus back', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'keyboard');
	await answers(page, 201);
	await page.goto('/en/about/');
	await page.waitForLoadState('networkidle');
	const button = page.getByRole('button', { name: 'Report a problem', exact: true });
	await button.focus();
	await page.keyboard.press('Enter');
	const box = page.getByRole('dialog', { name: 'Report a problem or send a comment' });
	await expect(box).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(box).toBeHidden();
	await expect(button).toBeFocused();

	await page.keyboard.press('Enter');
	await page.keyboard.type('Sent without a mouse');
	await page.keyboard.press('Tab');
	await expect(box.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(box.getByText('Thank you. Your report is in the list.')).toBeVisible();

	// From the closed menu, the gear gets it back.
	await box.getByRole('button', { name: 'Close', exact: true }).last().click();
	await page.getByRole('button', { name: 'Collapse menu' }).click();
	await openBox(page);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
});

for (const l of ['ar', 'en', 'it', 'fa'] as const)
	for (const theme of ['dark', 'light'] as const)
		test(`the box passes axe and fits the screen: ${l}, ${theme}`, async ({ page }) => {
			if (theme === 'light') await page.addInitScript(() => localStorage.setItem('theme', 'light'));
			await answers(page, 502);
			await page.goto(`/${l}/?w=en%3Aeye,ar%3A%D8%B9%D9%8A%D9%86`);
			await expect(page.locator('.bigword')).toHaveCount(2);
			const box = await openBox(page, l);
			await box.locator('textarea').fill('x');
			await box.locator('button[type=submit]').click();
			await expect(box.getByRole('alert')).not.toBeEmpty();
			await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
			const at = (await box.boundingBox())!;
			const view = page.viewportSize()!;
			expect(at.x).toBeGreaterThanOrEqual(0);
			expect(at.y).toBeGreaterThanOrEqual(0);
			expect(at.x + at.width).toBeLessThanOrEqual(view.width);
			expect(at.y + at.height).toBeLessThanOrEqual(view.height);
			// Nothing in it is wider than it.
			expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
			const result = await new AxeBuilder({ page }).include('dialog[open]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
			expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
		});
