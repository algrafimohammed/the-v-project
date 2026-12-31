import { expect, test, type Locator, type Page } from '@playwright/test';
import { openSetting } from './settings';

/** The screens beside Compare: one word in another language, words for a meaning, languages, words list. */

async function open(page: Page, path: string, button: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.controls').getByRole('button', { name: button })).toBeEnabled();
}

test('the side menu lists the three functions, then Saved and Help', async ({ page, isMobile }) => {
	await open(page, '/en/', 'Add +');
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	const nav = page.getByRole('navigation', { name: 'Main' });
	const names = await nav.locator('a .label').allTextContents();
	expect(names.map((n) => n.trim())).toEqual([
		'Compare words',
		'Translate a word',
		'Study board',
		'Saved',
		'Help'
	]);
	await nav.getByRole('link', { name: 'Translate a word' }).click();
	await expect(page).toHaveURL(/\/en\/across\/$/);
	await expect(page.getByRole('link', { name: 'Translate a word' })).toHaveAttribute(
		'aria-current',
		'page'
	);
});

test('one word in another language: a big circle with a pocket per meaning', async ({ page }) => {
	await open(page, '/en/across/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('عين');
	await page.keyboard.press('Enter');
	// It asks which language to translate into before the circle appears (note 28).
	await page.getByRole('dialog', { name: /^Translate .* into:/ }).getByRole('button', { name: 'English' }).click();
	await expect(page).toHaveURL(/\?x=ar%3A/);
	// The same circle as on every screen: a head with move and remove, and the word large in the middle.
	// (The mouse can rest on a meaning, whose card has a Move button of its own.)
	await expect(page.getByRole('button', { name: /^Move (?!the card)/ })).toHaveCount(1);
	await expect(page.locator('.bigword')).toHaveText('عين');
	const pockets = page.getByRole('list', { name: /^Meanings of/ });
	// The prototype's eight meanings first, then the dictionaries' meanings of the word.
	await expect(pockets.locator('> li').nth(7)).toBeAttached();
	expect(await pockets.locator('> li').count()).toBeGreaterThan(8);
	await expect(
		pockets.getByRole('list', { name: 'English' }).getByRole('button', { name: 'eye' }).first()
	).toBeVisible();
	await expect(pockets.getByText('No word yet').first()).toBeVisible();

	// Another target language redraws the pockets.
	await page.getByRole('combobox', { name: /^Words in/ }).selectOption('it');
	await expect(page).toHaveURL(/~it/);
	await expect(
		pockets.getByRole('list', { name: 'Italian' }).getByRole('button', { name: 'occhio' }).first()
	).toBeVisible();
});

test('one word in another language: list view, clear and undo', async ({ page }) => {
	await open(page, '/en/across/?w=en%3Aplay&l=it', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await page.locator('.controls').getByRole('button', { name: 'Clear the diagram' }).click();
	await expect(page.locator('.pocket')).toHaveCount(0);
	await page.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect(page.locator('.pocket').first()).toBeVisible();
});

test('words for a meaning: search meanings in any language and see each language around it', async ({ page }) => {
	await open(page, '/en/meaning/', 'Add meaning +');
	await page.locator('.controls').getByRole('button', { name: 'Add meaning +' }).click();
	const dialog = page.getByRole('dialog', { name: 'Choose a meaning' });
	const search = dialog.getByRole('searchbox', { name: 'Search meanings' });
	await expect(search).toBeFocused();
	await search.fill('occhio');
	await expect(dialog.getByRole('button', { name: /organ of sight/ })).toBeVisible();
	await search.fill('zzzz');
	await expect(dialog.getByText('No meaning matches that.')).toBeVisible();
	await search.fill('sight');
	await page.keyboard.press('ArrowDown');
	await expect(dialog.getByRole('button', { name: /organ of sight/ })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\?c=eye_organ/);
	// The meaning large in the middle of its circle, its words round it with their languages.
	await expect(page.locator('.bigword')).toHaveText('organ of sight');
	const words = page.getByRole('list', { name: /^organ of sight: / });
	for (const lang of ['Arabic', 'English', 'Italian', 'Persian']) await expect(words.getByText(lang).first()).toBeAttached();
	await words.getByRole('button', { name: /occhio/ }).click();
	await expect(
		page.getByRole('group', { name: 'occhio' }).getByRole('button', { name: 'Add occhio to the compare canvas' })
	).toBeVisible();
});

test('a meaning card puts the words for that meaning on the same canvas', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	// From the keyboard: on a phone the whole circle is too small to show this meaning until you zoom in.
	await page.locator('[data-concept="eye_organ"]').focus();
	await page.keyboard.press('Enter');
	await page
		.getByRole('group', { name: 'organ of sight' })
		.getByRole('button', { name: 'Words for this meaning in every language' })
		.click();
	await expect(page).toHaveURL(/\/en\/\?/);
	await expect(page.getByRole('list', { name: /^organ of sight: / }).getByRole('button', { name: 'چشم Persian', exact: true })).toBeVisible();
});

/** What the card of a meaning says of its word. */
async function cardWord(page: Page, concept: string) {
	await page.locator(`[data-concept="${concept}"]`).first().focus();
	const card = page.locator('#card-panel:not([inert])');
	await expect(card.locator('.title')).toBeVisible();
	return card.locator('.who');
}

test('words written alike are one circle, and each meaning has its own vowels on its card', async ({ page }) => {
	await open(page, '/en/?w=ar%3Aعالم', 'Add +');
	await expect(page.locator('.bigword')).toHaveText('عالم');
	await expect(await cardWord(page, 'world')).toHaveText('عَالَم');
	await expect(await cardWord(page, 'scholar')).toHaveText('عَالِم');
	await open(page, '/en/?w=ar%3Aأم', 'Add +');
	await expect(await cardWord(page, 'mother')).toHaveText('أُمّ');
	await expect(await cardWord(page, 'or_question')).toHaveText('أَمْ');
	// A word with one reading has its own vowels; a word of another language needs none.
	await open(page, '/en/?w=ar%3Aعين', 'Add +');
	await expect(await cardWord(page, 'spy')).toHaveText('عَيْن');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await expect(await cardWord(page, 'eye_organ')).toHaveCount(0);
});

test('what was kept while عالم, أم and گرم had two circles each still opens', async ({ page }) => {
	const circle = (uid: string, id: string, x: number) => ({ uid, kind: 'w', id, x, y: 0, s: 1 });
	const saved = { type: 'canvas', screen: 'canvas', at: '2026-12-24T00:00:00Z' };
	await page.addInitScript(
		(items) => localStorage.setItem('saved-items', JSON.stringify(items)),
		[
			{ ...saved, id: 's1', title: 'World', query: '?w=ar%3A%D8%B9%D8%A7%D9%84%D9%85%3A1,en%3Aworld', layout: { circles: [circle('c1', 'ar:عالم:1', 0), circle('c2', 'en:world', 900)], lastUid: 'c2', extras: [] } },
			{ ...saved, id: 's2', type: 'element', kind: 'word', screen: 'compare', title: 'أَمْ', lang: 'ar', query: '?w=ar%3A%D8%A3%D9%85%3A2' }
		]
	);
	await page.goto('/en/saved/');
	await page.locator('#saved-panel .tile-link', { hasText: 'أَمْ' }).click();
	await expect(page.locator('.bigword')).toHaveText('أم');
	await page.goto('/en/saved/');
	await page.getByRole('tab', { name: /^Study boards/ }).click();
	await page.locator('#saved-panel .tile-link', { hasText: 'World' }).click();
	await expect(page.locator('.circle')).toHaveCount(2);
	await expect(page.locator('.bigword').first()).toHaveText('عالم');
	// Addresses shared before: both readings are the one circle, wherever they were.
	await open(page, '/en/?w=ar%3Aعالم%3A1,ar%3Aعالم%3A2', 'Add +');
	await expect(page.locator('.circle')).toHaveCount(1);
	await expect(page.locator('.bigword')).toHaveText('عالم');
	await open(page, '/en/across/?x=fa%3Aگرم%3A2~en', 'Add +');
	await expect(page.locator('.bigword')).toHaveText('گرم');
	// And the pages of each reading lead to the word's.
	await page.goto(`/en/word/ar/${encodeURIComponent('عالم-2')}/`);
	await expect(page).toHaveURL(new RegExp(`/en/word/ar/${encodeURIComponent('عالم')}/$`));
	await expect(page.locator('h1')).toHaveText('عالم');
	await expect(page.locator('.meaning').filter({ hasText: 'عَالِم' }).first()).toBeVisible();
});

test('screens keep their canvas when you leave and come back', async ({ page, isMobile }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Help' }).click();
	await expect(page).toHaveURL(/\/en\/help\/$/);
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Compare words' }).click();
	await expect(page).toHaveURL(/\/en\/\?w=en%3Aeye/);
	await expect(page.locator('.bigword')).toHaveText('eye');
});

test('each screen keeps its own canvas and the view where it was left, however many times you switch', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'Switching screens from the open menu is checked on the desktop');
	await open(page, '/en/across/?x=ar%3A%D8%B9%D9%8A%D9%86~en', 'Add +');
	await open(page, '/en/?w=en%3Aeye,ar%3A%D8%B9%D9%8A%D9%86', 'Add +');
	const nav = page.getByRole('navigation', { name: 'Main' });
	const world = page.locator('.world');
	// Move the view away from where it was fitted.
	await page.locator('.plane').focus();
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(500);
	const view = await world.getAttribute('style');
	for (let round = 0; round < 3; round++) {
		await nav.getByRole('link', { name: 'Translate a word' }).click();
		await expect(page).toHaveURL(/\/en\/across\/\?x=ar%3A/);
		await expect(page.locator('.bigword')).toHaveCount(1);
		await nav.getByRole('link', { name: 'Compare words' }).click();
		await expect(page).toHaveURL(/\/en\/\?w=en%3Aeye,ar%3A/);
		await expect(page.locator('.bigword')).toHaveCount(2);
		await expect(world).toHaveAttribute('style', view!);
	}
	// The setting that carried one canvas to every screen is gone: the Canvas screen mixes them instead.
	await expect(page.getByRole('button', { name: 'Use one canvas on every screen' })).toHaveCount(0);
});

