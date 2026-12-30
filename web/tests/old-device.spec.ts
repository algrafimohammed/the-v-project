import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { FILES_AT, POOL, WORDS_AT } from '../src/lib/db/protocol';
import { MAGIC } from '../src/lib/db/store.js';

/** Devices that have databases from a version of the app before December 2026: they serve until the word files are down, and then go. */

test.describe.configure({ timeout: 60_000 });
// The word files download only where a test says so.
test.use({ storageState: { cookies: [], origins: [] } });

const persian = (page: Page) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Persian' }) });
const whole = /All .* words on this device\./;

/** Puts a Persian database on the device as the old version did; the page and what it loads are the test's own. */
async function oldDevice(context: BrowserContext, { hold = false, auto = '0' } = {}): Promise<Page> {
	const from = 'node_modules/@sqlite.org/sqlite-wasm/dist/';
	await context.route('**/old/**', async (r) => {
		const name = new URL(r.request().url()).pathname.split('/').at(-1)!;
		if (name === 'page.html') return r.fulfill({ contentType: 'text/html', body: '<title>old</title>' });
		if (name === 'fa.sqlite') return r.fulfill({ path: '../build/snapshots/fa-full.sqlite', contentType: 'application/octet-stream' });
		if (name === 'worker.js')
			return r.fulfill({
				contentType: 'text/javascript',
				body: `import init from './index.mjs';
				const sqlite3 = await init();
				const pool = await sqlite3.installOpfsSAHPoolVfs({ name: '${POOL}', initialCapacity: 12 });
				const bytes = new Uint8Array(await (await fetch('./fa.sqlite')).arrayBuffer());
				await pool.importDb('/x.db', bytes);
				const db = new pool.OpfsSAHPoolDb('/x.db');
				const version = db.selectValue("SELECT v FROM meta WHERE k = 'version'");
				db.close();
				await pool.importDb('/fa-full-' + version + '.db', bytes);
				pool.unlink('/x.db');
				if (!${hold}) pool.pauseVfs();
				postMessage(version);`
			});
		return r.fulfill({ body: await readFile(from + name), contentType: name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' });
	});
	const page = await context.newPage();
	await page.goto('/old/page.html');
	await page.evaluate((auto) => localStorage.setItem('dl-auto', auto), auto);
	await page.evaluate(() => new Promise((ok, no) => {
		const w = ((window as unknown as { w: Worker }).w = new Worker('/old/worker.js', { type: 'module' }));
		w.onmessage = ok;
		w.onerror = (e) => no(new Error(e.message));
	}));
	return page;
}
const places = (page: Page) =>
	page.evaluate(async (names) => {
		const root = await navigator.storage.getDirectory();
		return Promise.all(names.map((n) => root.getDirectoryHandle(n).then(() => true, () => false)));
	}, [FILES_AT[0], WORDS_AT]);

async function findRare(page: Page, word = 'آبخیزداری') {
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	await page.getByRole('combobox', { name: 'Add a word' }).fill(word);
	await expect(page.getByRole('option', { name: new RegExp(word) }).first()).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword').last()).toHaveText(word);
}

test('the old dictionary answers, without a connection too, until the new one is down', async ({ context }) => {
	await (await oldDevice(context)).close();
	const page = await context.newPage();
	await page.goto('/en/');
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.goto('/en/languages/');
	await expect(persian(page).getByText(whole)).toBeVisible();
	await page.goto('/en/');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
	await context.setOffline(true);
	await findRare(page);
	await page.reload();
	await expect(page.locator('.bigword')).toHaveText('آبخیزداری');
	expect(await places(page)).toEqual([true, true]);

	// Allowed to download, it takes the old one's place by itself, though Persian isn't among the saved languages.
	await context.setOffline(false);
	await page.evaluate(() => localStorage.removeItem('dl-auto'));
	const down = page.waitForResponse(/\/data\/fa\/[^/]+\/full\.bin$/);
	await page.goto('/en/languages/');
	await down;
	await expect.poll(() => places(page)).toEqual([false, true]);
	await expect(persian(page).getByText(whole)).toBeVisible();
	const loads: string[] = [];
	page.on('request', (r) => r.url().endsWith('.wasm') && loads.push(r.url()));
	await page.goto('/en/');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
	await context.setOffline(true);
	await findRare(page, 'آبدارخانه');
	expect(loads).toEqual([]);
});

test('an old dictionary removed on the Languages page goes from the device', async ({ context }) => {
	await (await oldDevice(context)).close();
	const page = await context.newPage();
	await page.goto('/en/languages/');
	await expect(persian(page).getByText(whole)).toBeVisible();
	await persian(page).getByRole('button', { name: 'Remove from this device' }).click();
	await expect(persian(page).getByText('Not downloaded yet.')).toBeVisible();
	await expect.poll(() => places(page)).toEqual([false, true]);
});

test('the old dictionary stays while the file that is to replace it is damaged', async ({ context }) => {
	const old = await oldDevice(context);
	// Its first bytes are right, and nothing after them.
	await old.evaluate(async (at) => {
		const bytes = new Uint8Array(20);
		new DataView(bytes.buffer).setUint32(0, at.magic);
		new DataView(bytes.buffer).setUint32(4, bytes.length);
		const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle(at.name, { create: true });
		const to = await (await folder.getFileHandle('fa-full-0a1b2c', { create: true })).createWritable();
		await to.write(bytes);
		await to.close();
	}, { name: WORDS_AT, magic: MAGIC });
	await old.close();
	await context.route(/\/data\/fa\//, (r) => r.abort());
	const page = await context.newPage();
	await page.goto('/en/languages/');
	await expect(persian(page).getByText(whole)).toBeVisible();
	expect(await places(page)).toEqual([true, true]);
	await page.goto('/en/');
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
	await findRare(page);
});

test('a language that can’t be removed says so, and is still there', async ({ context }) => {
	await (await oldDevice(context)).close();
	const page = await context.newPage();
	// The device refuses once.
	await page.addInitScript(() => {
		const post = Worker.prototype.postMessage;
		let once = true;
		Worker.prototype.postMessage = function (this: Worker, ...a: unknown[]) {
			const m = a[0] as { id: number; op?: string };
			if (m?.op !== 'remove' || !once) return Reflect.apply(post, this, a);
			once = false;
			setTimeout(() => this.dispatchEvent(new MessageEvent('message', { data: { id: m.id, ok: false, error: 'busy' } })));
		} as typeof post;
	});
	await page.goto('/en/languages/');
	await expect(persian(page).getByText(whole)).toBeVisible();
	const remove = persian(page).getByRole('button', { name: 'Remove from this device' });
	await remove.click();
	await expect(persian(page).getByRole('alert')).toHaveText('Persian couldn’t be removed from this device. Try again.');
	await expect(persian(page).getByText(whole)).toBeVisible();
	await remove.click();
	await expect(persian(page).getByText('Not downloaded yet.')).toBeVisible();
	await expect(persian(page).getByRole('alert')).toHaveCount(0);
});

test('a tab with the older version of the app in the way: words still come, and its dictionary goes once it closes', async ({ context }) => {
	const old = await oldDevice(context, { hold: true, auto: '1' });
	const page = await context.newPage();
	await page.goto('/en/?w=fa%3Aسر');
	await expect(page.locator('.bigword')).toHaveText('سر');
	await old.close();
	await expect.poll(() => places(page), { timeout: 30_000 }).toEqual([false, true]);
	await page.goto('/en/languages/');
	await expect(persian(page).getByText(whole)).toBeVisible();
});

test.describe('the code that reads the old dictionary', () => {
	test.use({ serviceWorkers: 'block' });
	for (const [how, held] of [['never comes', false], ['is a long time coming', true]] as const)
		test(`${how}: the languages that are on the device already open all the same`, async ({ context }) => {
			// English comes down first, in the way of now.
			const first = await context.newPage();
			await first.goto('/en/languages/');
			await first.evaluate(() => localStorage.setItem('dl-auto', '1'));
			await first.getByRole('checkbox', { name: /English/ }).check();
			const english = (page: Page) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'English' }) });
			await expect(english(first).getByText(whole)).toBeVisible({ timeout: 50_000 });
			await first.close();
			await (await oldDevice(context)).close();
			let go = () => {};
			const wait = new Promise<void>((r) => (go = r));
			let asked = 0;
			await context.route(/\/workers\/chunks\/legacy-/, async (r) => {
				asked++;
				if (!held) return r.abort();
				await wait;
				await r.continue();
			});
			await context.route(/\/data\/en\//, (r) => r.abort());
			const page = await context.newPage();
			await page.goto('/en/languages/');
			await expect(english(page).getByText(whole)).toBeVisible({ timeout: 20_000 });
			await page.goto('/en/');
			await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
			await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
			await page.getByRole('combobox', { name: 'Add a word' }).fill('lighthouse');
			await expect(page.getByRole('option', { name: /lighthouse/ }).first()).toBeVisible({ timeout: 15_000 });
			expect(asked).toBeGreaterThan(0);
			// It joins them when it does come.
			go();
			await context.unroute(/\/workers\/chunks\/legacy-/);
			await page.goto('/en/languages/');
			await expect(persian(page).getByText(whole)).toBeVisible({ timeout: 20_000 });
		});
});
