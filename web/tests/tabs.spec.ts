import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { LOCK } from '../src/lib/db/protocol';
import { STORED_NAME } from '../src/lib/name';

/** Several tabs of the app: one pool of saved items, and one open dictionary that all of them read. */

// Whole dictionaries download by themselves here, as for a person.
test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ timeout: 60_000 });

const persian = (page: Page) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Persian' }) });
const whole = /All .* words on this device\./;

/** Saves Persian in a first tab, which downloads all of it (the smallest language). */
async function withPersian(context: BrowserContext): Promise<Page> {
	const page = await context.newPage();
	await page.goto('/en/languages/');
	await page.getByRole('checkbox', { name: /Persian/ }).check();
	await expect(persian(page).getByText(whole)).toBeVisible({ timeout: 60_000 });
	await page.evaluate(() => navigator.serviceWorker?.ready);
	return page;
}

/** Looks up a Persian word that only the whole dictionary has. */
async function findRare(page: Page, word = 'آبخیزداری') {
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill(word);
	await expect(page.getByRole('option', { name: new RegExp(word) }).first()).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword').last()).toHaveText(word);
}
async function openCompare(page: Page) {
	await page.goto('/en/');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
}
/** The times a tab reads SQLite's code. */
function sqliteLoads(page: Page): string[] {
	const got: string[] = [];
	page.on('request', (r) => r.url().endsWith('.wasm') && got.push(r.url()));
	return got;
}