test('the Canvas screen adds a word, a note and shapes where you click, and keeps them', async ({ page }) => {
	await open(page, '/en/canvas/', 'Word +');
	const menu = page.getByRole('button', { name: 'Choose what to add' });
	await menu.click();
	const list = page.getByRole('group', { name: 'Add to the study board' });
	await expect(list.getByRole('button')).toHaveText([
		'Word',
		'Translate a word',
		'Words for a meaning',
		'Etymology',
		'Sentence',
		'Note',
		'Square',
		'Circle',
		'Line'
	]);
	// A note: choose it, then click where it goes.
	await list.getByRole('button', { name: 'Note' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Click where it should go' })).toBeVisible();
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.click(plane.x + plane.width / 2, plane.y + plane.height / 2);
	const note = page.getByRole('textbox', { name: 'Note' });
	await expect(note).toBeFocused();
	await note.fill('Compare these two');
	await note.blur();
	// A square, placed from the keyboard in the middle of the view.
	await menu.click();
	await list.getByRole('button', { name: 'Square' }).click();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Move square', exact: true })).toBeVisible();
	// The add button now adds squares; Escape stops choosing a place.
	await expect(page.locator('.controls').getByRole('button', { name: 'Square +' })).toBeVisible();
	await page.locator('.controls').getByRole('button', { name: 'Square +' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('button', { name: 'Move square', exact: true })).toHaveCount(1);
	// A word goes where the click was.
	await menu.click();
	await list.getByRole('button', { name: 'Word', exact: true }).click();
	await page.mouse.click(plane.x + 200, plane.y + plane.height - 150);
	await page.getByRole('combobox', { name: 'Add a word' }).fill('eye');
	// The list settles with the closest match first.
	await expect(page.getByRole('option').first()).toContainText(/^\s*eye/);
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/en\/canvas\/\?w=en%3Aeye/);
	await expect(page.locator('.bigword')).toHaveText('eye');
	// Everything is still there after a reload, the note's text too; Remove takes a shape away.
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('Compare these two');
	await page.getByRole('button', { name: 'Remove square' }).click();
	await expect(page.getByRole('button', { name: 'Move square', exact: true })).toHaveCount(0);
	await expect(page.locator('.bigword')).toHaveText('eye');
});

test('an etymology tree on the Canvas: labelled arrows, words that share a form, arrows pulled off and put back', async ({ page }) => {
	await open(page, '/en/canvas/', 'Word +');
	await page.getByRole('button', { name: 'Choose what to add' }).click();
	await page.getByRole('group', { name: 'Add to the study board' }).getByRole('button', { name: 'Etymology' }).click();
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.click(plane.x + plane.width / 2, plane.y + plane.height / 2);
	await expect(page.getByRole('dialog', { name: 'Which word’s etymology?' })).toBeVisible();
	await page.getByRole('combobox', { name: 'Which word’s etymology?' }).fill('sugar');
	await expect(page.getByRole('option').first()).toContainText(/^\s*sugar/);
	await page.keyboard.press('Enter');
	const tree = page.getByRole('region', { name: 'Etymology of sugar' });
	await expect(tree).toBeVisible();
	// Each step a circle with its meanings, oldest on the left, each arrow labelled with how the word passed.
	await expect(tree.locator('.circ.word')).toContainText('sugar');
	await expect(tree.getByRole('link', { name: 'inherited' }).first()).toHaveAttribute('href', '/en/etymology#inh');
	await expect(tree.getByRole('link', { name: 'borrowed' }).first()).toBeVisible();
	await expect(tree.locator('.circ.oldest, .circ.root').first()).toBeVisible();
	const word = (await tree.locator('.circ.word').boundingBox())!;
	const oldest = (await tree.locator('.circ.oldest, .circ.root').first().boundingBox())!;
	expect(oldest.x).toBeLessThan(word.x);
	await expect(tree.locator('.circ', { hasText: 'çucre' })).toContainText('Old French');
	// A step's card: its meanings, where it came from and went, and its source.
	await tree.getByRole('button', { name: 'Details of çucre' }).focus();
	await page.keyboard.press('Enter');
	const stepCard = page.getByRole('group', { name: 'çucre' });
	await expect(stepCard).toContainText('sugar (sweet crystalized powder)');
	await expect(stepCard).toContainText('Came from');
	await expect(stepCard).toContainText('Went on to');
	await expect(stepCard.getByRole('link', { name: /Open on Wiktionary/ })).toHaveAttribute('href', 'https://en.wiktionary.org/wiki/%C3%A7ucre#Old_French');
	// Like any other card it is on the canvas until it is deleted, and it opens the step's own tree.
	await expect(stepCard.getByRole('button', { name: 'Show the etymology of çucre' })).toBeVisible();
	await stepCard.getByRole('button', { name: /^Delete the card of/ }).focus();
	await page.keyboard.press('Enter');
	await expect(stepCard).toHaveCount(0);
	// A folded step opens and closes again from its own button.
	const folded = tree.getByRole('button', { name: /^Show the steps before / }).first();
	const name = (await folded.getAttribute('aria-label'))!.replace('Show the steps before ', '');
	await folded.focus();
	await page.keyboard.press('Enter');
	await expect(tree.getByRole('button', { name: `Fold the steps before ${name}` })).toHaveAttribute('aria-pressed', 'false');
	await tree.getByRole('button', { name: `Fold the steps before ${name}` }).focus();
	await page.keyboard.press('Enter');
	await expect(tree.getByRole('button', { name: `Show the steps before ${name}` })).toHaveAttribute('aria-pressed', 'true');
	// Other words of your languages that share a form hang from it, folded until opened.
	const more = tree.getByRole('button', { name: /\d+ more in your languages/ }).first();
	await more.focus();
	await page.keyboard.press('Enter');
	await expect(more).toHaveAttribute('aria-expanded', 'true');
	const kin = tree.getByRole('button', { name: /^Show the etymology of / }).first();
	await expect(kin).toBeVisible();
	await kin.focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.ety')).toHaveCount(2);
	// An arrow's end can be pulled off from the keyboard, deleted, and all put back.
	const arrow = tree.getByRole('button', { name: /^Arrow from / }).first();
	await arrow.focus();
	await page.keyboard.press('ArrowLeft');
	await expect(page.getByRole('status').filter({ hasText: 'Arrow pulled off' })).toBeVisible();
	await expect(tree.getByRole('button', { name: 'Delete this arrow' })).toBeVisible();
	await tree.getByRole('button', { name: 'Delete this arrow' }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('status').filter({ hasText: 'Arrow deleted.' })).toBeVisible();
	await tree.getByRole('button', { name: 'Put the arrows back' }).focus();
	await page.keyboard.press('Enter');
	await expect(tree.getByRole('button', { name: 'Put the arrows back' })).toHaveCount(0);
	// Each tree is resized on its own: the second one isn't linked to the first.
	await tree.getByRole('button', { name: 'Resize the etymology of sugar' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(tree.locator('.inner')).toHaveAttribute('style', /scale\(1\.1\)/);
	await expect(page.locator('.ety .inner').nth(1)).toHaveAttribute('style', /scale\(1\)/);
	// Saved, it opens on the canvas again; the trees stay after a reload.
	await tree.getByRole('group', { name: 'Controls for the etymology of sugar' }).getByRole('button', { name: 'Save' }).focus();
	await page.keyboard.press('Enter');
	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(page.locator('.ety')).toHaveCount(2);
	await page.goto('/en/saved/');
	await page.getByRole('tab', { name: /Etymologies\s*1/ }).click();
	// It opens on its own screen in Saved, as it was saved; Options puts it on the study board, where a click places it.
	await page.getByRole('tabpanel').getByRole('link', { name: 'sugar', exact: true }).click();
	await expect(page).toHaveURL(/\/en\/saved\/\?open=/);
	await expect(page.locator('.ety')).toHaveCount(1);
	await page.getByRole('button', { name: 'Options' }).click();
	await page.getByRole('button', { name: 'Add to a study board' }).click();
	await expect(page).toHaveURL(/\/en\/canvas\//);
	await expect(page.getByRole('status').filter({ hasText: 'Where to add the sugar?' })).toBeVisible();
	await expect(page.locator('.ety')).toHaveCount(2);
	const box = (await page.locator('.plane').boundingBox())!;
	await page.mouse.click(box.x + 80, box.y + box.height - 120);
	await expect(page.locator('.ety')).toHaveCount(3);
});

test('pressing a tree frames it with its controls, and a double click inside lists them', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'Double click is a mouse move; on a phone the frame has the same controls');
	await open(page, '/en/canvas/?ety=en%3Asugar', 'Word +');
	const tree = page.getByRole('region', { name: 'Etymology of sugar' });
	await expect(tree.locator('.circ.word')).toBeVisible();
	const at = await page.evaluate(() => {
		// An empty spot inside the tree's box and inside the window.
		const f = document.querySelector('.ety .frame')!.getBoundingClientRect();
		for (let x = Math.max(f.left, 300) + 20; x < Math.min(f.right, innerWidth) - 20; x += 12)
			for (let y = Math.max(f.top, 80) + 20; y < Math.min(f.bottom, innerHeight - 80) - 20; y += 12) {
				const el = document.elementFromPoint(x, y);
				if (el && !el.closest('.circ, button, a, .label')) return { x, y };
			}
		return null;
	});
	// A new tree comes framed; Escape takes the frame off (it stays while its controls have the keyboard), a press on the tree brings it back.
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.keyboard.press('Escape');
	await expect(tree.locator('.frame.on')).toHaveCount(0);
	await page.mouse.click(at!.x, at!.y);
	await expect(tree.locator('.frame.on')).toHaveCount(1);
	await expect(page.locator('.plus-here')).toHaveCount(0);
	await page.mouse.dblclick(at!.x, at!.y);
	await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText(['Move', 'Save', 'Close']);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('menu')).toHaveCount(0);
	expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
});

test('a double click on the empty study board shows a small plus, and only that opens the list', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'Double click is a mouse move');
	await open(page, '/en/canvas/', 'Word +');
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.dblclick(plane.x + 300, plane.y + 300);
	const plus = page.getByRole('button', { name: 'Add here' });
	await expect(plus).toBeVisible();
	await expect(page.getByRole('dialog', { name: 'Add a word' })).toHaveCount(0);
	await plus.click();
	await expect(page.getByRole('dialog', { name: 'Add a word' })).toBeVisible();
});

test('Advanced settings bring back the compact etymology cards', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('advanced-settings', JSON.stringify({ compactEty: true })));
	await open(page, '/en/canvas/?ety=en%3Asugar', 'Word +');
	const tree = page.getByRole('region', { name: 'Etymology of sugar' });
	await expect(tree.locator('.node.word')).toContainText('sugar');
	await expect(tree.locator('.circ')).toHaveCount(0);
});

test('a word’s meanings sit in bubbles under their headings, opening as you zoom in', async ({ page }) => {
	await open(page, '/en/?w=en%3Ahead', 'Add +');
	const closed = page.locator('li.bubble.closed').first();
	await expect(closed).toBeVisible();
	await expect(closed.getByRole('button')).toContainText(/\d+ meanings/);
	const before = await page.locator('li.bubble:not(.closed)').count();
	await closed.getByRole('button').focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('li.bubble:not(.closed)')).not.toHaveCount(before);
	// Pressing one zooms in to it, which can open its neighbours too.
	expect(await page.locator('li.bubble:not(.closed)').count()).toBeGreaterThan(before);
});

test('a closed bubble opens at a press, and a drag from it moves the canvas', async ({ page }) => {
	await open(page, '/en/?w=en%3Ahead', 'Add +');
	const closed = page.locator('li.bubble.closed:not(.out)').first();
	await expect(closed).toBeVisible();
	const world = page.locator('.plane .world');
	const scale = () => world.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
	const left = () => world.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e);
	// The first view settles once the fonts have been measured.
	let last = 0;
	await expect.poll(async () => { const now = await scale(); const same = now === last; last = now; return same; }, { intervals: [400] }).toBe(true);
	const [k, x] = [await scale(), await left()];
	const box = (await closed.boundingBox())!;
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.move(at.x + 40, at.y, { steps: 4 });
	await page.mouse.up();
	expect(Math.round((await left()) - x)).toBe(40);
	expect(await scale()).toBeCloseTo(k, 5);
	await page.mouse.click(at.x + 40, at.y);
	await expect.poll(scale).toBeGreaterThan(k * 1.2);
});

