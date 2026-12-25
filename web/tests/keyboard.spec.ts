import { expect, test, type Page } from '@playwright/test';

const EYE_PAIR = '/en/?w=ar%3A%D8%B9%D9%8A%D9%86,en%3Aeye'; // عين and eye

async function ready(page: Page, path = '/en/') {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
}

const add = (page: Page) => page.locator('.controls').getByRole('button', { name: 'Add +' });

test('skip link is the first stop and moves focus to the main content', async ({ page }) => {
	await ready(page);
	await page.keyboard.press('Tab');
	const skip = page.getByRole('link', { name: 'Skip to main content' });
	await expect(skip).toBeFocused();
	await expect(skip).toBeInViewport();
	await page.keyboard.press('Enter');
	await expect(page.locator('main')).toBeFocused();
});

test('the landing page is a blank canvas with a small tip, shown until closed', async ({ page }) => {
	await ready(page);
	await expect(page.locator('.meaning')).toHaveCount(0);
	const tip = page.locator('.start-tip');
	await expect(tip).toContainText('Try comparing two words to discover their meanings');
	await tip.getByRole('button', { name: 'Hide this tip' }).click();
	await expect(tip).toHaveCount(0);
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.start-tip')).toHaveCount(0);
});

test('add words with the keyboard: a small pop-up, languages in a column, then search', async ({ page }) => {
	await ready(page);
	await add(page).focus();
	await page.keyboard.press('Enter');
	const pop = page.getByRole('dialog', { name: 'Add a word' });
	await expect(pop).toBeVisible();
	await expect(pop).toHaveAttribute('aria-modal', 'false');
	await expect(pop.getByRole('button', { name: /العربية/ })).toBeFocused();
	await page.keyboard.press('Enter');
	const box = page.getByRole('combobox', { name: 'Search in Arabic' });
	await expect(box).toBeFocused();
	// The hint sits under the box and never covers it.
	const hintId = (await box.getAttribute('aria-describedby'))!.split(' ')[0];
	const hb = await page.locator(`#${hintId}`).boundingBox();
	const bb = await box.boundingBox();
	expect(hb && bb && hb.y >= bb.y + bb.height - 1).toBeTruthy();
	await page.keyboard.type('عين');
	await expect(box).toHaveAttribute('aria-expanded', 'true');
	await page.keyboard.press('ArrowDown');
	const active = await box.getAttribute('aria-activedescendant');
	expect(active).toBeTruthy();
	await expect(page.locator(`#${active}`)).toHaveAttribute('aria-selected', 'true');
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/w=ar%3A%D8%B9%D9%8A%D9%86/);
	await expect(page.locator('.bigword')).toHaveCount(1);
	// The Add button keeps its place once there are words.
	await expect(add(page)).toBeFocused();

	// A second and a third word; the second language starts from the best match.
	for (const [lang, word] of [
		['English', 'eyes'],
		['Italian', 'occhio']
	]) {
		await page.keyboard.press('Enter');
		await page
			.getByRole('dialog')
			.getByRole('button', { name: new RegExp(lang) })
			.click();
		const search = page.getByRole('combobox', { name: `Search in ${lang}` });
		await search.fill(word);
		await page.keyboard.press('Enter'); // Enter with nothing highlighted takes the best match
		await expect(add(page)).toBeFocused();
	}
	await expect(page.locator('.bigword')).toHaveCount(3);
	await expect(page).toHaveURL(/en%3Aeye/);
	// The page itself never scrolls: the canvas pans inside it.
	const scroll = await page.evaluate(() => {
		const d = document.documentElement;
		return [getComputedStyle(d).overflowY, getComputedStyle(document.body).overflowY];
	});
	expect(scroll.every((o) => o === 'clip' || o === 'hidden')).toBeTruthy();
});

test('the add pop-up does not lock the page, and Escape closes it', async ({ page }) => {
	await ready(page, EYE_PAIR);
	await add(page).click();
	const pop = page.getByRole('dialog', { name: 'Add a word' });
	await expect(pop).toBeVisible();
	// Other things stay clickable while it is open.
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await expect(page.getByRole('heading', { name: /eye/ }).first()).toBeVisible();
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await add(page).click();
	await expect(pop).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(pop).toBeHidden();
	await expect(add(page)).toBeFocused();
});

test('meanings: focus shows a card with tags, Enter keeps it, Escape returns to the meaning', async ({ page }) => {
	await ready(page, EYE_PAIR);
	const meaning = page.locator('[data-concept="eye_organ"]');
	await meaning.focus();
	const card = page.locator('#card-panel:not([inert])');
	await expect(card).toBeVisible();
	await expect(card.getByText('AI unreviewed').first()).toBeVisible();
	await page.keyboard.press('Enter');
	const dialog = page.getByRole('group', { name: 'organ of sight' });
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Words for this meaning in every language' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(meaning).toBeFocused();
	await expect(dialog).toBeVisible();
});