test.describe('one dictionary', () => {
	test('a second tab has all of it at once, without opening it again', async ({ context }) => {
		await withPersian(context);
		const b = await context.newPage();
		const words: string[] = [];
		b.on('request', (r) => r.url().endsWith('.bin') && words.push(r.url()));
		const t = Date.now();
		await b.goto('/en/languages/');
		await expect(persian(b).getByText(whole)).toBeVisible();
		expect(Date.now() - t).toBeLessThan(3000);
		await openCompare(b);
		// Without a connection, so the word can only come from the first tab's dictionary.
		await context.setOffline(true);
		await findRare(b);
		expect(words).toEqual([]);
		const locks = await b.evaluate(async (lock) => (await navigator.locks.query()).held!.filter((l) => l.name === lock).length, LOCK);
		expect(locks).toBe(1);
	});

	test('a download and a removal in one tab show in the other', async ({ context }) => {
		const a = await context.newPage();
		await a.goto('/en/languages/');
		await expect(persian(a).getByText('Not downloaded yet.')).toBeVisible();
		const b = await context.newPage();
		await b.goto('/en/languages/');
		await expect(persian(b).getByText('Not downloaded yet.')).toBeVisible();
		await persian(b).getByRole('button', { name: /Download all words/ }).click();
		await expect(persian(a).getByText(whole)).toBeVisible({ timeout: 60_000 });
		await expect(persian(b).getByText(whole)).toBeVisible();
		await expect(persian(a).getByRole('progressbar')).toHaveCount(0);
		await persian(a).getByRole('button', { name: 'Remove from this device' }).click();
		await expect(persian(b).getByText('Not downloaded yet.')).toBeVisible();
		await expect(persian(a).getByText('Not downloaded yet.')).toBeVisible();
	});

	test('closing the tab that has it open hands it over, offline too', async ({ context }) => {
		const a = await withPersian(context);
		const b = await context.newPage();
		await openCompare(b);
		const c = await context.newPage();
		await openCompare(c);
		await context.setOffline(true);
		await a.close();
		await Promise.all([findRare(b), findRare(c)]);
		await b.close();
		await findRare(c, 'آبدارخانه');
	});

	test('a crash of the tab that has it open loses no search in another', async ({ context }) => {
		const a = await withPersian(context);
		const b = await context.newPage();
		await openCompare(b);
		await b.locator('.controls').getByRole('button', { name: 'Add +' }).click();
		await context.setOffline(true);
		const gone = a.waitForEvent('crash');
		const cdp = await context.newCDPSession(a);
		void cdp.send('Page.crash').catch(() => {});
		await b.getByRole('combobox', { name: 'Add a word' }).fill('آبخیزداری');
		await gone;
		await expect(b.getByRole('option', { name: /آبخیزداری/ }).first()).toBeVisible();
	});

	test('a search asked while no tab has it open is answered by the next to open it', async ({ context }) => {
		const a = await withPersian(context);
		// Another page is next in line, so the dictionary goes to nobody for as long as this one likes.
		await context.route('**/between.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>between</title>' }));
		const between = await context.newPage();
		await between.goto('/between.html');
		await between.evaluate((lock) => {
			const w = window as unknown as { has: boolean; letGo: () => void };
			void navigator.locks.request(lock, () => ((w.has = true), new Promise<void>((r) => (w.letGo = r))));
		}, LOCK);
		const b = await context.newPage();
		await openCompare(b);
		await b.locator('.controls').getByRole('button', { name: 'Add +' }).click();
		await a.close();
		await between.waitForFunction(() => (window as unknown as { has?: boolean }).has);
		await context.setOffline(true);
		await b.getByRole('combobox', { name: 'Add a word' }).fill('آبخیزداری');
		await b.waitForTimeout(1000);
		await expect(b.getByRole('option')).toHaveCount(0);
		await between.evaluate(() => (window as unknown as { letGo: () => void }).letGo());
		await expect(b.getByRole('option', { name: /آبخیزداری/ }).first()).toBeVisible();
	});

	test('a tab opened during a download shares it, and finishes it if the first tab closes', async ({ context }) => {
		let let_go = () => {};
		const held = new Promise<void>((r) => (let_go = r));
		let asked = 0;
		await context.route('**/data/fa/*/full*.bin', async (route) => {
			asked++;
			if (asked === 1) await held;
			await route.continue().catch(() => {});
		});
		const a = await context.newPage();
		await a.goto('/en/languages/');
		await a.getByRole('checkbox', { name: /Persian/ }).check();
		await expect(persian(a).getByText(/Most common words/)).toBeVisible({ timeout: 30_000 });
		await expect.poll(() => asked).toBe(1);
		const b = await context.newPage();
		await b.goto('/en/languages/');
		// Persian is saved, so this tab wants the whole dictionary too: it waits for the same download.
		await expect(persian(b).getByRole('progressbar')).toBeVisible();
		await b.waitForTimeout(500);
		expect(asked).toBe(1);
		await a.close();
		await expect(persian(b).getByText(whole)).toBeVisible({ timeout: 60_000 });
		expect(asked).toBe(2);
		let_go();
	});

	test('a tab with an older version of the app in the way: words still come, and the files once it closes', async ({ context }) => {
		await (await withPersian(context)).close();
		// Older versions took the files without a lock, for as long as they were open.
		await context.route('**/old-version.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>old</title>' }));
		await context.route('**/old-version.js', (r) =>
			r.fulfill({
				contentType: 'text/javascript',
				body: `(async () => {
					let d = await navigator.storage.getDirectory();
					for (const n of ['.${STORED_NAME}', '.opaque']) d = await d.getDirectoryHandle(n);
					self.held = [];
					for await (const h of d.values()) self.held.push(await h.createSyncAccessHandle());
					postMessage(self.held.length);
				})()`
			})
		);
		const old = await context.newPage();
		await old.goto('/old-version.html');
		expect(await old.evaluate(() => new Promise((r) => ((window as unknown as { w: Worker }).w = new Worker('/old-version.js')).addEventListener('message', (e) => r(e.data))))).toBeGreaterThan(0);
		const b = await context.newPage();
		await b.goto('/en/languages/');
		await expect(persian(b).getByText(/Most common words/)).toBeVisible({ timeout: 15_000 });
		await old.close();
		await expect(persian(b).getByText(whole)).toBeVisible({ timeout: 15_000 });
	});

	test('a dictionary cut short by a crash is not taken for a whole one', async ({ context }) => {
		await (await withPersian(context)).close();
		await context.route('**/cut.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>cut</title>' }));
		await context.route('**/cut.js', (r) =>
			r.fulfill({
				contentType: 'text/javascript',
				body: `(async () => {
					let d = await navigator.storage.getDirectory();
					for (const n of ['.${STORED_NAME}', '.opaque']) d = await d.getDirectoryHandle(n);
					let cut = 0;
					for await (const f of d.values()) {
						const h = await f.createSyncAccessHandle();
						if (h.getSize() > 1e6) h.truncate(4096 + 512 * Math.floor(h.getSize() / 1024)), cut++;
						h.close();
					}
					postMessage(cut);
				})()`
			})
		);
		const page = await context.newPage();
		await page.goto('/cut.html');
		expect(await page.evaluate(() => new Promise((r) => new Worker('/cut.js').addEventListener('message', (e) => r(e.data))))).toBeGreaterThan(0);
		let again = 0;
		await context.route('**/data/fa/*/full*.bin', (r) => (again++, r.continue()));
		await page.goto('/en/languages/');
		await expect(persian(page).getByText(whole)).toBeVisible({ timeout: 60_000 });
		expect(again).toBe(1);
		await openCompare(page);
		await context.setOffline(true);
		await findRare(page);
	});

	test('a tab whose dictionary has gone silent is left out until it answers again', async ({ context }) => {
		const a = await withPersian(context);
		// The first tab's worker is stopped in its tracks, as a phone does to a tab it puts to sleep.
		const worker = a.workers().find((w) => w.url().includes('worker'))!;
		const b = await context.newPage();
		await openCompare(b);
		const busy = worker.evaluate(() => {
			const until = Date.now() + 9000;
			while (Date.now() < until);
		});
		await b.locator('.controls').getByRole('button', { name: 'Add +' }).click();
		await b.getByRole('combobox', { name: 'Add a word' }).fill('آبخیزداری');
		await expect(b.getByRole('option', { name: /آبخیزداری/ }).first()).toBeVisible({ timeout: 8500 });
		await busy;
		await b.keyboard.press('Escape');
		const c = await context.newPage();
		await c.goto('/en/languages/');
		await expect(persian(c).getByText(whole)).toBeVisible();
	});

	test('on a phone, a hidden tab lets the one in use have it', async ({ context, isMobile }) => {
		test.skip(!isMobile, 'Only phones put hidden tabs to sleep');
		const a = await withPersian(context);
		const show = (page: Page, state: string) =>
			page.evaluate((s) => {
				Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
				document.dispatchEvent(new Event('visibilitychange'));
			}, state);
		await show(a, 'hidden');
		await expect.poll(() => a.workers().filter((w) => w.url().includes('worker-')).length).toBe(0);
		const b = await context.newPage();
		const loads = sqliteLoads(b);
		await openCompare(b);
		await findRare(b);
		expect(loads.length).toBe(1);
		// Back in the first tab, it works on, whoever has the dictionary.
		await show(b, 'hidden');
		await show(a, 'visible');
		await a.getByRole('button', { name: 'Expand menu' }).click();
		await a.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Compare words' }).click();
		await findRare(a);
	});
});