test('a machine-translated meaning is marked, with a key, and its card shows the original wording', async ({ page }) => {
	// No translations are published yet, so the test adds one Arabic translation to each meaning that lacks Arabic.
	await page.route('**/eb/*.json', async (route) => {
		const res = await route.fetch();
		const body = (await res.json()) as Record<string, { c: Record<string, [string | Record<string, string>, ...unknown[]]> }>;
		for (const rec of Object.values(body))
			for (const c of Object.values(rec.c ?? {})) {
				const g = typeof c[0] === 'string' ? { en: c[0] } : c[0];
				if (!g.ar && g.en) c[0] = { ...g, 'ar~': `ترجمة: ${g.en}` };
			}
		await route.fulfill({ response: res, json: body });
	});
	await open(page, '/ar/?w=en%3Aloot', 'أضف +');
	const marked = page.locator('[data-concept]', { has: page.locator('.marker') }).first();
	await expect(marked).toContainText('ترجمة:');
	// What the letter means shows only while such a meaning is pointed at or has the focus.
	const key = page.locator('.marker-key');
	await expect(key).toHaveCount(0);
	await marked.focus();
	await expect(key).toContainText('مترجم آليًا');
	await page.locator('.plane').focus();
	await expect(key).toHaveCount(0);
	// From the keyboard: on a phone the meaning can sit under the toolbar or a neighbour's text.
	await marked.focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.pinned');
	await expect(card.locator('.title')).toContainText('ترجمة:');
	await card.getByRole('button', { name: 'اعرض الصياغة الأصلية' }).click();
	await expect(card.locator('.title')).not.toContainText('ترجمة:');
	await expect(card).toContainText('الصياغة الأصلية (الإنجليزية)');
	await expect(card.getByRole('button', { name: 'اعرض الترجمة' })).toHaveAttribute('aria-pressed', 'true');
});

test('a label opens the page that explains it; a word card opens its etymology', async ({ page }) => {
	await page.goto('/en/etymology/#bor');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('How words pass between steps');
	await expect(page.getByRole('group', { name: 'borrowed' })).toContainText('Taken from another language');
	await expect(page.getByRole('group', { name: 'borrowed' })).toBeInViewport({ ratio: 0.99 });
	await page.keyboard.press('Escape');
	await page.getByRole('button', { name: 'uncertain', exact: true }).last().press('Enter');
	await expect(page.getByRole('group', { name: 'uncertain' })).toContainText('yellow arrow');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await page.locator('.hcard.world').getByRole('button', { name: 'Etymology' }).click();
	// The tree comes beside the word, on the same screen.
	await expect(page.getByRole('region', { name: 'Etymology of eye' })).toBeVisible();
	await expect(page).toHaveURL(/\/en\/\?w=en%3Aeye/);
	await expect(page.locator('.bigword')).toHaveText('eye');
});

test('Add stays the right-most control', async ({ page }) => {
	for (const path of ['/en/?w=en%3Aeye', '/en/canvas/?w=en%3Aeye']) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		const buttons = page.locator('.controls > .cluster:not(.history)').first().getByRole('button');
		await expect(buttons.first()).toBeVisible();
		const last = buttons.last();
		const name = (await last.getAttribute('aria-label')) ?? (await last.textContent())!;
		expect(name).toMatch(path.includes('canvas') ? /Choose what to add/ : /Add \+/);
	}
});

test('saved diagrams and words are listed on the Saved screen and open again', async ({ page, isMobile }) => {
	await open(page, '/en/?w=en%3Aeye,ar%3A%D8%B9%D9%8A%D9%86', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Save this diagram' }).click();
	await expect(page.locator('.pill').filter({ hasText: 'Saved. Find it on the Saved screen.' })).toBeVisible();
	// A word from its card.
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await page.locator('.hcard.world').getByRole('button', { name: 'Save word' }).click();
	await page.goto('/en/saved/');
	await page.waitForLoadState('networkidle');
	const tabs = page.getByRole('tablist', { name: 'Saved' });
	await expect(tabs.getByRole('tab')).toHaveText([/Diagrams\s*1/, /Elements\s*1/, /Etymologies\s*0/, /Study boards\s*0/]);
	await tabs.getByRole('tab', { name: /Elements/ }).click();
	await expect(page.getByRole('tabpanel').locator('a.tile-link')).toHaveCount(1);
	await tabs.getByRole('tab', { name: /Etymologies/ }).focus();
	await page.keyboard.press('ArrowLeft');
	await expect(tabs.getByRole('tab', { name: /Elements/ })).toBeFocused();
	await tabs.getByRole('tab', { name: /Diagrams/ }).click();
	// A saved diagram opens on a screen of its own here, with Back and Options at the top.
	await page.getByRole('tabpanel').getByRole('link').first().click();
	await expect(page).toHaveURL(/\/en\/saved\/\?open=[^&]+&w=en%3Aeye,ar%3A/);
	await expect(page.locator('.bigword')).toHaveCount(2);
	await expect(page.locator('.controls').getByRole('button', { name: 'Saved: no changes since' })).toBeVisible();
	// With no change, Back goes straight back to the grid.
	await page.getByRole('button', { name: 'Back to Saved' }).click();
	await expect(page).toHaveURL(/\/en\/saved\/$/);
	await expect(page.getByRole('tablist', { name: 'Saved' })).toBeVisible();
	await page.getByRole('button', { name: /^Remove / }).first().click();
	await expect(page.getByRole('tab', { name: /Diagrams\s*0/ })).toBeVisible();
	void isMobile;
});

test('Advanced settings: IPA under each word, on the screen as a quick setting', async ({ page, isMobile }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await expect(dialog.getByRole('tab')).toHaveText(['Customization', 'Languages', 'Accessibility', 'Account', 'Licensing', 'About']);
	await openSetting(dialog, 'ipaUnder');
	await dialog.getByRole('switch', { name: 'IPA under each word' }).check();
	await dialog.getByRole('checkbox', { name: 'Add to the screen: IPA under each word' }).check();
	// The first Escape closes the circle, the next the settings.
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	if (isMobile) await page.keyboard.press('Escape');
	await expect(page.locator('.bigword .c-ipa')).toHaveText(/aɪ/);
	const quick = page.getByRole('group', { name: 'Quick settings' });
	await expect(page.getByText('“IPA under each word” is now on the canvas.', { exact: false })).toBeVisible();
	await page.getByRole('button', { name: 'Got it' }).click();
	await quick.getByRole('button', { name: 'IPA under each word', exact: true }).click();
	await expect(quick.getByRole('button', { name: 'IPA under each word', exact: true })).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('.bigword .c-ipa')).toHaveCount(0);
});

test('a word card links to Wiktionary beside Forvo, and the words page has a circle for adding a word', async ({ page }) => {
	await open(page, '/en/?w=ar%3A%D8%B9%D9%8A%D9%86', 'Add +');
	await page.locator('.bigword').focus();
	await page.keyboard.press('Enter');
	const link = page.locator('.hcard.world').getByRole('link', { name: 'Wiktionary (opens in a new tab)' });
	await expect(link).toHaveAttribute('href', 'https://en.wiktionary.org/wiki/%D8%B9%D9%8A%D9%86#Arabic');
	await page.goto('/en/words/');
	await page.getByRole('button', { name: 'Add a word', exact: true }).press('Enter');
	await expect(page.getByRole('group', { name: 'Add a word', exact: true })).toBeFocused();
});

test('saved languages come first in lists and are the only ones offered for the site', async ({ page, isMobile }) => {
	await page.goto('/en/languages/');
	await page.waitForLoadState('networkidle');
	await page.getByRole('checkbox', { name: /Italian/ }).check();
	await page.getByRole('checkbox', { name: /English/ }).check();
	await expect(page.getByRole('status')).toHaveText('2 languages saved.');

	await page.goto('/en/');
	await page.waitForLoadState('networkidle');
	// After a word, its nearest words are offered, those of the saved languages first.
	await page.goto('/en/?w=ar%3Aعين');
	await page.waitForLoadState('networkidle');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const near = page.getByRole('list', { name: /^Closest to/ }).getByRole('button');
	await expect(near.first()).toContainText('English');
	await expect(near.nth(1)).toContainText('Italian');
	await page.keyboard.press('Escape');

	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Site language' }).click();
	const site = page.getByRole('list', { name: 'Site language' });
	await expect(site.getByRole('link')).toHaveCount(2);
	await expect(site.getByRole('link', { name: 'فارسی' })).toHaveCount(0);
});

test('the words list lives behind About and takes suggestions', async ({ page }) => {
	await page.goto('/en/about/');
	await page.waitForLoadState('networkidle');
	await page.getByRole('link', { name: /^Every word/ }).press('Enter');
	await expect(page).toHaveURL(/\/en\/words\/$/);
	await page.getByRole('button', { name: 'Add a word', exact: true }).press('Enter');
	const form = page.locator('form');
	const submit = form.getByRole('button', { name: 'Add to my suggestions' });
	await submit.click();
	await expect(form.getByRole('status')).not.toBeEmpty();
	await form.getByRole('combobox', { name: 'Language' }).selectOption('it');
	await form.getByRole('textbox', { name: 'Word', exact: true }).fill('sole');
	await form.getByRole('textbox', { name: 'Meaning, in a few words' }).fill('the star we orbit');
	await submit.click();
	await expect(form.getByRole('status')).toHaveText('Added to your suggestions on this device.');
	await expect(page.getByRole('heading', { name: 'Your suggestions on this device: 1' })).toBeVisible();
});

test('a line put on the study board is drawn, and can be picked for linking', async ({ page }) => {
	await open(page, '/en/canvas/', 'Word +');
	const plane = (await page.locator('.plane').boundingBox())!;
	// Linking takes two things at least.
	for (const [kind, down] of [
		['Line', 0.35],
		['Square', 0.7]
	] as const) {
		await page.getByRole('button', { name: 'Choose what to add' }).click();
		await page.getByRole('group', { name: 'Add to the study board' }).getByRole('button', { name: kind }).click();
		await page.mouse.click(plane.x + plane.width / 2, plane.y + plane.height * down);
	}
	const line = page.locator('.extras svg.line');
	expect((await line.boundingBox())!.width).toBeGreaterThan(100);
	// The button is there once a thing is pressed.
	const box = (await page.locator('.extras .box.square').boundingBox())!;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.getByRole('button', { name: 'Link things' }).click();
	await page.getByRole('button', { name: 'Move line', exact: true }).click();
	await expect(line.locator('.halo')).toBeAttached();
});

test('a word’s circle is made smaller by its edge', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	const circle = page.locator('.circle').first();
	await expect(circle).toBeVisible();
	const c = (await circle.boundingBox())!;
	const edge = { x: c.x + 1, y: c.y + c.height / 2 };
	await page.mouse.move(edge.x, edge.y);
	await page.mouse.down();
	await page.mouse.move(edge.x + 30, edge.y, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => (await circle.boundingBox())!.width).toBeLessThan(c.width - 40);
});

