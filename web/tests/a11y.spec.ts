import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const LOCALES = ['ar', 'en', 'it', 'fa'];
const COMPARE = '?w=ar%3A%D8%B9%D9%8A%D9%86,en%3Aeye'; // عين and eye
const pages = (l: string) => [
	{ name: 'compare (empty)', path: `/${l}/` },
	{ name: 'compare (two words)', path: `/${l}/${COMPARE}` },
	{ name: 'compare (three words)', path: `/${l}/?w=it%3Atempo,en%3Atime,ar%3A%D9%88%D9%82%D8%AA` },
	{ name: 'one word in another language (empty)', path: `/${l}/across/` },
	{ name: 'one word in another language', path: `/${l}/across/?w=en%3Aplay&l=it` },
	{ name: 'words for a meaning (empty)', path: `/${l}/meaning/` },
	{ name: 'words for a meaning', path: `/${l}/meaning/?c=eye_organ` },
	{ name: 'words', path: `/${l}/words/` },
	{ name: 'languages', path: `/${l}/languages/` },
	{ name: 'word', path: `/${l}/word/ar/${encodeURIComponent('عين')}/` },
	{ name: 'about', path: `/${l}/about/` },
	{ name: 'credits', path: `/${l}/credits/` },
	{ name: 'contribute', path: `/${l}/contribute/` },
	{ name: 'etymology labels', path: `/${l}/etymology/` },
	{ name: 'canvas with an etymology', path: `/${l}/canvas/?ety=en%3Asugar` }
];

async function ready(page: Page) {
	await page.waitForLoadState('networkidle');
	await expect(page.locator('text=/Loading words|جارٍ تحميل|Caricamento|در حال بارگذاری/')).toHaveCount(0);
}

async function axe(page: Page) {
	// A menu or card that is still fading in has the colours of neither its start nor its end. One animation
	// can start another as it ends (Svelte's transitions do), so this looks again until none is left.
	await page.evaluate(async () => {
		const frame = () => new Promise((r) => requestAnimationFrame(r));
		const running = () => document.getAnimations().filter((x) => x.playState !== 'finished' && Number.isFinite(x.effect?.getComputedTiming().endTime as number));
		for (let still = 0; still < 2; still++) {
			await frame();
			const now = running();
			if (now.length) still = -1;
			await Promise.all(now.map((x) => x.finished.catch(() => {})));
		}
	});
	const result = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
		.analyze();
	// Words, meanings, closed bubbles (which also open by themselves as you zoom in), circle handles (with a word across's language menu) and etymology controls on the canvas shrink when the whole canvas is fitted to the screen. Zooming in, a tap
	// that opens the meaning at full size, and the list view give the same function with large targets,
	// which WCAG 2.5.8 allows ("equivalent"). A circle of the settings or About (whole) can lie partly under the zoom buttons
	// where its canvas goes on below the screen, until the canvas is moved. Every other control must still pass.
	const violations = result.violations
		.map((v) =>
			v.id === 'target-size'
				? {
						...v,
						nodes: v.nodes.filter((n) => !n.html.match(/class="[^"]*\b(meaning|bigword|grip|remove|knob|pk-item|h-target|ety-t|b-open|whole)\b/))
					}
				: v
		)
		.filter((v) => v.nodes.length);
	const problems = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
	expect(problems, problems.join('\n')).toEqual([]);
}

for (const theme of ['dark', 'light'] as const) {
	test.describe(`axe, ${theme} theme`, () => {
		for (const l of LOCALES) {
			for (const p of pages(l)) {
				test(`${l} ${p.name}`, async ({ page }) => {
					// Dark is the default; the side menu's switch stores "light".
					if (theme === 'light') await page.addInitScript(() => localStorage.setItem('theme', 'light'));
					await page.goto(p.path);
					await ready(page);
					await axe(page);
				});
			}
		}
	});
}