test.describe('one pool of saved items', () => {
	test.use({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'dl-auto', value: '0' }] }] } });
	const item = (id: string, title: string, more = {}) => ({ id, type: 'element', kind: 'note', title, screen: 'canvas', query: '', text: title, at: '2026-12-20T10:00:00.000Z', ...more });
	const inStore = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('saved-items') ?? '[]') as { title: string }[]).map((x) => x.title));
	async function seed(context: BrowserContext, items: object[]) {
		const page = await context.newPage();
		await page.goto('/en/about/');
		await page.evaluate((x) => localStorage.setItem('saved-items', JSON.stringify(x)), items);
		await page.close();
	}
	async function openSaved(context: BrowserContext, path = '/en/saved/') {
		const page = await context.newPage();
		await page.goto(path);
		await expect(page.getByRole('heading', { name: 'Saved', level: 1 })).toBeVisible();
		return page;
	}
	const tile = (page: Page, title: string) => page.locator('#saved-panel .tile', { hasText: title });
	/** The saved item is on its screen, and the app knows it as it was: from now on changes count. */
	const opened = (page: Page) => expect(page.locator('.controls').getByRole('button', { name: 'Saved: no changes since' })).toBeVisible();
	const saveWord = async (page: Page, word: string) => {
		await page.goto(`/en/?w=en%3A${word}`);
		await expect(page.locator('.bigword')).toHaveText(word);
		await page.locator('.controls').getByRole('button', { name: /^Save/ }).first().click();
	};

	test('saving and deleting in two tabs keeps every change, and both show them', async ({ context }) => {
		await seed(context, [item('s1', 'First note'), item('s2', 'Second note')]);
		const [a, b] = [await openSaved(context), await openSaved(context)];
		await expect(tile(a, 'First note')).toBeVisible();
		const c = await context.newPage();
		await saveWord(c, 'eye');
		const d = await context.newPage();
		await saveWord(d, 'head');
		await tile(a, 'First note').getByRole('button', { name: /^Remove/ }).click();
		await expect(tile(b, 'First note')).toHaveCount(0);
		await tile(b, 'Second note').getByRole('button', { name: /^Remove/ }).click();
		await expect(tile(a, 'Second note')).toHaveCount(0);
		await expect.poll(async () => (await inStore(a)).sort()).toEqual(['eye', 'head']);
		// The screens that were open all along save on, and lose nothing either.
		await expect(a.getByRole('tab', { name: 'Diagrams 2' })).toBeVisible();
		await expect(b.getByRole('tab', { name: 'Diagrams 2' })).toBeVisible();
	});

	test('two tabs saving at the same moment lose nothing', async ({ context }) => {
		await seed(context, Array.from({ length: 24 }, (_, i) => item(`s${i}`, `Note ${i}.`)));
		const tabs = [await openSaved(context), await openSaved(context)];
		// Each deletes twelve of its own as fast as it can, at the same time as the other.
		await Promise.all(
			tabs.map((page, t) =>
				page.evaluate(async (t) => {
					for (let i = t; i < 24; i += 2) {
						const li = [...document.querySelectorAll('#saved-panel .tile')].find((x) => x.querySelector('.title')?.textContent?.trim() === `Note ${i}.`);
						(li?.querySelector('.act:last-child') as HTMLButtonElement).click();
						await new Promise((r) => setTimeout(r));
					}
				}, t)
			)
		);
		await expect.poll(() => inStore(tabs[0])).toEqual([]);
		for (const page of tabs) await expect(page.locator('#saved-panel .tile')).toHaveCount(0);
	});

	test('an item deleted in another tab stays open, and saving puts it back', async ({ context }) => {
		await seed(context, [item('s1', 'First note')]);
		const [a, b] = [await openSaved(context), await openSaved(context)];
		await tile(a, 'First note').getByRole('link').click();
		const note = a.getByRole('textbox', { name: 'Note' });
		await opened(a);
		await note.fill('First note, longer');
		await note.blur();
		await tile(b, 'First note').getByRole('button', { name: /^Remove/ }).click();
		await expect(a.getByRole('status').filter({ hasText: 'was deleted in another tab' })).toBeVisible();
		await expect(note).toHaveValue('First note, longer');
		await expect(a.locator('.controls').getByRole('button', { name: 'Saved: no changes since' })).toHaveCount(0);
		await a.getByRole('button', { name: 'Back to Saved' }).click();
		await a.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
		await expect(tile(a, 'First note, longer')).toBeVisible();
		await expect(tile(b, 'First note, longer')).toBeVisible();
	});

	test('an item changed in another tab shows the change, or is kept twice when both changed it', async ({ context }) => {
		await seed(context, [item('s1', 'First note')]);
		const [a, b] = [await openSaved(context), await openSaved(context)];
		for (const p of [a, b]) await tile(p, 'First note').getByRole('link').click();
		for (const p of [a, b]) await opened(p);
		const note = (p: Page) => p.getByRole('textbox', { name: 'Note' });
		const save = (p: Page) => p.locator('.controls').getByRole('button', { name: /^Save/ }).first().click();
		await note(a).fill('Changed in A');
		await note(a).blur();
		await save(a);
		await expect(note(b)).toHaveValue('Changed in A');
		await opened(b);
		// Now both change it before either saves.
		await note(b).fill('Changed in B');
		await note(b).blur();
		await note(a).fill('Changed in A again');
		await note(a).blur();
		await save(a);
		await save(b);
		await expect(b.getByRole('status').filter({ hasText: 'both versions are kept' })).toBeVisible();
		await expect(note(b)).toHaveValue('Changed in B');
		// The one saved last is the item from now on, in the other tab too; the one before is beside it.
		await expect.poll(async () => (await inStore(a)).sort()).toEqual(['Changed in A again (2)', 'Changed in B']);
		await expect(note(a)).toHaveValue('Changed in B');
		await expect(a.getByRole('status').filter({ hasText: 'both versions are kept' })).toBeVisible();
		await opened(a);
		// The same from the question that Back asks: the list says it, and has both.
		const c = await openSaved(context, '/en/saved/');
		await tile(c, 'Changed in B').getByRole('link').click();
		await opened(c);
		await note(c).fill('Changed in C');
		await note(c).blur();
		await note(a).fill('And once more in A');
		await note(a).blur();
		await save(a);
		await expect.poll(() => inStore(c)).toContain('And once more in A');
		await c.getByRole('button', { name: 'Back to Saved' }).click();
		await c.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
		await expect(c.getByRole('status').filter({ hasText: 'both versions are kept' })).toBeVisible();
		await expect(tile(c, 'Changed in C')).toBeVisible();
		await expect(tile(c, 'And once more in A (2)')).toBeVisible();
	});

	test('“Open on its own screen” opens the version saved last, and goes to the list when it was deleted', async ({ context }) => {
		await seed(context, [item('s1', 'First note'), item('s2', 'Second note')]);
		const [a, b] = [await openSaved(context), await openSaved(context)];
		const note = (p: Page) => p.getByRole('textbox', { name: 'Note' });
		const change = async (p: Page, text: string) => {
			await note(p).fill(text);
			await note(p).blur();
		};
		const openFull = async (p: Page, answer: string) => {
			await p.getByRole('button', { name: 'Options', exact: true }).click();
			await p.getByRole('button', { name: 'Open on its own screen' }).click();
			await p.getByRole('dialog').getByRole('button', { name: answer }).click();
		};
		for (const p of [a, b]) {
			await tile(p, 'First note').getByRole('link').click();
			await opened(p);
		}
		await change(b, 'Changed in B');
		await change(a, 'Changed in A');
		await a.locator('.controls').getByRole('button', { name: /^Save/ }).first().click();
		await openFull(b, 'Save changes');
		await expect(b).toHaveURL(/\/en\/canvas\//);
		await expect(note(b)).toHaveValue('Changed in B');
		await expect.poll(async () => (await inStore(b)).sort()).toEqual(['Changed in A (2)', 'Changed in B', 'Second note']);

		// Deleted in the other tab while this one asks: leaving the changes out leaves nothing to open.
		const c = await openSaved(context);
		await tile(c, 'Second note').getByRole('link').click();
		await opened(c);
		await change(c, 'Second note, longer');
		await c.getByRole('button', { name: 'Options', exact: true }).click();
		await c.getByRole('button', { name: 'Open on its own screen' }).click();
		const d = await openSaved(context);
		await tile(d, 'Second note').getByRole('button', { name: /^Remove/ }).click();
		await expect(c.getByRole('status').filter({ hasText: 'was deleted in another tab' })).toBeAttached();
		await c.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
		await expect(c).toHaveURL(/\/en\/saved\/$/);
		await expect(tile(c, 'Second note')).toHaveCount(0);
	});

	test('reloaded twice before it is saved, an item still keeps the version of the other tab', async ({ context }) => {
		await seed(context, [item('s1', 'First note')]);
		const [a, b] = [await openSaved(context), await openSaved(context)];
		const note = (p: Page) => p.getByRole('textbox', { name: 'Note' });
		const save = (p: Page) => p.locator('.controls').getByRole('button', { name: /^Save/ }).first();
		for (const p of [a, b]) {
			await tile(p, 'First note').getByRole('link').click();
			await opened(p);
		}
		await note(a).fill('Changed in A');
		await note(a).blur();
		await expect(save(a)).toHaveAttribute('aria-pressed', 'false');
		await note(b).fill('Changed in B');
		await note(b).blur();
		await save(b).click();
		await expect.poll(() => inStore(b)).toEqual(['Changed in B']);
		for (let i = 0; i < 2; i++) {
			await a.reload();
			await expect(note(a)).toHaveValue('Changed in A');
			await expect(save(a)).toHaveAttribute('aria-pressed', 'false');
		}
		await save(a).click();
		await expect(a.getByRole('status').filter({ hasText: 'both versions are kept' })).toBeVisible();
		await expect.poll(async () => (await inStore(a)).sort()).toEqual(['Changed in A', 'Changed in B (2)']);
	});

	test.describe('with files that are slow or missing', () => {
		// Without the offline copy and the downloaded dictionary, whose words a test can't hold back.
		test.use({ serviceWorkers: 'block' });
		test.beforeEach(({ context }) => context.route(/\.bin$/, (r) => r.abort()));
		const diagram = (query: string) => item('d1', 'My diagram', { type: 'diagram', kind: undefined, text: undefined, screen: 'compare', query });
		const query = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('saved-items')!) as { query: string }[])[0].query);
		const word = (page: Page, text: string) => page.locator('.bigword', { hasText: text });
		async function change(page: Page) {
			await page.getByRole('button', { name: 'Move eye', exact: true }).focus();
			for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
			await expect(page.locator('.controls').getByRole('button', { name: /^Save/ }).first()).toHaveAttribute('aria-pressed', 'false');
		}

		test('a word that couldn’t load stays in the saved diagram', async ({ context }) => {
			let down = true;
			await context.route(/\/data\/it\//, (r) => (down ? r.abort() : r.continue()));
			await seed(context, [diagram('?w=en%3Aeye,it%3Aocchio')]);
			const a = await openSaved(context, '/en/saved/');
			await tile(a, 'My diagram').getByRole('link').click();
			await opened(a);
			await expect(word(a, 'occhio')).toHaveCount(0);
			await change(a);
			// With the keyboard: on a phone the word's card can lie over the button.
			await a.locator('.controls').getByRole('button', { name: /^Save/ }).first().press('Enter');
			await opened(a);
			expect(decodeURIComponent(await query(a))).toBe('?w=en:eye,it:occhio');
			down = false;
			const b = await openSaved(context, '/en/saved/');
			await tile(b, 'My diagram').getByRole('link').click();
			await expect(word(b, 'occhio')).toBeVisible();
			await expect(word(b, 'eye')).toBeVisible();
			await opened(b);
		});

		test('“Keep editing” right after a reload stays, though “Save changes” was pressed first', async ({ context }) => {
			await seed(context, [diagram('?w=en%3Aeye')]);
			const a = await openSaved(context, '/en/saved/');
			await tile(a, 'My diagram').getByRole('link').click();
			await opened(a);
			await change(a);
			const before = await a.evaluate(() => localStorage.getItem('saved-items'));
			let go = () => {};
			const held = new Promise<void>((r) => (go = r));
			await context.route(/\/data\/en\/[^/]+\/eb\//, async (r) => (await held, r.continue()));
			await a.reload();
			await a.getByRole('button', { name: 'Back to Saved' }).click();
			await a.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
			await a.getByRole('dialog').getByRole('button', { name: 'Keep editing' }).click();
			go();
			await expect(word(a, 'eye')).toBeVisible();
			await a.waitForTimeout(500);
			expect(new URL(a.url()).searchParams.get('open')).toBe('d1');
			expect(await a.evaluate(() => localStorage.getItem('saved-items'))).toBe(before);
			// Asked again, it saves and leaves.
			await a.getByRole('button', { name: 'Back to Saved' }).click();
			await a.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
			await expect(a).toHaveURL(/\/en\/saved\/$/);
			expect(await a.evaluate(() => localStorage.getItem('saved-items'))).not.toBe(before);
		});
	});

	test('a change to a saved item is asked about after a reload too', async ({ context }) => {
		await seed(context, [item('s1', 'First note')]);
		const a = await openSaved(context);
		const note = a.getByRole('textbox', { name: 'Note' });
		await tile(a, 'First note').getByRole('link').click();
		await opened(a);
		await note.fill('First note, longer');
		await note.blur();
		await a.reload();
		await expect(note).toHaveValue('First note, longer');
		await expect(a.locator('.controls').getByRole('button', { name: /^Save/ }).first()).toHaveAttribute('aria-pressed', 'false');
		await a.getByRole('button', { name: 'Back to Saved' }).click();
		await a.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
		await expect(tile(a, 'First note, longer')).toBeVisible();
		// Nothing changed since: a reload changes nothing about that, and Back asks nothing.
		await tile(a, 'First note, longer').getByRole('link').click();
		await opened(a);
		await a.reload();
		await opened(a);
		await a.getByRole('button', { name: 'Back to Saved' }).click();
		await expect(a).toHaveURL(/\/en\/saved\/$/);
		// Changes left out are gone when it opens again.
		await tile(a, 'First note, longer').getByRole('link').click();
		await opened(a);
		await note.fill('Not to be kept');
		await note.blur();
		await a.getByRole('button', { name: 'Back to Saved' }).click();
		await a.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
		await tile(a, 'First note, longer').getByRole('link').click();
		await opened(a);
		await expect(note).toHaveValue('First note, longer');
	});
});