test('an Arabic word whose readings repeat still gets its suggestions', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const box = page.getByRole('combobox', { name: 'Add a word' });
	for (const w of ['بطر', 'فش']) {
		await box.fill(w);
		await expect(page.getByRole('option').filter({ has: page.locator('.hw', { hasText: /[ء-ي]/ }) }).first()).toBeVisible();
		await expect(page.locator('.rootopt').first()).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test('a word file that fails is said to have failed, and is asked for again', async ({ page }) => {
	let down = true;
	// Only the word files: the downloads, which would answer without them, don't arrive.
	await page.context().route(/\.bin$/, (r) => r.abort());
	await page.context().route(/\/data\/..\/[^/]+\/kb\//, (r) => (down ? r.fulfill({ status: 500, body: 'no' }) : r.continue()));
	await page.goto('/en/words/');
	const box = page.getByRole('searchbox').or(page.getByRole('textbox')).first();
	await box.fill('lighthouse');
	await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
	down = false;
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('link', { name: /lighthouse/ }).first()).toBeVisible();
});

test('things linked to a shape follow it when one of its edges is dragged', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'layout:canvas',
			JSON.stringify({
				circles: [],
				lastUid: null,
				extras: [
					{ uid: 'a', kind: 'square', x: 0, y: 0, w: 200, h: 200, g: 'g1' },
					{ uid: 'b', kind: 'square', x: 400, y: 0, w: 100, h: 100, g: 'g1' }
				]
			})
		)
	);
	await open(page, '/en/canvas/', 'Word +');
	const boxes = page.locator('.extras .box');
	await expect(boxes).toHaveCount(2);
	const [a, b] = [(await boxes.nth(0).boundingBox())!, (await boxes.nth(1).boundingBox())!];
	// The bottom edge only: the shape's middle goes down, its width stays.
	await page.mouse.move(a.x + a.width / 4, a.y + a.height);
	await page.mouse.down();
	await page.mouse.move(a.x + a.width / 4, a.y + a.height + 60, { steps: 4 });
	await page.mouse.up();
	const [a2, b2] = [(await boxes.nth(0).boundingBox())!, (await boxes.nth(1).boundingBox())!];
	expect(a2.height - a.height).toBeGreaterThan(50);
	expect(b2.y - b.y).toBeCloseTo((a2.height - a.height) / 2, 0);
	expect(b2.width).toBeCloseTo(b.width, 0);
});

test('quick settings on two lines go where they are dropped, on either line', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	const quick = ['ipaUnder', 'hideOld', 'compactEty', 'showOriginal', 'fullTrees', 'bubbles', 'hideOffensive', 'allStepMeanings', 'ownPathOnly', 'edgePointers', 'allOrders'];
	await page.addInitScript((q) => !localStorage.getItem('advanced-settings') && localStorage.setItem('advanced-settings', JSON.stringify({ quick: q, v: 2 })), quick);
	await open(page, '/en/', 'Add +');
	const items = page.locator('.quick [data-opt]');
	await expect(items).toHaveCount(quick.length);
	const at = await items.evaluateAll((els) => els.map((e) => ({ o: (e as HTMLElement).dataset.opt!, top: (e as HTMLElement).offsetTop, r: e.getBoundingClientRect().toJSON() })));
	const second = at.findIndex((x) => x.top > at[0].top);
	expect(second).toBeGreaterThan(1);
	const mid = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
	const from = mid(at[1].r);
	// Dropped at the end of the first line, it stays on that line: nothing of the second goes before it.
	const end = at[second - 1].r;
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.waitForTimeout(450);
	await page.mouse.move(end.x + end.width - 4, end.y + end.height / 2, { steps: 5 });
	await page.mouse.up();
	const want = quick.filter((q) => q !== at[1].o);
	want.splice(second - 1, 0, at[1].o);
	expect(await items.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.opt))).toEqual(want);
});

test('a font that cannot be kept leaves the font in use as it was', async ({ page, isMobile }) => {
	await page.addInitScript(() => {
		const put = IDBObjectStore.prototype.put;
		IDBObjectStore.prototype.put = function (...a) {
			const r = put.apply(this, a);
			this.transaction.abort(); // as a full device does
			return r;
		};
	});
	await open(page, '/en/', 'Add +');
	const size = await page.evaluate(() => document.fonts.size);
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	await page.locator('dialog[open]').getByRole('button', { name: 'Font', exact: true }).click();
	await page.locator('input[type=file]').first().setInputFiles('node_modules/@fontsource-variable/noto-naskh-arabic/files/noto-naskh-arabic-latin-wght-normal.woff2');
	await expect(page.getByText('This file could not be read as a font.')).toBeAttached();
	expect(await page.evaluate(() => [...document.fonts].filter((f) => /Own Font/.test(f.family)).length)).toBe(0);
	expect(await page.evaluate(() => document.fonts.size)).toBe(size);
});

test('a board saved while its circles were smaller keeps its overlaps when added to another', async ({ page }) => {
	await page.addInitScript(() =>
		localStorage.setItem(
			'saved-items',
			JSON.stringify([
				{
					id: 's1', type: 'canvas', title: 'Small board', screen: 'canvas', query: '?w=en%3Aeye,en%3Ahead', at: '2026-12-24T00:00:00Z',
					layout: {
						circles: [
							{ uid: 'c1', kind: 'w', id: 'en:eye', x: 0, y: 0, s: 1 },
							{ uid: 'c2', kind: 'w', id: 'en:head', x: 320, y: 0, s: 1 }
						],
						lastUid: 'c2',
						r0: { c1: 200, c2: 200 },
						extras: []
					}
				}
			])
		)
	);
	await open(page, '/en/canvas/?place=s1', 'Word +');
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.click(plane.x + plane.width / 2, plane.y + plane.height / 2);
	const circles = page.locator('.circle');
	await expect(circles).toHaveCount(2);
	// Saved four fifths of the way apart, they are so again at the size they have now.
	const part = async () => {
		const [a, b] = [(await circles.nth(0).boundingBox())!, (await circles.nth(1).boundingBox())!];
		return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) / ((a.width + b.width) / 2);
	};
	await expect.poll(part).toBeGreaterThan(0.76);
	expect(await part()).toBeLessThan(0.84);
});

test('machine translations are marked beside the word, beside each meaning or not at all', async ({ page }) => {
	await page.route('**/eb/*.json', async (route) => {
		const res = await route.fetch();
		const body = (await res.json()) as Record<string, { c: Record<string, [string | Record<string, string>, ...unknown[]]> }>;
		for (const rec of Object.values(body)) for (const c of Object.values(rec.c ?? {})) if (typeof c[0] === 'string') c[0] = { en: c[0], 'ar~': `ترجمة: ${c[0]}` };
		await route.fulfill({ response: res, json: body });
	});
	await open(page, '/ar/?w=en%3Aloot', 'أضف +');
	const own = page.locator('.head .marker');
	const marked = page.locator('[data-concept]', { has: page.locator('.marker') }).first();
	// The usual: one mark by the circle's head; a meaning's own shows when it is reached.
	await expect(own).toBeVisible();
	await expect(marked.locator('.marker')).toBeHidden();
	await marked.focus();
	await expect(marked.locator('.marker')).toBeVisible();
	const as = async (aiMarks: string) => {
		await page.evaluate((v) => localStorage.setItem('look', JSON.stringify({ aiMarks: v })), aiMarks);
		await page.reload();
		await expect(page.locator('[data-concept]').first()).toBeAttached();
	};
	await as('full');
	await expect(own).toHaveCount(0);
	await expect(marked.locator('.marker')).toBeVisible();
	await as('none');
	await expect(own).toHaveCount(0);
	await marked.focus();
	await expect(marked.locator('.marker')).toBeHidden();
	await expect(page.locator('.marker-key')).toHaveCount(0);
});

test('an open card stays open when the canvas is pressed', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	const word = page.locator('.bigword').first();
	await word.focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.pinned');
	await expect(card).toBeVisible();
	const plane = (await page.locator('.plane').boundingBox())!;
	const c = (await card.boundingBox())!;
	// Empty canvas, away from the card and the buttons.
	const spot = await page.evaluate(
		({ p, c }) => {
			for (let y = p.y + p.height - 160; y > p.y + 80; y -= 12)
				for (let x = p.x + 12; x < p.x + p.width - 12; x += 12)
					if ((x < c.x - 8 || x > c.x + c.width + 8 || y < c.y - 8 || y > c.y + c.height + 8) && document.elementFromPoint(x, y)?.classList.contains('plane')) return { x, y };
			return null;
		},
		{ p: plane, c }
	);
	await page.mouse.click(spot!.x, spot!.y);
	await expect(card).toBeVisible();
	await page.keyboard.press('Escape');
});

test('things inside an etymology tree’s box, between its steps, can be pressed', async ({ page }) => {
	await page.goto('/en/canvas/?ety=en%3Asugar');
	await expect(page.locator('.ety .circ').first()).toBeVisible();
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('layout:canvas') ?? '{}').extras?.[0]?.w ?? 0)).toBeGreaterThan(400);
	await page.waitForTimeout(500);
	// A small square inside the tree's box, on the screen, where no step or control is.
	const at = await page.evaluate(() => {
		const lay = JSON.parse(localStorage.getItem('layout:canvas')!);
		const plane = document.querySelector('.plane')!.getBoundingClientRect();
		const t = document.querySelector('.ety')!.getBoundingClientRect();
		const m = new DOMMatrix(getComputedStyle(document.querySelector('.world')!).transform);
		const free = (x: number, y: number) => document.elementFromPoint(x, y)?.classList.contains('plane');
		for (let y = Math.max(t.top, plane.top) + 60; y < Math.min(t.bottom, plane.bottom) - 60; y += 6)
			for (let x = Math.max(t.left, plane.left) + 50; x < Math.min(t.right, plane.right) - 30; x += 6)
				if (free(x - 33, y) && [-22, 0, 22].every((dx) => [-22, 0, 22].every((dy) => free(x + dx, y + dy)))) {
					const side = 40 / m.a;
					lay.extras.push({ uid: 'zz9', kind: 'square', x: (x - plane.x - m.e) / m.a, y: (y - plane.y - m.f) / m.a, w: side, h: side });
					return JSON.stringify(lay);
				}
		throw new Error('no empty spot between the steps');
	});
	// In this tab's own canvas.
	await page.addInitScript((v) => localStorage.setItem(`tab:${sessionStorage.getItem('tab')}:layout:canvas`, v), at);
	await page.goto('/en/canvas/');
	const box = page.locator('.extras .box.square');
	await expect(box).toBeVisible();
	await page.waitForTimeout(600);
	const b = (await box.boundingBox())!;
	const mid = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
	await page.mouse.click(mid.x, mid.y);
	await expect(box).toHaveClass(/selected/);
	// Beside it, still between the steps, a right click is the tree's.
	await page.mouse.click(b.x - 13, mid.y, { button: 'right' });
	await expect(page.getByRole('menuitem', { name: 'Close' }).or(page.getByRole('button', { name: 'Close', exact: true })).first()).toBeVisible();
	await page.keyboard.press('Escape');
	await page.mouse.click(mid.x, mid.y);
	await expect(box).toHaveClass(/selected/);
	await page.mouse.move(mid.x, mid.y);
	await page.mouse.down();
	await page.mouse.move(mid.x - 40, mid.y + 10, { steps: 4 });
	await page.mouse.up();
	expect(Math.round((await box.boundingBox())!.x - b.x)).toBeCloseTo(-40, -1);
});

test('the example of the tip is gone on the next visit; what the person put there stays', async ({ page }) => {
	await open(page, '/en/', 'Add +');
	await page.locator('.start-tip a').click();
	await expect(page.locator('.bigword')).toHaveCount(2);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('screen:compare'))).toContain('eye');
	await open(page, '/en/', 'Add +');
	await page.waitForTimeout(500);
	await expect(page.locator('.bigword')).toHaveCount(0);
	// The same two words opened from a link are the person's own.
	await open(page, '/en/?w=en%3Aeye,ar%3A%D8%B9%D9%8A%D9%86', 'Add +');
	await expect(page.locator('.bigword')).toHaveCount(2);
	await open(page, '/en/', 'Add +');
	await expect(page.locator('.bigword')).toHaveCount(2);
});