test('open cards, the add pop-up, the filter and the settings pass axe too', async ({ page, isMobile }) => {
	// Five axe runs over a canvas with every dictionary meaning of two words.
	test.setTimeout(90_000);
	await page.goto(`/en/${COMPARE}`);
	await ready(page);
	const shared = page.locator('[data-concept="eye_organ"]');
	// On a phone the meaning is too small to show until you zoom in, but the keyboard still reaches it.
	if (isMobile) {
		await shared.focus();
		await page.keyboard.press('Enter');
	} else await shared.click();
	await expect(page.getByRole('group', { name: 'organ of sight' })).toBeVisible();
	await axe(page);
	await page.keyboard.press('Escape');
	// Escape hands focus back to the meaning, whose own card may then show over the word,
	// so the word's card is opened from the keyboard.
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword').first()).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.hcard.world')).toHaveCount(2);
	await axe(page);
	await page.keyboard.press('Escape');
	await page.locator('.controls').getByRole('button', { name: 'Sort' }).click();
	await page.locator('#filter-panel').getByRole('checkbox').first().check();
	await axe(page);
	await page.keyboard.press('Escape');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await axe(page);
	await page.getByRole('combobox', { name: 'Add a word' }).fill('te');
	await expect(page.getByRole('listbox')).toBeVisible();
	await axe(page);
	await page.keyboard.press('Escape');
	// The open menu shows the settings; a collapsed rail opens them from its gear.
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	const gear = page.getByRole('button', { name: 'Settings', exact: true });
	if (!isMobile && (await gear.count())) await gear.click();
	await page.getByRole('button', { name: 'Site language' }).click();
	await axe(page);
});

for (const l of LOCALES) {
	test(`${l}: html lang and dir, and every Arabic-script word is marked ar or fa`, async ({ page }) => {
		await page.goto(`/${l}/${COMPARE}`);
		await ready(page);
		const rtl = l === 'ar' || l === 'fa';
		await expect(page.locator('html')).toHaveAttribute('lang', l);
		await expect(page.locator('html')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
		// The layout itself is not mirrored; only text runs right to left.
		await expect(page.locator('.shell')).toHaveAttribute('dir', 'ltr');
		const bad = await page.evaluate(() => {
			const out: string[] = [];
			const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				const text = n.textContent ?? '';
				if (!/[\u0600-\u06ff]/.test(text)) continue;
				const lang = n.parentElement?.closest('[lang]')?.getAttribute('lang') ?? '';
				if (!/^(ar|fa)\b/.test(lang)) out.push(`${lang || '(none)'}: ${text.trim().slice(0, 30)}`);
			}
			return out;
		});
		expect(bad).toEqual([]);
	});
}

test('page reflows at 320 CSS px with no sideways scrolling', async ({ page }) => {
	// Forty pages, each reading its words from the on-device dictionaries.
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 320, height: 640 });
	for (const l of LOCALES) {
		for (const p of pages(l).filter((x) => x.name !== 'words')) {
			await page.goto(p.path);
			await ready(page);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow, `${p.path}`).toBeLessThanOrEqual(0);
		}
	}
});

test('text spacing override (WCAG 1.4.12) does not clip or overlap the comparison', async ({ page }) => {
	await page.goto(`/en/${COMPARE}`);
	await ready(page);
	await page.addStyleTag({
		content:
			'* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }'
	});
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBeLessThanOrEqual(0);
	await expect(page.locator('.meaning').first()).toBeVisible();
});

test('buttons, fields and stand-alone links are at least 24 by 24 px (WCAG 2.5.8)', async ({ page }) => {
	await page.goto(`/en/${COMPARE}`);
	await ready(page);
	const small = await page.evaluate(() =>
		[...document.querySelectorAll('button, input, select, summary, nav a, .btn')]
			.filter((el) => (el as HTMLElement).offsetParent !== null)
			// Items drawn on the diagram scale with its zoom; see the note in axe() above.
			.filter((el) => !el.closest('[role="region"].plane'))
			// A field inside its label is clicked through the whole label.
			.map((el) => ({ el: el.outerHTML.slice(0, 60), r: (el.closest('label') ?? el).getBoundingClientRect() }))
			.filter(({ r }) => r.width < 24 || r.height < 24)
			.map(({ el }) => el)
	);
	expect(small).toEqual([]);
});