test.describe('settings and canvases', () => {
	test.use({ storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'dl-auto', value: '0' }] }] } });
	const words = (page: Page) => page.locator('.bigword');
	async function tab(context: BrowserContext, path = '/en/'): Promise<Page> {
		const page = await context.newPage();
		await page.goto(path);
		await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
		return page;
	}
	/** Replaces what is on the tab's canvas, as opening a link in it does. */
	async function put(page: Page, ...list: string[]) {
		await page.goto(`/en/?w=${list.map((w) => `en%3A${w}`).join(',')}`);
		await expect(words(page)).toHaveText(list);
		// Its place is kept a moment later.
		await page.waitForTimeout(500);
	}
	const settle = (page: Page) => page.waitForLoadState('networkidle');

	/** Fills the device to the last letter. */
	const fill = (page: Page) =>
		page.evaluate(() => {
			let n = 4_000_000;
			for (let all = ''; n >= 1; ) {
				try {
					localStorage.setItem('full', all + 'x'.repeat(n));
					all += 'x'.repeat(n);
				} catch {
					n = Math.floor(n / 2);
				}
			}
		});

	test('settings stay on a full device, and a word that can’t be kept is not said to be', async ({ context }) => {
		const a = await context.newPage();
		await a.goto('/en/about/');
		await settle(a);
		const dialog = async (page: Page) => {
			if (await page.getByRole('button', { name: 'Expand menu' }).isVisible()) await page.getByRole('button', { name: 'Expand menu' }).click();
			await page.getByRole('button', { name: 'Advanced settings' }).click();
			return page.getByRole('dialog');
		};
		// Kept once, so that what fills the device leaves an older choice behind.
		await (await dialog(a)).getByRole('switch', { name: 'IPA under each word' }).click();
		await fill(a);
		await a.reload();
		const set = await dialog(a);
		await expect(set.getByRole('switch', { name: 'IPA under each word' })).toBeChecked();
		await set.getByRole('switch', { name: 'IPA under each word' }).click();
		await set.getByRole('switch', { name: 'Pointers to things out of view' }).click();
		await a.waitForTimeout(300);
		await a.reload();
		const again = await dialog(a);
		await expect(again.getByRole('switch', { name: 'IPA under each word' })).not.toBeChecked();
		await expect(again.getByRole('switch', { name: 'Pointers to things out of view' })).not.toBeChecked();
		// The store that is read first says otherwise, or this test shows nothing.
		expect(await a.evaluate(() => JSON.parse(localStorage.getItem('advanced-settings')!))).toMatchObject({ ipaUnder: true, edgePointers: true });

		await a.goto('/en/words/');
		await settle(a);
		await fill(a);
		await a.locator('#s-word').fill('zyx');
		await a.locator('#s-meaning').fill('a word nobody has');
		await a.locator('#s-word').press('Enter');
		await expect(a.getByRole('status').filter({ hasText: 'couldn’t be kept on this device' })).toBeVisible();
		await expect(a.locator('#s-word')).toHaveValue('zyx');
		await a.evaluate(() => localStorage.removeItem('full'));
		await a.locator('#s-word').press('Enter');
		await expect(a.getByRole('status').filter({ hasText: 'Added to your suggestions' })).toBeVisible();
		await expect(a.locator('#s-word')).toHaveValue('');
	});

	test('a setting changed in one tab changes in the others, and none is undone', async ({ context }) => {
		const [a, b] = [await context.newPage(), await context.newPage()];
		for (const page of [a, b]) {
			await page.goto('/en/about/');
			await settle(page);
		}
		const set = (page: Page, option: string) =>
			page.evaluate((o) => {
				const s = JSON.parse(localStorage.getItem('advanced-settings') ?? '{}');
				return s[o];
			}, option);
		const dialog = async (page: Page) => {
			await page.bringToFront();
			if (await page.getByRole('button', { name: 'Expand menu' }).isVisible()) await page.getByRole('button', { name: 'Expand menu' }).click();
			await page.getByRole('button', { name: 'Advanced settings' }).click();
			return page.getByRole('dialog');
		};
		// Both settings pages open at once, each from before the other's change.
		const [da, db] = [await dialog(a), await dialog(b)];
		await da.getByRole('switch', { name: 'IPA under each word' }).click();
		await expect(db.getByRole('switch', { name: 'IPA under each word' })).toBeChecked();
		await db.getByRole('switch', { name: 'Open etymology trees in full' }).click();
		await expect(da.getByRole('switch', { name: 'Open etymology trees in full' })).toBeChecked();
		expect([await set(a, 'ipaUnder'), await set(a, 'fullTrees')]).toEqual([true, true]);
	});

	test('the theme and the languages a person uses are the same in every tab', async ({ context }) => {
		const a = await context.newPage();
		await a.goto('/en/languages/');
		const b = await context.newPage();
		await b.goto('/en/languages/');
		await settle(b);
		await a.getByRole('checkbox', { name: /Persian/ }).check();
		await expect(b.getByRole('checkbox', { name: /Persian/ })).toBeChecked();
		await b.getByRole('checkbox', { name: /Italian/ }).check();
		await expect(a.getByRole('checkbox', { name: /Italian/ })).toBeChecked();
		expect((await a.evaluate(() => localStorage.getItem('saved-langs')))!.split(',').sort()).toEqual(['fa', 'it']);
		await a.evaluate(() => (localStorage.setItem('theme', 'light'), localStorage.setItem('look', '{"palette":"redgreen"}')));
		await expect(b.locator('html')).toHaveAttribute('data-theme', 'light');
		await expect(b.locator('html')).toHaveAttribute('data-palette', 'redgreen');
	});

	test('each tab keeps its own canvas, through reloads and other screens', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye');
		// A new tab starts with the canvas as it is now.
		const b = await tab(context);
		await expect(words(b)).toHaveText(['eye']);
		await put(b, 'head', 'play');
		await put(a, 'eye', 'light');
		for (const [page, list] of [[b, ['head', 'play']], [a, ['eye', 'light']]] as const) {
			await page.goto('/en/');
			await expect(words(page)).toHaveText([...list]);
			await page.reload();
			await expect(words(page)).toHaveText([...list]);
		}
	});

	test('canvases of closed tabs come back, the last closed first', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye');
		const b = await tab(context);
		await put(b, 'head');
		const c = await tab(context);
		// Never changed: a copy with nothing to bring back.
		const copy = await tab(context);
		await expect(words(copy)).toHaveText(['head']);
		await copy.close();
		await put(c, 'play');
		await b.close();
		await c.waitForTimeout(20);
		await a.close();
		await c.waitForTimeout(20);
		const d = await tab(context);
		await expect(words(d)).toHaveText(['eye']);
		const e = await tab(context);
		await expect(words(e)).toHaveText(['head']);
		// Nothing closed is left: the next one starts with the latest.
		const f = await tab(context);
		await expect(words(f)).toHaveCount(1);
		await expect(words(c)).toHaveText(['play']);
	});

	test('a link opened in a new tab leaves the canvases of closed tabs alone', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye', 'head');
		await a.close();
		const link = await tab(context, '/en/?w=en%3Aplay');
		await expect(words(link)).toHaveText(['play']);
		const b = await tab(context);
		await expect(words(b)).toHaveText(['eye', 'head']);
	});

	test('a tab made as a copy of another goes its own way', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye');
		const [b] = await Promise.all([context.waitForEvent('page'), a.evaluate(() => void window.open('/en/'))]);
		await expect(words(b)).toHaveText(['eye']);
		await put(b, 'head');
		await a.reload();
		await a.goto('/en/');
		await expect(words(a)).toHaveText(['eye']);
	});

	test('the canvas of a tab that crashed comes back too', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye');
		const b = await tab(context);
		await put(b, 'head');
		await put(a, 'light');
		const gone = b.waitForEvent('crash');
		void (await context.newCDPSession(b)).send('Page.crash').catch(() => {});
		await gone;
		// The next tab to open notices that it is gone.
		await (await tab(context, '/en/?w=en%3Aplay')).waitForTimeout(5500);
		const c = await tab(context);
		await expect(words(c)).toHaveText(['head']);
	});

	test('closed tabs’ canvases make room for a new save on a full device', async ({ context }) => {
		const a = await tab(context);
		await put(a, 'eye');
		await a.close();
		const b = await tab(context, '/en/?w=en%3Ahead');
		await expect(words(b)).toHaveText(['head']);
		await b.evaluate(() => {
			// Fills the device to the last letter.
			const closed = Object.keys(localStorage).find((k) => /^tab:[^:]+$/.test(k) && JSON.parse(localStorage.getItem(k)!).closed)!;
			localStorage.setItem(`${closed}:layout:canvas`, JSON.stringify({ circles: [], extras: [{ text: 'x'.repeat(50_000) }] }));
			let n = 4_000_000;
			for (let all = ''; n >= 1; ) {
				try {
					localStorage.setItem('full', all + 'x'.repeat(n));
					all += 'x'.repeat(n);
				} catch {
					n = Math.floor(n / 2);
				}
			}
		});
		await b.locator('.controls').getByRole('button', { name: /^Save/ }).first().click();
		await expect.poll(() => b.evaluate(() => JSON.parse(localStorage.getItem('saved-items') ?? '[]').length)).toBe(1);
	});
});