for (const [device, site] of [['ar-SA', 'ar'], ['en-GB', 'en'], ['it-IT', 'it'], ['fa-IR', 'fa'], ['fr-FR', 'en']] as const)
	test(`a first visit from a device in ${device} opens empty in ${site}, with a way to start`, async ({ browser, baseURL, isMobile }) => {
		const ctx = await browser.newContext({ baseURL, locale: device, ...(isMobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {}) });
		const page = await ctx.newPage();
		await page.goto('/');
		await expect(page).toHaveURL(new RegExp(`/${site}/$`));
		await expect(page.locator('html')).toHaveAttribute('lang', site);
		await expect(page.locator('html')).toHaveAttribute('dir', site === 'ar' || site === 'fa' ? 'rtl' : 'ltr');
		await expect(page.locator('.start-tip')).toBeVisible();
		await expect(page.locator('.circle')).toHaveCount(0);
		await ctx.close();
	});

test('the front page goes straight to the app: the language list shows only without JavaScript', async ({ browser, baseURL }) => {
	const ctx = await browser.newContext({ baseURL, locale: 'en-GB' });
	const page = await ctx.newPage();
	// The app is slow to answer, so the front page has the time to show something.
	await page.route(/\/en\/(\?|$)/, async (route) => (await new Promise((r) => setTimeout(r, 800)), route.continue()));
	await page.addInitScript(() => {
		const look = () => {
			if (document.querySelector('.root-picker')?.checkVisibility()) sessionStorage.setItem('flashed', '1');
			sessionStorage.setItem('looked', '1');
		};
		if (location.pathname === '/') setInterval(look, 20);
	});
	await page.goto('/?w=en%3Aeye');
	await expect(page).toHaveURL(/\/en\/\?w=en(%3A|:)eye/);
	expect(await page.evaluate(() => [sessionStorage.getItem('looked'), sessionStorage.getItem('flashed')])).toEqual(['1', null]);
	await ctx.close();

	const plain = await browser.newContext({ baseURL, javaScriptEnabled: false });
	const list = await plain.newPage();
	await list.goto('/');
	await expect(list.getByRole('link', { name: 'English' })).toBeVisible();
	await plain.close();
});

/** Presses the first meaning whose text nothing covers, and gives back its name. */
async function pressFreeMeaning(page: Page): Promise<string> {
	const at = await page.evaluate(() => {
		for (const e of document.querySelectorAll('button.meaning')) {
			const r = e.getBoundingClientRect();
			const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
			if (e.contains(document.elementFromPoint(x, y))) return { x, y, id: e.getAttribute('data-concept')! };
		}
		throw new Error('no meaning in the open');
	});
	await page.mouse.click(at.x, at.y);
	return at.id;
}

test('cards pressed open belong to the canvas: they stay, move and zoom with it, and go only when deleted', async ({ page, isMobile }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	const cards = page.locator('.hcard.world');
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await expect(cards).toHaveCount(1);
	await expect(cards.first()).toContainText('eye');
	// Escape gives the focus back and leaves the card.
	await page.keyboard.press('Escape');
	await expect(page.locator('.bigword').first()).toBeFocused();
	await expect(cards).toHaveCount(1);
	// Pressing the word again brings back its card rather than a second one.
	await page.keyboard.press('Enter');
	await expect(cards).toHaveCount(1);
	await expect(cards.first().locator('.hc-title')).toBeFocused();
	await page.keyboard.press('Escape');
	// A second card doesn't take the first one away, nor lie over it while there is room.
	const id = await pressFreeMeaning(page);
	await expect(cards).toHaveCount(2);
	await page.waitForTimeout(400);
	const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
	if (isMobile) expect(Math.abs(b.y - a.y)).toBeGreaterThan(20);
	else expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1).toBe(true);
	// They zoom with everything else.
	await page.getByRole('button', { name: 'Zoom out' }).click();
	await expect.poll(async () => (await cards.nth(0).boundingBox())!.width).toBeLessThan(a.width * 0.95);
	// Moved from the keyboard, and undone.
	const was = await cards.nth(0).locator('xpath=..').getAttribute('style');
	await cards.nth(0).getByRole('button', { name: 'Move the card' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(cards.nth(0).locator('xpath=..')).not.toHaveAttribute('style', was!);
	await page.keyboard.press('Control+z');
	await expect(cards.nth(0).locator('xpath=..')).toHaveAttribute('style', was!);
	// They are there on the next visit, and without the word they came from.
	await page.reload();
	await expect(cards).toHaveCount(2);
	await expect(cards.nth(0)).toContainText('Wiktionary');
	await page.getByRole('button', { name: 'Remove eye' }).focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.circle')).toHaveCount(0);
	await expect(cards).toHaveCount(2);
	await expect(cards.nth(1)).toHaveAttribute('id', /^card-/);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('layout:compare')!).extras.map((e: { card: { id: string } }) => e.card.id))).toEqual(['en:eye', id]);
	// Its cross deletes it; undo brings it back; Delete does the same to the one pressed last.
	await cards.nth(1).getByRole('button', { name: /^Delete the card of/ }).focus();
	await page.keyboard.press('Enter');
	await expect(cards).toHaveCount(1);
	await page.keyboard.press('Control+z');
	await expect(cards).toHaveCount(2);
});

test('a card shown on hover goes by itself, and joins the canvas when it is dragged', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'There is no hover on a phone');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	const word = (await page.locator('.bigword').first().boundingBox())!;
	const preview = page.locator('#card-panel:not([inert])');
	await page.mouse.move(word.x + word.width / 2, word.y + word.height / 2);
	await expect(preview).toBeVisible();
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.move(plane.x + 5, plane.y + plane.height - 5, { steps: 3 });
	await expect(preview).toHaveCount(0);
	await expect(page.locator('.hcard.world')).toHaveCount(0);
	await page.mouse.move(word.x + word.width / 2, word.y + word.height / 2);
	await expect(preview).toBeVisible();
	await page.waitForTimeout(250);
	const head = (await preview.locator('.hc-head').boundingBox())!;
	await page.mouse.move(head.x + head.width / 2, head.y + 8, { steps: 4 });
	await page.mouse.down();
	await page.mouse.move(head.x + head.width / 2 + 30, head.y + 38, { steps: 4 });
	await page.mouse.up();
	await expect(page.locator('.hcard.world')).toHaveCount(1);
	await expect(preview).toHaveCount(0);
	const now = (await page.locator('.hcard.world .hc-head').boundingBox())!;
	expect(Math.abs(now.x - head.x - 30)).toBeLessThan(4);
	expect(Math.abs(now.y - head.y - 30)).toBeLessThan(4);
	// Right click offers to delete it.
	await page.mouse.click(now.x + now.width / 2, now.y + 8, { button: 'right' });
	await page.getByRole('button', { name: 'Remove eye (card)' }).or(page.getByRole('menuitem', { name: 'Remove eye (card)' })).first().click();
	await expect(page.locator('.hcard.world')).toHaveCount(0);
});

test('cards are saved with their diagram and come along to a study board', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.hcard.world')).toHaveCount(1);
	await page.keyboard.press('Escape');
	await page.locator('.controls').getByRole('button', { name: 'Save this diagram' }).click();
	const id = await page.evaluate(() => JSON.parse(localStorage.getItem('saved-items')!)[0].id as string);
	await open(page, `/en/canvas/?place=${id}`, 'Word +');
	await expect(page.getByRole('status').filter({ hasText: 'Click where it should go' })).toBeVisible();
	const plane = (await page.locator('.plane').boundingBox())!;
	await page.mouse.click(plane.x + plane.width / 2, plane.y + plane.height / 2);
	await expect(page.locator('.bigword')).toHaveCount(1);
	await expect(page.locator('.hcard.world')).toHaveCount(1);
	await expect(page.locator('.hcard.world')).toContainText('eye');
});

test('reaching a card out of view with Tab moves the canvas to it, and the view stays true', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	const cards = page.locator('.hcard.world');
	await expect(cards).toHaveCount(1);
	await page.locator('.plane').focus();
	for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowRight');
	await page.waitForTimeout(400);
	// The way Tab brings a control into view: the browser scrolls what holds it.
	await cards.first().getByRole('button', { name: 'Save word' }).focus();
	await expect(cards.first().getByRole('button', { name: 'Save word' })).toBeInViewport();
	expect(await page.locator('.plane').evaluate((e) => [e.scrollLeft, e.scrollTop])).toEqual([0, 0]);
});

test('a meaning only one word has opens its card on every screen, and a second press goes to that card', async ({ page }) => {
	await open(page, '/en/across/?x=en%3Aeye', 'Add +');
	const cards = page.locator('.hcard.world');
	const own = page.locator('.pk-gloss[data-concept*="|"]').first();
	await own.focus();
	await page.keyboard.press('Enter');
	await expect(cards).toHaveCount(1);
	await expect(own).toHaveAttribute('aria-expanded', 'true');
	await expect(own).toHaveAttribute('aria-controls', /^card-/);
	await page.keyboard.press('Escape');
	await page.locator('.plane').focus();
	for (let i = 0; i < 9; i++) await page.keyboard.press('Shift+ArrowUp');
	await expect(cards.first()).not.toBeInViewport();
	await own.evaluate((e) => (e as HTMLElement).click());
	await expect(cards.first()).toBeInViewport();
	await expect(cards).toHaveCount(1);
});

test('a finger that starts on a closed bubble moves the canvas all the way', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'A mouse is not captured by what it presses');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.waitForTimeout(800);
	const at = (await page.locator('.b-open').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })).find((p) => p.x > 40 && p.x < 350 && p.y > 300 && p.y < 650)))!;
	expect(at).toBeTruthy();
	const top = () => page.locator('.world').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f);
	const was = await top();
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
	for (let i = 1; i <= 15; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y - i * 8 }] });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	expect(was - (await top())).toBeGreaterThan(100);
});

test('the example of Words for a meaning goes on the next visit too, and an example the person changed stays', async ({ page }) => {
	const circles = page.locator('.circle');
	await open(page, '/en/meaning/', 'Add meaning +');
	await page.locator('.start-tip a').click();
	await expect(circles).toHaveCount(1);
	await expect.poll(() => page.evaluate(() => localStorage.getItem('screen:meaning'))).toBeTruthy();
	await open(page, '/en/meaning/', 'Add meaning +');
	await page.waitForTimeout(500);
	await expect(circles).toHaveCount(0);
	// A circle of it moved.
	await open(page, '/en/', 'Add +');
	await page.locator('.start-tip a').click();
	await expect(page.locator('.bigword')).toHaveCount(2);
	await page.waitForTimeout(500);
	await page.getByRole('button', { name: 'Move eye', exact: true }).focus();
	await page.keyboard.press('Shift+ArrowLeft');
	await page.waitForTimeout(700);
	await open(page, '/en/', 'Add +');
	await expect(page.locator('.bigword')).toHaveCount(2);
	// Its language changed.
	await open(page, '/en/across/', 'Add +');
	await page.locator('.start-tip a').click();
	await expect(circles).toHaveCount(1);
	await page.locator('.plane select').first().selectOption({ label: 'Italian' });
	await expect(page).toHaveURL(/~it/);
	await open(page, '/en/across/', 'Add +');
	await expect(circles).toHaveCount(1);
	await expect(page).toHaveURL(/~it/);
});