test('the card opens beside the meaning, not over it', async ({ page, isMobile }) => {
	await ready(page, EYE_PAIR);
	const meaning = page.locator('[data-concept="eye_organ"]');
	// On a phone it shows only once zoomed in, so there it is opened from the keyboard.
	if (isMobile) {
		await meaning.focus();
		await page.keyboard.press('Enter');
	} else await meaning.click();
	const card = page.getByRole('group', { name: 'organ of sight' });
	await expect(card).toBeVisible();
	const a = (await meaning.boundingBox())!;
	const b = (await card.boundingBox())!;
	const overlap =
		Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
		Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
	expect(overlap).toBe(0);
});

test('a word card shows pronunciation and origin, credits Wiktionary, and a click adds the word', async ({ page }) => {
	// The word in the middle of a word-across circle: its place does not depend on how the pockets are laid out.
	await page.goto('/en/across/?x=en%3Aeye~ar');
	await page.waitForLoadState('networkidle');
	const word = page.locator('.bigword', { hasText: /^eye$/ });
	const card = page.getByRole('group', { name: 'eye', exact: true });
	await expect(async () => {
		await word.click();
		await expect(card).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(card.locator('.ipa')).toHaveText(/\/.+\//);
	await expect(card.getByText('Origin')).toBeVisible();
	await expect(card.getByText(/From Wiktionary/)).toBeVisible();
	await expect(card.getByRole('link', { name: /Hear it from a native/ })).toHaveAttribute('href', /forvo\.com/);
	await card.getByRole('button', { name: 'Add eye to the compare canvas' }).click();
	await expect(page).toHaveURL(/\/en\/\?w=.*en%3Aeye/);
});

test('a dragged circle carries its words, then glides into place; with reduced motion it does not glide', async ({ page }) => {
	await ready(page, '/en/?w=en%3Aeye');
	const word = page.locator('.bigword');
	const circle = page.locator('.circle');
	// Circles ease when they settle.
	expect(await circle.evaluate((el) => getComputedStyle(el).transitionProperty)).toContain('transform');
	const head = page.locator('.head');
	const h = (await head.boundingBox())!;
	const w0 = (await word.boundingBox())!;
	await page.mouse.move(h.x + 16, h.y + h.height / 2);
	await page.mouse.down();
	for (let i = 1; i <= 10; i++) await page.mouse.move(h.x + 16 + i * 8, h.y + h.height / 2 + i * 4);
	// While dragging, the pointer leads: nothing eases, and the word moves with its circle.
	expect(await circle.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
	await expect.poll(async () => (await word.boundingBox())!.x).toBeGreaterThan(w0.x + 40);
	// Its meanings move as one list with it, and keep their places in the circle after it is let go.
	const places = () =>
		page.evaluate(() => {
			const c = document.querySelector('.circle')!.getBoundingClientRect();
			return [...document.querySelectorAll('ul.region .meaning')].slice(0, 12).map((el) => {
				const r = el.getBoundingClientRect();
				return [Math.round((r.x - c.x) / 2), Math.round((r.y - c.y) / 2)];
			});
		});
	const held = await places();
	expect(held.length).toBeGreaterThan(3);
	await page.mouse.up();
	await page.waitForTimeout(400);
	const after = await places();
	for (const [i, [x, y]] of held.entries()) expect(Math.hypot(after[i][0] - x, after[i][1] - y)).toBeLessThan(2);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	expect(await circle.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
});

/** Meanings whose text crosses an edge of its part of the diagram: inside every circle that shares it, outside the rest. */
async function escaped(page: Page) {
	return page.evaluate(() => {
		const circles = [...document.querySelectorAll<HTMLElement>('.circle')].map((el) => {
			const r = el.getBoundingClientRect();
			return { uid: el.dataset.uid!, x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 };
		});
		const out = new Set<string>();
		for (const ul of document.querySelectorAll<HTMLElement>('ul.region[data-uids]')) {
			const uids = ul.dataset.uids!.split('+');
			// A meaning with no room at this size waits unseen until you zoom in.
			for (const t of ul.querySelectorAll('li:not(.out) > .meaning .m-text')) {
				// Every piece of text that is drawn: the mark's label is there for screen readers only.
				const rects: DOMRect[] = [];
				const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
				for (let n = walk.nextNode(); n; n = walk.nextNode()) {
					if (n.parentElement!.closest('.sr-only')) continue;
					const range = document.createRange();
					range.selectNodeContents(n);
					rects.push(...range.getClientRects());
				}
				for (const r of rects)
					for (const [px, py] of [
						[r.left, r.top],
						[r.right, r.top],
						[r.left, r.bottom],
						[r.right, r.bottom]
					])
						for (const c of circles) {
							const d = Math.hypot(px - c.x, py - c.y);
							if (uids.includes(c.uid) ? d > c.r : d < c.r) out.add(t.textContent!);
						}
			}
		}
		return [...out];
	});
}

test('every meaning stays in its own part of the diagram, also when the circles are pushed together', async ({ page }) => {
	await page.goto('/ar/?w=ar%3A%D8%B9%D9%8A%D9%86,en%3Aeye');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.circle')).toHaveCount(2);
	expect(await escaped(page)).toEqual([]);
	// Drag eye far into عين by its head.
	const head = page.locator('.head').nth(1);
	const h = (await head.boundingBox())!;
	await page.mouse.move(h.x + 16, h.y + h.height / 2);
	await page.mouse.down();
	for (let i = 1; i <= 12; i++) await page.mouse.move(h.x + 16 - i * 25, h.y + h.height / 2);
	await page.mouse.up();
	await expect.poll(() => escaped(page), { timeout: 3000 }).toEqual([]);
	// Then push it further with the arrow keys.
	const grip = head.locator('.grip');
	for (let i = 0; i < 8; i++) {
		await grip.focus();
		await page.keyboard.press('ArrowLeft');
	}
	await page.waitForTimeout(600);
	await expect.poll(() => escaped(page), { timeout: 3000 }).toEqual([]);
	// The English-only meaning that once landed in the overlap is still in eye's own part.
	await expect(page.locator('ul.region', { hasText: 'القدرة على التمييز' })).toHaveAttribute('data-uids', /^[^+]+$/);
});

test('a circle moves and resizes from the keyboard', async ({ page }) => {
	await ready(page, '/en/?w=en%3Aeye');
	const grip = page.getByRole('button', { name: 'Move eye', exact: true });
	const word = page.locator('.bigword');
	const before = (await word.boundingBox())!;
	await grip.focus();
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await word.boundingBox())!.x).toBeGreaterThan(before.x + 10);
	const knob = page.getByRole('slider', { name: 'Size of the circle for eye' });
	const was = Number(await knob.getAttribute('aria-valuenow'));
	await knob.focus();
	await page.keyboard.press('ArrowUp');
	await expect.poll(async () => Number(await knob.getAttribute('aria-valuenow'))).toBeGreaterThan(was);
	// Alone on the canvas nothing holds it back, wherever its meanings landed: each press grows it by a full step.
	for (let i = 2; i <= 6; i++) {
		await page.keyboard.press('ArrowUp');
		await expect(knob).toHaveAttribute('aria-valuenow', String(was + i * 10));
	}
});

test('growing a circle stops before it covers its neighbour', async ({ page }) => {
	await ready(page, EYE_PAIR);
	const knob = page.getByRole('slider', { name: 'Size of the circle for eye' });
	await knob.focus();
	await page.keyboard.press('End');
	await page.waitForTimeout(400);
	// The scale stopped short of the largest size, and the other word still has a part of its own.
	expect(Number(await knob.getAttribute('aria-valuenow'))).toBeLessThan(300);
	await expect(page.locator('.pill, [role=status]').filter({ hasText: 'went back' })).toHaveCount(0);
	const own = await page.evaluate(() => {
		const cs = [...document.querySelectorAll<HTMLElement>('.circle')].map((el) => {
			const r = el.getBoundingClientRect();
			return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 };
		});
		const [a, b] = cs;
		const [big, small] = a.r >= b.r ? [a, b] : [b, a];
		return (Math.hypot(a.x - b.x, a.y - b.y) + small.r - big.r) / small.r;
	});
	expect(own).toBeGreaterThanOrEqual(0.29);
});

test('a meaning card shows grammar and use on top, field and source below, one source', async ({ page }) => {
	await ready(page, EYE_PAIR);
	await page.locator('[data-concept="storm_eye"]').focus();
	const card = page.locator('#card-panel:not([inert])');
	await expect(card).toBeVisible();
	// Two rows for each word that has the meaning.
	const rows = card.locator('ul.tags');
	await expect(rows).toHaveCount(4);
	await expect(rows.nth(0)).toHaveAccessibleName('Grammar, Use');
	await expect(rows.nth(1)).toHaveAccessibleName('Field, Source');
	await expect(rows.nth(0).locator('li').first()).toHaveText(/Grammar:\s*noun/);
	await expect(rows.nth(1).locator('li.source')).toHaveCount(1);
});

test('the canvas pans and zooms from the keyboard, and Recenter brings it back', async ({ page }) => {
	await ready(page, EYE_PAIR);
	const plane = page.locator('.plane');
	await plane.focus();
	const world = page.locator('.world');
	const t0 = await world.getAttribute('style');
	await page.keyboard.press('ArrowLeft');
	await page.keyboard.press('+');
	await expect.poll(() => world.getAttribute('style')).not.toBe(t0);
	await page.getByRole('button', { name: 'Recenter' }).click();
	await expect(page.locator('.zoom-level')).toHaveCount(0);
});

test('tag filter hides tagged meanings and Show all brings them back', async ({ page }) => {
	await ready(page, EYE_PAIR);
	const count = await page.locator('.meaning').count();
	await page.locator('.controls').getByRole('button', { name: 'Sort' }).click();
	const panel = page.locator('#filter-panel');
	for (const group of ['Use', 'Field', 'Source']) await expect(panel.getByRole('group', { name: group })).toBeVisible();
	await panel.getByRole('checkbox').first().check();
	await expect.poll(() => page.locator('.meaning').count()).toBeLessThan(count);
	await panel.getByRole('button', { name: 'Show all' }).click();
	await expect.poll(() => page.locator('.meaning').count()).toBe(count);
});

test('clear empties the canvas, Undo brings the words back', async ({ page }) => {
	await ready(page, EYE_PAIR);
	await page.locator('.controls').getByRole('button', { name: 'Clear the diagram' }).click();
	await expect(page.locator('.bigword')).toHaveCount(0);
	await page.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect(page.locator('.bigword')).toHaveCount(2);
});

test('Arabic keeps the layout unflipped: menu on the left, controls on the right', async ({ page }) => {
	await page.goto('/ar/?w=ar%3A%D8%B9%D9%8A%D9%86,en%3Aeye');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
	const side = (await page.locator('aside').boundingBox())!;
	const main = (await page.locator('main').boundingBox())!;
	expect(side.x).toBeLessThan(main.x);
	const controls = (await page.locator('.controls').boundingBox())!;
	expect(controls.x + controls.width).toBeGreaterThan(main.x + main.width - 40);
});

test('settings sit in the open menu: dark mode, site language and Advanced settings', async ({ page, isMobile }) => {
	await ready(page);
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	// With the menu open the three settings are laid out in it, and there is no gear.
	await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0);
	await expect(page.getByRole('group', { name: 'Settings' })).toBeVisible();
	const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
	expect(await bg()).toBe('rgb(18, 19, 22)');
	const dark = page.getByRole('switch', { name: 'Dark mode' });
	await expect(dark).toHaveAttribute('aria-checked', 'true');
	await dark.click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	const adv = page.getByRole('button', { name: 'Advanced settings' });
	// Its tip shows in full, inside the window.
	await adv.hover();
	const tip = adv.locator('.tip');
	await expect(tip).toBeVisible();
	const tb = (await tip.boundingBox())!;
	expect(tb.x).toBeGreaterThanOrEqual(0);
	expect(tb.x + tb.width).toBeLessThanOrEqual(page.viewportSize()!.width);
	await page.getByRole('button', { name: 'Site language' }).click();
	await page.getByRole('link', { name: /Italiano/ }).click();
	await expect(page).toHaveURL(/\/it\//);
	await page.keyboard.press('Escape');
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the collapsed rail has a gear that opens the settings', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'On phones the menu is always a rail with an overlay');
	await ready(page);
	await page.getByRole('button', { name: 'Collapse menu' }).click();
	const gear = page.getByRole('button', { name: 'Settings', exact: true });
	await expect(gear).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveCount(0);
	await gear.click();
	await expect(gear).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveCount(0);
	await expect(gear).toBeFocused();
	// Opening the menu again lays the settings out with no gear.
	await page.getByRole('button', { name: 'Expand menu' }).click();
	await expect(page.getByRole('button', { name: 'Settings', exact: true })).toHaveCount(0);
	await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeVisible();
});

test('the side menu collapses to an icon rail and remembers it', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'On phones the menu is always a rail with an overlay');
	await ready(page);
	await page.getByRole('button', { name: 'Collapse menu' }).click();
	await expect(page.getByRole('button', { name: 'Expand menu' })).toHaveAttribute('aria-expanded', 'false');
	await expect(page.getByRole('link', { name: 'Languages', exact: true })).toBeVisible();
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('button', { name: 'Expand menu' })).toBeVisible();
});

test('on phones the menu opens over the page and Escape closes it', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Phone layout only');
	await ready(page);
	const open = page.getByRole('button', { name: 'Expand menu' });
	await open.click();
	await expect(page.getByRole('button', { name: 'Collapse menu' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(open).toBeFocused();
});