test('the microphone stops when the meaning search closes', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('advanced-settings', JSON.stringify({ voiceInput: true, v: 2 }));
		const calls: string[] = ((window as unknown as { mic: string[] }).mic = []);
		class Heard {
			onstart?: () => void;
			onend?: () => void;
			start() {
				calls.push('start');
				setTimeout(() => this.onstart?.(), 10);
			}
			abort() {
				calls.push('abort');
				this.onend?.();
			}
		}
		Object.assign(window, { SpeechRecognition: Heard, webkitSpeechRecognition: Heard });
	});
	await open(page, '/en/meaning/', 'Add meaning +');
	const mic = page.locator('dialog[open] button.mic');
	const calls = () => page.evaluate(() => (window as unknown as { mic: string[] }).mic);
	for (const n of [1, 2]) {
		await page.locator('.controls').getByRole('button', { name: 'Add meaning +' }).click();
		await mic.click();
		await expect(mic).toHaveAttribute('aria-pressed', 'true');
		await page.keyboard.press('Escape');
		await expect(page.locator('dialog[open]')).toHaveCount(0);
		await expect.poll(async () => (await calls()).filter((c) => c === 'abort').length).toBe(n);
	}
});

test('a right click on selected text of a card leaves the browser its own menu; deleting says whose card went', async ({ page, isMobile }) => {
	test.skip(!!isMobile, 'There is no right click on a phone');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.locator('.bigword').first().focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('.hcard.world')).toHaveCount(1);
	await page.waitForTimeout(400);
	const at = await page.locator('.hcard.world .hc-body').evaluate((h) => {
		const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
		for (let n = w.nextNode(); n; n = w.nextNode())
			if (n.textContent!.trim().length > 20) {
				const r = document.createRange();
				r.selectNodeContents(n);
				const b = r.getClientRects()[0];
				return { x: b.x + 15, y: b.y + b.height / 2 };
			}
		return { x: 0, y: 0 };
	});
	const menu = page.getByRole('menu');
	await page.mouse.click(at.x, at.y, { button: 'right' });
	await expect(menu).toContainText('Remove eye (card)');
	await page.keyboard.press('Escape');
	await page.mouse.dblclick(at.x, at.y);
	expect(await page.evaluate(() => getSelection()!.toString().trim())).not.toBe('');
	await page.evaluate(() => addEventListener('contextmenu', (e) => (document.body.dataset.kept = String(!e.defaultPrevented))));
	await page.mouse.click(at.x, at.y, { button: 'right' });
	await expect(page.locator('body')).toHaveAttribute('data-kept', 'true');
	await expect(menu).toHaveCount(0);
	await page.getByRole('button', { name: /^Delete the card of/ }).focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('status').filter({ hasText: 'eye (card) removed' })).toBeAttached();
});

test('taking a quick setting off with Delete leaves the keyboard on the next one, then on the canvas', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('advanced-settings', JSON.stringify({ quick: ['ipaUnder', 'hideOld', 'showOriginal'], v: 2 })));
	await open(page, '/en/', 'Add +');
	const at = (o: string) => page.locator(`.q-item[data-opt="${o}"] .q-btn`);
	await at('ipaUnder').focus();
	await page.keyboard.press('Delete');
	await expect(at('ipaUnder')).toHaveCount(0);
	await expect(at('hideOld')).toBeFocused();
	await at('showOriginal').focus();
	await page.keyboard.press('Delete');
	await expect(at('showOriginal')).toHaveCount(0);
	await expect(at('hideOld')).toBeFocused();
	await page.keyboard.press('Delete');
	await expect(page.locator('.q-item')).toHaveCount(0);
	await expect(page.locator('.plane')).toBeFocused();
});

test('the highlighted word stays highlighted when the root of what was typed arrives later', async ({ browser, baseURL, isMobile }) => {
	// Without the offline copy, whose files a test can't hold back.
	const ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', locale: 'en-GB', ...(isMobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {}) });
	const page = await ctx.newPage();
	let free = () => {};
	const held = new Promise<void>((r) => (free = r));
	await page.route(/\/rk\//, async (route) => (await held, route.continue()));
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('ناطحة');
	const options = page.getByRole('option');
	await expect(options.first()).toBeVisible();
	const n = await options.count();
	await page.keyboard.press('ArrowDown');
	const on = page.locator('[role=option][aria-selected=true]');
	const word = await on.textContent();
	free();
	await expect.poll(() => options.count()).toBeGreaterThan(n);
	await expect(options.first()).not.toHaveText(word!);
	await expect(on).toHaveText(word!);
	await ctx.close();
});

test('a font deleted, or replaced by another choice, while it is being read is not put in use', async ({ page, isMobile }) => {
	const file = 'node_modules/@fontsource-variable/noto-naskh-arabic/files/noto-naskh-arabic-latin-wght-normal.woff2';
	// Reading one of the person's own fonts takes a moment, once asked to.
	await page.addInitScript(() => {
		const load = FontFace.prototype.load;
		FontFace.prototype.load = async function () {
			if (/Own Font/.test(this.family)) await new Promise((r) => setTimeout(r, Number(sessionStorage.getItem('slow') ?? 0)));
			return load.call(this);
		};
	});
	const drawn = () => page.evaluate(() => [...document.fonts].filter((f) => /Own Font/.test(f.family)).length);
	const settings = async () => {
		if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
		await page.getByRole('button', { name: 'Advanced settings' }).click();
		await page.locator('dialog[open]').getByRole('button', { name: 'Font', exact: true }).click();
	};
	await open(page, '/en/', 'Add +');
	await settings();
	const pick = page.locator('dialog[open] select').filter({ has: page.locator('option[value="add"]') });
	await page.locator('input[type=file]').first().setInputFiles(file);
	await expect.poll(drawn).toBe(1);
	const own = await pick.inputValue();
	// At the next opening it is still being read when a font of the app is chosen.
	await page.evaluate(() => sessionStorage.setItem('slow', '2500'));
	await open(page, '/en/', 'Add +');
	await settings();
	await pick.selectOption('standard');
	await page.waitForTimeout(3000);
	expect(await drawn()).toBe(0);
	// Chosen again, and deleted before it was read.
	await pick.selectOption(own);
	await page.locator('dialog[open]').getByRole('button', { name: 'Your fonts' }).click();
	await page.locator('dialog[open]').getByRole('button', { name: /noto-naskh|noto naskh/i }).first().click();
	await page.waitForTimeout(3000);
	expect(await drawn()).toBe(0);
	expect(await page.evaluate(() => localStorage.getItem('own-font'))).toBeNull();
});

test('a prebuilt page knows its own place: its other languages, the menu and what it is', async ({ page }) => {
	const html = await (await page.request.get('/en/help/')).text();
	for (const l of ['ar', 'it', 'fa']) expect(html).toContain(`hreflang="${l}" href="../../${l}/help/"`);
	expect(html).toMatch(/<a [^>]*href="\.\.\/\.\.\/en\/help\/"[^>]*aria-current="page"/);
	expect(html).toMatch(/<meta name="description" content="[^"]{20,}/);
});

test('on a phone the menu is closed before the app has loaded', async ({ browser, baseURL, isMobile }) => {
	test.skip(!isMobile, 'a wide screen shows the menu open');
	const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
	const page = await ctx.newPage();
	// The page as it is until the app's code arrives.
	await page.route('**/_app/immutable/**/*.js', (route) => route.abort());
	await page.goto('/en/');
	// It is off the screen, and only its button shows.
	await expect(page.locator('.sidebar')).toBeHidden();
	await expect(page.locator('.rail-btn.float')).toBeVisible();
	await ctx.close();
});

/** A study board kept from an earlier visit. */
const board = (page: Page, layout: object) => page.addInitScript((l) => localStorage.setItem('layout:canvas', JSON.stringify(l)), { circles: [], lastUid: null, extras: [], ...layout });
const word = (uid: string, id: string, x: number, more: object = {}) => ({ uid, kind: 'w', id, x, y: 0, s: 1, ...more });

test('a word with commas in it is one word, added from the list or opened from its address', async ({ page }) => {
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('Washington, D.C.');
	await expect(page.getByRole('option').first()).toContainText('Washington, D.C.');
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword')).toHaveText('Washington, D.C.');
	await open(page, '/en/?w=en%3AWashington%2C%20D.C.,en%3Aeye', 'Add +');
	await expect(page.locator('.bigword')).toHaveText(['Washington, D.C.', 'eye']);
	// It comes back when the screen is opened again.
	await open(page, '/en/', 'Add +');
	await expect(page.locator('.bigword')).toHaveText(['Washington, D.C.', 'eye']);
});

test('every kind of circle keeps to its smallest and largest size when it is dragged', async ({ page }) => {
	for (const [path, button] of [
		['/en/across/?x=en%3Ahouse~it', 'Add +'],
		['/en/meaning/?c=eye_organ', 'Add meaning +']
	]) {
		await open(page, path, button);
		const knob = page.getByRole('slider', { name: /^Size of the circle/ });
		await expect(knob).toHaveAttribute('aria-valuenow', '100');
		const min = await knob.getAttribute('aria-valuemin');
		const k = (await knob.boundingBox())!;
		const c = (await page.locator('.circle').boundingBox())!;
		await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
		await page.mouse.down();
		await page.mouse.move(c.x + c.width / 2 + 2, c.y + c.height / 2 + 2, { steps: 8 });
		await page.mouse.up();
		await expect(knob).toHaveAttribute('aria-valuenow', min!);
	}
});

test('a study board with only a note can be saved, and opens again', async ({ page }) => {
	await board(page, { extras: [{ uid: 'n1', kind: 'note', x: 0, y: 0, w: 240, h: 150, text: 'Only this' }] });
	await open(page, '/en/canvas/', 'Word +');
	await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('Only this');
	await page.locator('.controls').getByRole('button', { name: 'Save this study board' }).click();
	await expect(page.locator('.controls').getByRole('button', { name: 'Saved: no changes since' })).toBeVisible();
	await page.goto('/en/saved/');
	await page.getByRole('tab', { name: /^Study boards\s*1/ }).click();
	await page.getByRole('tabpanel').getByRole('link').first().click();
	await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('Only this');
});

test('adding while the list is open goes back to the canvas, where the click says where', async ({ page }) => {
	await board(page, { extras: [{ uid: 'n1', kind: 'note', x: 0, y: 0, w: 240, h: 150, text: 'A note' }] });
	await open(page, '/en/canvas/', 'Word +');
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	await expect(page.locator('.plane')).toHaveCount(0);
	await page.getByRole('button', { name: 'Choose what to add' }).click();
	await page.getByRole('group', { name: 'Add to the study board' }).getByRole('button', { name: 'Square' }).click();
	await expect(page.locator('.plane')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Move square', exact: true })).toBeVisible();
});

test('a linked group is saved with its meanings where they were moved to', async ({ page }) => {
	const moves = { 'eye_organ|c1': { dx: 0.2, dy: 0.3 }, 'head_body|c2': { dx: 0.1, dy: 0.1 } };
	await board(page, {
		circles: [word('c1', 'en:eye', 0, { g: 'g1' }), word('c2', 'en:head', 2000)],
		extras: [{ uid: 'n1', kind: 'note', x: 0, y: 700, w: 240, h: 150, text: 'With the eye', g: 'g1' }],
		moves
	});
	await open(page, '/en/canvas/?w=en%3Aeye,en%3Ahead', 'Word +');
	await page.getByRole('button', { name: 'Move Note', exact: true }).click({ button: 'right' });
	await page.getByRole('menuitem', { name: 'Save the linked group' }).click();
	const layout = await page.evaluate(() => JSON.parse(localStorage.getItem('saved-items')!)[0].layout);
	expect(layout.circles.map((c: { uid: string }) => c.uid)).toEqual(['c1']);
	// Its own circle's, and not the other one's.
	expect(layout.moves).toEqual({ 'eye_organ|c1': moves['eye_organ|c1'] });
});

test('two circles moved one right after the other are two steps to undo', async ({ page }) => {
	await board(page, { circles: [word('c1', 'en:eye', 0), word('c2', 'en:head', 1500)] });
	await open(page, '/en/canvas/?w=en%3Aeye,en%3Ahead', 'Word +');
	const places = () => page.locator('.circle').evaluateAll((els) => els.map((e) => (e as HTMLElement).style.transform));
	await expect(page.locator('.circle')).toHaveCount(2);
	const before = await places();
	await page.evaluate(() => {
		for (const name of ['Move eye', 'Move head']) {
			const grip = document.querySelector<HTMLElement>(`button[aria-label="${name}"]`)!;
			grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
		}
	});
	const left = async () => (await places()).filter((x, i) => x === before[i]).length;
	await expect.poll(left).toBe(0);
	const undo = page.getByRole('button', { name: 'Undo the last change' });
	// Both are put down by now.
	await page.waitForTimeout(500);
	await undo.click();
	await expect.poll(left).toBe(1);
	await undo.click();
	await expect.poll(left).toBe(2);
});

test('meanings found for one search are gone as soon as another is typed', async ({ page }) => {
	await open(page, '/en/meaning/', 'Add meaning +');
	await page.locator('.controls').getByRole('button', { name: 'Add meaning +' }).click();
	const dialog = page.getByRole('dialog', { name: 'Choose a meaning' });
	const search = dialog.getByRole('searchbox', { name: 'Search meanings' });
	await search.fill('lighthouse');
	await expect(dialog.locator('.hit').first()).toBeVisible();
	await expect(dialog.getByRole('status')).toHaveText(/\d/);
	const left = await search.evaluate(async (input: HTMLInputElement) => {
		input.value = 'zzzz';
		input.dispatchEvent(new Event('input', { bubbles: true }));
		await new Promise((r) => setTimeout(r, 30));
		return input.closest('dialog')!.querySelectorAll('.hit').length;
	});
	expect(left).toBe(0);
	await expect(dialog.getByText('No meaning matches that.')).toBeVisible();
});

test('a shape stops growing when the circle linked with it is at its largest, and they shrink together', async ({ page }) => {
	await board(page, {
		circles: [word('c1', 'en:eye', 0, { s: 3, g: 'g1' })],
		extras: [{ uid: 'a', kind: 'square', x: 1800, y: 0, w: 200, h: 200, g: 'g1' }]
	});
	await open(page, '/en/canvas/?w=en%3Aeye', 'Word +');
	const width = () => page.locator('.extras .box').evaluate((e) => (e as HTMLElement).style.width);
	const circle = page.getByRole('slider', { name: 'Size of the circle for eye' });
	await expect(circle).toHaveAttribute('aria-valuenow', '300');
	await page.getByRole('button', { name: 'Size of square' }).focus();
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(100);
	expect(await width()).toBe('200px');
	await page.keyboard.press('ArrowLeft');
	await expect.poll(width).toBe('180px');
	await expect(circle).toHaveAttribute('aria-valuenow', '270');
});

test('a saved word that is slow to open does not take over from what is typed meanwhile', async ({ page }) => {
	let hold = false;
	let go = () => {};
	const held = new Promise<void>((r) => (go = r));
	await page.context().route(/\/data\/en\/[^/]+\/eb\//, async (r) => {
		if (hold) await held;
		await r.continue();
	});
	await page.addInitScript(() =>
		localStorage.setItem('saved-items', JSON.stringify([{ id: 's1', type: 'element', kind: 'word', screen: 'compare', title: 'lighthouse', lang: 'en', query: '?w=en%3Alighthouse', at: '2026-12-24T00:00:00Z' }]))
	);
	await open(page, '/en/across/', 'Add +');
	hold = true;
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const pop = page.getByRole('dialog');
	const saved = page.getByRole('button', { name: 'lighthouse' });
	if (!(await saved.isVisible())) await page.locator('#add-pop-saved').click();
	await saved.click();
	const search = pop.getByRole('combobox', { name: 'Add a word' });
	await search.fill('عين');
	await expect(search).toBeVisible();
	go();
	await page.waitForTimeout(800);
	await expect(search).toBeVisible();
	await expect(page.getByRole('dialog', { name: /^Translate .* into:/ })).toHaveCount(0);
});

/** A right click in the middle of something, whatever text a small screen draws over it. */
const rightClick = (at: Locator) =>
	at.evaluate((el) => {
		const b = el.getBoundingClientRect();
		el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }));
	});

test('the card of a word being translated opens on a study board that has word circles too', async ({ page }) => {
	await board(page, { circles: [{ uid: 'a1', kind: 'a', id: 'en:house', l: 'it', x: 0, y: 0, s: 1 }, word('c1', 'en:eye', 2200)] });
	await open(page, '/en/canvas/?w=en%3Aeye&x=en%3Ahouse~it', 'Word +');
	await page.locator('.bigword', { hasText: 'house' }).focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard', { hasText: 'house' });
	await expect(card).toHaveCount(1);
	await expect(card).toBeInViewport();
});

test('the options of a right click fit a low screen: they scroll', async ({ page }) => {
	await page.setViewportSize({ width: 900, height: 300 });
	await open(page, '/en/canvas/?w=en%3Aeye', 'Word +');
	await page.waitForTimeout(400);
	// On the empty canvas: everything that can be added there.
	await rightClick(page.locator('.plane'));
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	await page.waitForTimeout(400);
	const stage = (await page.locator('.stage').boundingBox())!;
	const box = (await menu.boundingBox())!;
	expect(box.y).toBeGreaterThanOrEqual(stage.y);
	expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height);
	expect(await menu.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
	// The last one is reached with the wheel, and the canvas stays where it was.
	const world = await page.locator('.world').getAttribute('style');
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.wheel(0, 2000);
	await expect(menu.getByRole('menuitem').last()).toBeInViewport({ ratio: 0.9 });
	expect(await page.locator('.world').getAttribute('style')).toBe(world);
});

test('the list says which language each word is in', async ({ page }) => {
	await open(page, '/en/?w=en%3Aeye,it%3Aocchio,ar%3A%D8%B9%D9%8A%D9%86', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'List', exact: true }).click();
	const head = page.locator('.list-head').first();
	await expect(head).toHaveText(/^eye · occhio · \S+$/);
	expect(await head.locator('bdi').evaluateAll((els) => els.map((e) => e.getAttribute('lang')))).toEqual(['en', 'it', 'ar']);
	const only = page.getByRole('heading', { name: /^Only in occhio/ });
	await expect(only.locator('bdi')).toHaveAttribute('lang', 'it');
});

test('a linked group is saved with the sizes its circles had', async ({ page }) => {
	await board(page, {
		circles: [word('c1', 'en:eye', 0, { g: 'g1' }), word('c2', 'en:head', 2000, { g: 'g1' }), word('c3', 'en:house', 4000)]
	});
	await open(page, '/en/canvas/?w=en%3Aeye,en%3Ahead,en%3Ahouse', 'Word +');
	await expect(page.locator('.circle')).toHaveCount(3);
	await rightClick(page.locator('.bigword', { hasText: 'eye' }));
	await page.getByRole('menuitem', { name: 'Save the linked group' }).click();
	const [saved, kept] = await page.evaluate(() => {
		const tab = sessionStorage.getItem('tab');
		return [JSON.parse(localStorage.getItem('saved-items')!)[0].layout, JSON.parse(localStorage.getItem(`tab:${tab}:layout:canvas`)!)];
	});
	expect(Object.keys(saved.r0).sort()).toEqual(['c1', 'c2']);
	expect(saved.r0.c1).toBeGreaterThan(100);
	expect(saved.r0.c1).toBe(kept.r0.c1);
});

test('an arrow pulled far off its word is still in view when the whole canvas is shown', async ({ page }) => {
	await page.goto('/en/canvas/?ety=en%3Asugar');
	const tree = page.locator('.ety');
	await expect(tree.locator('.circ').first()).toBeVisible();
	const arrow = tree.getByRole('button', { name: /^Arrow from / }).first();
	await arrow.focus();
	for (let i = 0; i < 30; i++) await page.keyboard.press('Shift+ArrowUp');
	await page.getByRole('button', { name: 'Recenter' }).click();
	const plane = (await page.locator('.plane').boundingBox())!;
	const above = async () => {
		const [a, t] = [(await arrow.boundingBox())!, (await tree.locator('.inner').boundingBox())!];
		return a.y >= plane.y && a.y < t.y && t.y + t.height <= plane.y + plane.height + 1;
	};
	await expect.poll(above).toBe(true);
});

test('while things are being linked, a card is resized by neither the mouse nor the keyboard', async ({ page }) => {
	await board(page, { circles: [word('c1', 'en:eye', 0), word('c2', 'en:head', 2000)] });
	await open(page, '/en/canvas/?w=en%3Aeye,en%3Ahead', 'Word +');
	await page.locator('.bigword', { hasText: 'eye' }).focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.world');
	await expect(card).toHaveCount(1);
	await page.waitForTimeout(400);
	const width = async () => Math.round((await card.boundingBox())!.width);
	const size = card.getByRole('button', { name: 'Resize the card' });
	const was = await width();
	await page.getByRole('button', { name: 'Link things' }).click();
	await size.focus();
	await page.keyboard.press('ArrowRight');
	await page.waitForTimeout(200);
	expect(await width()).toBe(was);
	await page.getByRole('button', { name: 'Link things' }).click();
	await size.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(width).not.toBe(was);
});

test('circles dragged with a shape land apart even when a tree is still loading', async ({ page }) => {
	await page.goto('/en/canvas/?ety=en%3Asugar');
	await expect(page.locator('.ety .circ').first()).toBeVisible();
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('layout:canvas') ?? '{}').extras?.[0]?.w ?? 0)).toBeGreaterThan(400);
	const lay = await page.evaluate(() => JSON.parse(localStorage.getItem('layout:canvas')!));
	const { view: _, ...rest } = lay;
	const kept = {
		...rest,
		circles: [word('c1', 'en:eye', 0, { g: 'g1' }), word('c2', 'en:head', 3000)],
		extras: [{ ...lay.extras[0], x: 0, y: 3000, w: 700 }, { uid: 'a', kind: 'square', x: 0, y: 1200, w: 300, h: 300, g: 'g1' }],
		r0: {}
	};
	await page.addInitScript((v) => localStorage.setItem(`tab:${sessionStorage.getItem('tab')}:layout:canvas`, v), JSON.stringify(kept));
	// The words of the tree's branches wait until the shape is being dragged.
	let go = () => {};
	const held = new Promise<void>((r) => (go = r));
	await page.context().route(/\/data\/ety\//, async (r) => {
		await held;
		await r.continue();
	});
	await page.goto('/en/canvas/?w=en%3Aeye,en%3Ahead');
	await expect(page.locator('.circle')).toHaveCount(2);
	// The tree waits, with its word alone, until all of it can be drawn.
	const frame = page.locator('.ety .frame');
	await expect(page.locator('.ety')).toHaveCount(1);
	await page.waitForTimeout(500);
	await expect(frame).toHaveCount(0);
	const circles = () => page.locator('.circle').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 })));
	const [a, b] = await circles();
	const s = (await page.locator('.extras .box').boundingBox())!;
	const grip = (await page.getByRole('button', { name: 'Move square', exact: true }).boundingBox())!;
	expect(s.width).toBeGreaterThan(0);
	const from = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(from.x + (b.x - a.x), from.y + (b.y - a.y), { steps: 8 });
	go();
	await expect(frame).toHaveCount(1);
	await page.mouse.up();
	// Not one on top of the other.
	await expect
		.poll(async () => {
			const [p, q] = await circles();
			return Math.hypot(p.x - q.x, p.y - q.y) / Math.max(p.r, q.r);
		})
		.toBeGreaterThan(0.2);
});

test('the microphone stops when it is turned off in another tab', async ({ page, context }) => {
	await page.addInitScript(() => {
		const calls: string[] = ((window as unknown as { mic: string[] }).mic = []);
		class Heard {
			onstart?: () => void;
			onend?: () => void;
			start() {
				calls.push('start');
				setTimeout(() => this.onstart?.(), 10);
			}
			abort() {
				calls.push('abort');
				this.onend?.();
			}
		}
		Object.assign(window, { SpeechRecognition: Heard, webkitSpeechRecognition: Heard });
		if (!localStorage.getItem('advanced-settings')) localStorage.setItem('advanced-settings', JSON.stringify({ voiceInput: true, v: 2 }));
	});
	await open(page, '/en/meaning/', 'Add meaning +');
	await page.locator('.controls').getByRole('button', { name: 'Add meaning +' }).click();
	const mic = page.locator('dialog[open] button.mic');
	await mic.click();
	await expect(mic).toHaveAttribute('aria-pressed', 'true');
	const other = await context.newPage();
	await other.goto('/en/about/');
	await other.evaluate(() => localStorage.setItem('advanced-settings', JSON.stringify({ voiceInput: false, v: 2 })));
	await expect(mic).toHaveCount(0);
	await expect.poll(() => page.evaluate(() => (window as unknown as { mic: string[] }).mic)).toEqual(['start', 'abort']);
});

/** Places on the canvas with nothing to press there: a finger that starts on one is the canvas's. */
const freeSpots = (page: Page) =>
	page.evaluate(() => {
		const p = document.querySelector('.plane')!.getBoundingClientRect();
		const out: { x: number; y: number; inside: boolean; room: number }[] = [];
		const things = [...document.querySelectorAll('.plane button, .plane a, .plane .hcard')].map((e) => e.getBoundingClientRect());
		for (let y = p.top + 90; y < p.bottom - 160; y += 12)
			for (let x = p.left + 24; x < p.right - 24; x += 12) {
				const el = document.elementFromPoint(x, y);
				if (!el?.closest('.plane') || el.closest('button, a, input, select, textarea, label, [data-no-pan], .region, .hcard')) continue;
				const inside = [...document.querySelectorAll('.circle')].some((c) => {
					const r = c.getBoundingClientRect();
					return Math.hypot(x - r.x - r.width / 2, y - r.y - r.height / 2) < r.width / 2 - 14;
				});
				// How far the nearest thing to press is: a tap goes to one close by.
				const room = Math.min(...things.map((r) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))));
				out.push({ x, y, inside, room });
			}
		return out;
	});

test('the first tap after a finger moved the canvas is taken', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'A mouse’s drag ends with a click');
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.waitForTimeout(600);
	const at = (await freeSpots(page))[0];
	expect(at).toBeTruthy();
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
	for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + i * 5 }] });
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await page.waitForTimeout(300);
	const word = (await page.locator('.bigword').boundingBox())!;
	await page.touchscreen.tap(word.x + word.width / 2, word.y + word.height / 2);
	await expect(page.locator('.hcard.world')).toHaveCount(1);
});

test('two fingers zoom also when the first one is on a circle that was picked, and the circle stays', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Two fingers');
	await open(page, '/en/canvas/?w=en%3Aeye', 'Word +');
	await page.waitForTimeout(600);
	const spots = await freeSpots(page);
	const a = spots.filter((s) => s.inside).sort((p, q) => q.room - p.room)[0];
	const far = (s: { x: number; y: number }) => Math.hypot(s.x - a.x, s.y - a.y);
	const b = spots.filter((s) => far(s) > 90 && s.y > a.y + 60).sort((p, q) => far(p) - far(q))[0];
	expect(a && b).toBeTruthy();
	await page.touchscreen.tap(a.x, a.y);
	await expect(page.locator('.circle.selected')).toHaveCount(1);
	await page.waitForTimeout(400);
	const circle = () => page.locator('.circle').evaluate((e) => (e as HTMLElement).style.transform);
	const zoom = () => page.locator('.world:not(.hcard)').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
	const [was, k] = [await circle(), await zoom()];
	const cdp = await page.context().newCDPSession(page);
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id })) });
	await touch('touchStart', a);
	for (let i = 1; i <= 4; i++) await touch('touchMove', { x: a.x - i * 4, y: a.y });
	// One finger moves the picked circle.
	await expect.poll(circle).not.toBe(was);
	const held = { x: a.x - 16, y: a.y };
	await touch('touchStart', held, b);
	await expect.poll(circle).toBe(was);
	// The second finger goes straight away from the first.
	const apart = Math.hypot(b.x - held.x, b.y - held.y);
	for (let i = 1; i <= 8; i++) await touch('touchMove', held, { x: b.x + ((b.x - held.x) / apart) * i * 8, y: b.y + ((b.y - held.y) / apart) * i * 8 });
	await expect.poll(zoom).toBeGreaterThan(k * 1.2);
	await touch('touchEnd');
	expect(await circle()).toBe(was);
});

test('Enter opens the root of an Arabic word the app doesn’t have, before the root shows', async ({ page }) => {
	await page.context().route(/\.bin$/, (r) => r.abort());
	await page.context().route(/\/data\/ar\/[^/]+\/rk\//, async (r) => {
		await new Promise((done) => setTimeout(done, 900));
		await r.continue();
	});
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('استكتابي');
	await page.keyboard.press('Enter');
	await expect(page.locator('#root-title')).toContainText('ك ت ب');
});

test('example sentences that don’t load say so, and can be asked for again', async ({ page }) => {
	let down = true;
	await page.context().route(/\/data\/en\/[^/]+\/xb\//, (r) => (down ? r.fulfill({ status: 500, body: 'no' }) : r.continue()));
	await open(page, '/en/?w=en%3Aeye', 'Add +');
	await page.locator('.bigword').focus();
	await page.keyboard.press('Enter');
	const card = page.locator('.hcard.world');
	const press = (name: string) => card.getByRole('button', { name }).evaluate((e) => (e as HTMLElement).click());
	await press('Show example sentences');
	await expect(card.getByText('The example sentences didn’t load.', { exact: false })).toBeAttached();
	await expect(card.getByText('No example sentences', { exact: false })).toHaveCount(0);
	down = false;
	await press('Try again');
	await expect(card.locator('.ex li').first()).toBeAttached();
	await expect(card.getByText('The example sentences didn’t load.', { exact: false })).toHaveCount(0);
});

test('a quick setting is dropped where it is let go while the hint about a new one shows', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 800 });
	const quick = ['hideOld', 'compactEty', 'showOriginal', 'fullTrees', 'bubbles', 'hideOffensive', 'allStepMeanings', 'ownPathOnly', 'edgePointers', 'allOrders'];
	await page.addInitScript((q) => !localStorage.getItem('advanced-settings') && localStorage.setItem('advanced-settings', JSON.stringify({ quick: q, v: 2 })), quick);
	await open(page, '/en/', 'Add +');
	const menu = page.getByRole('button', { name: 'Expand menu' });
	const small = await menu.isVisible();
	if (small) await menu.click();
	await page.getByRole('button', { name: 'Advanced settings' }).click();
	const dialog = page.getByRole('dialog', { name: 'Advanced settings' });
	await openSetting(dialog, 'ipaUnder');
	await dialog.getByRole('checkbox', { name: 'Add to the screen: IPA under each word' }).check();
	// The first Escape closes the circle, the next the settings.
	await page.keyboard.press('Escape');
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	if (small) await page.keyboard.press('Escape');
	await expect(page.locator('.quick-hint')).toBeVisible();
	await page.waitForTimeout(400);
	const items = page.locator('.quick [data-opt]');
	await expect(items).toHaveCount(11);
	const at = await items.evaluateAll((els) => els.map((e) => ({ o: (e as HTMLElement).dataset.opt!, top: (e as HTMLElement).offsetTop, r: e.getBoundingClientRect().toJSON() })));
	expect(at[10].top).toBeGreaterThan(at[0].top);
	// The first one, to the end of the last line.
	await page.mouse.move(at[0].r.x + at[0].r.width / 2, at[0].r.y + at[0].r.height / 2);
	await page.mouse.down();
	await page.waitForTimeout(450);
	await page.mouse.move(at[10].r.x + at[10].r.width - 4, at[10].r.y + at[10].r.height / 2, { steps: 5 });
	await page.mouse.up();
	expect(await items.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.opt))).toEqual([...at.slice(1).map((x) => x.o), at[0].o]);
});

test('Enter pressed before the list has caught up takes the first word for what is typed now', async ({ page }) => {
	let slow = false;
	await page.context().route(/\.bin$/, (r) => r.abort());
	await page.context().route(/\/data\/en\/[^/]+\/(kb|eb)\//, async (r) => {
		if (slow) await new Promise((done) => setTimeout(done, 700));
		await r.continue();
	});
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const box = page.getByRole('combobox', { name: 'Add a word' });
	await box.fill('house');
	await expect(page.getByRole('option').first()).toContainText('house');
	slow = true;
	await box.fill('river');
	await page.waitForTimeout(150);
	// The list still shows the word before.
	await expect(page.getByRole('option').first()).toContainText('house');
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword').filter({ hasText: 'river' })).toHaveCount(1);
	await expect(page.locator('.bigword').filter({ hasText: 'house' })).toHaveCount(0);
});

test('two typing mistakes in a long word still find it, and the etymologies of the words listed are read early', async ({ page }) => {
	const trees: string[] = [];
	page.on('request', (r) => r.url().includes('/tb/') && trees.push(r.url()));
	await open(page, '/en/', 'Add +');
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill('tommorow');
	const first = page.getByRole('option').first();
	await expect(first).toContainText('tomorrow', { timeout: 20_000 });
	await expect(first).toContainText('Did you mean');
	await expect.poll(() => trees.length).toBeGreaterThan(0);
});

test('an etymology that doesn’t load says so, and pressing again brings it', async ({ page }) => {
	let down = true;
	await page.context().route(/\/data\/ety\/[^/]+\/tb\//, (r) => (down ? r.fulfill({ status: 500, body: 'no' }) : r.continue()));
	await open(page, '/en/canvas/?w=en%3Aeye', 'Word +');
	const ask = async () => {
		await page.locator('.bigword').focus();
		await page.keyboard.press('Enter');
		await page.locator('.hcard.world').getByRole('button', { name: 'Etymology' }).evaluate((e) => (e as HTMLElement).click());
	};
	await ask();
	await expect(page.getByText('The etymology didn’t load. Press again to retry.').first()).toBeAttached();
	await expect(page.getByText('records no earlier forms', { exact: false })).toHaveCount(0);
	down = false;
	await ask();
	await expect(page.getByRole('region', { name: 'Etymology of eye' })).toBeVisible();
});
