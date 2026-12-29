import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { WORDS_AT } from '../src/lib/db/protocol';

/** Each language downloads to the device when it is first used, and then works offline. */

// Whole dictionaries download by themselves here, as for a person (other tests turn this off).
test.use({ storageState: { cookies: [], origins: [] } });

test('a saved language downloads, stays on the device and answers searches offline', async ({ page, context, isMobile }) => {
	test.setTimeout(120_000);
	await page.goto('/en/languages/');
	const persian = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Persian' }) });
	await expect(persian.getByText('Not downloaded yet.')).toBeVisible();
	// Saving a language is using it: its common words come first, then the whole dictionary.
	await page.getByRole('checkbox', { name: /Persian/ }).check();
	await expect(persian.getByText(/All .* words on this device\./)).toBeVisible({ timeout: 90_000 });
	await expect(persian.getByRole('progressbar')).toHaveCount(0);
	await page.evaluate(() => navigator.serviceWorker.ready);

	// Offline, a word beyond the most common ones still comes from the device.
	if (isMobile) await page.getByRole('button', { name: 'Expand menu' }).click();
	await page.getByRole('link', { name: 'Compare words' }).first().click();
	await expect(page.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
	await context.setOffline(true);
	await page.locator('.controls').getByRole('button', { name: 'Add +' }).click();
	const search = page.getByRole('combobox', { name: 'Add a word' });
	await search.fill('آبخیزداری');
	await expect(page.getByRole('option', { name: /آبخیزداری/ }).first()).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.locator('.bigword')).toHaveText('آبخیزداری');
	// The site itself opens offline too, and the word comes back from the device.
	await page.reload();
	await expect(page.locator('.bigword')).toHaveText('آبخیزداری');
	await context.setOffline(false);

	// The word list stays after a reload, and Remove takes it off the device.
	await page.goto('/en/languages/');
	await expect(persian.getByText(/All .* words on this device\./)).toBeVisible();
	await persian.getByRole('button', { name: 'Remove from this device' }).click();
	await expect(persian.getByText('Not downloaded yet.')).toBeVisible();
});

test('meanings that two languages share are fetched once, also when one language is slower than the other', async ({ page, context }) => {
	const asked: string[] = [];
	context.on('request', (r) => /\/data\/concepts\/.*\.bin/.test(r.url()) && asked.push(r.url().split('/').at(-1)!));
	// Arabic's own file comes late: by then Persian's download has brought the meanings that both need.
	await context.route(/\/data\/ar\/[^/]+\/full\.bin/, async (r) => {
		await new Promise((go) => setTimeout(go, 3000));
		await r.continue();
	});
	await page.goto('/en/languages/');
	for (const name of [/Arabic/, /Persian/]) await page.getByRole('checkbox', { name }).check();
	for (const name of ['Arabic', 'Persian'])
		await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) }).getByText(/All .* words on this device\./)).toBeVisible({ timeout: 30_000 });
	expect(asked.sort()).toEqual([...new Set(asked)]);
	expect(asked.length).toBeGreaterThan(0);
});

/** Says which files the older way of writing wrote. */
const tellWrites = `{
	const real = FileSystemFileHandle.prototype.createSyncAccessHandle;
	const say = new BroadcastChannel('test-wrote');
	if (real) FileSystemFileHandle.prototype.createSyncAccessHandle = async function (...a) {
		const h = await real.apply(this, a);
		const write = h.write.bind(h);
		h.write = (...x) => (say.postMessage(this.name), write(...x));
		return h;
	};
}\n`;
for (const [name, off] of [
	['has not got it', 'delete FileSystemFileHandle.prototype.createWritable;'],
	['refuses it', "FileSystemFileHandle.prototype.createWritable = () => Promise.reject(new DOMException('no', 'NotAllowedError'));"]
])
	test(`a language downloads and stays where the browser’s usual way to write a file ${name}`, async ({ page, context }) => {
		// The scripts that write files, from the build itself: a reload can take away an answer that is still being read.
		const at = 'build/_app/immutable/';
		const scripts = readdirSync(at, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.js') && readFileSync(at + f, 'utf8').includes('createWritable'));
		expect(scripts.length).toBeGreaterThan(0);
		let changed = 0;
		for (const f of scripts)
			await context.route(`**/_app/immutable/${f.replaceAll('\\', '/')}`, (r) => {
				changed++;
				return r.fulfill({ contentType: 'text/javascript', body: off + tellWrites + readFileSync(at + f, 'utf8') });
			});
		await page.addInitScript(() => {
			const wrote: string[] = ((window as unknown as { wrote: string[] }).wrote = []);
			new BroadcastChannel('test-wrote').onmessage = (e) => wrote.push(e.data);
		});
		await page.goto('/en/languages/');
		await page.getByRole('checkbox', { name: /Persian/ }).check();
		await expect(page.getByText(/All .* words on this device\./)).toBeVisible({ timeout: 25_000 });
		expect(changed).toBeGreaterThan(0);
		// Every file there was written the other way.
		const [wrote, there] = await page.evaluate(async (at) => {
			const names: string[] = [];
			const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(at);
			for await (const name of (d as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
			return [(window as unknown as { wrote: string[] }).wrote, names];
		}, WORDS_AT);
		expect(there.some((x) => x.startsWith('fa-full-'))).toBe(true);
		for (const name of there) expect(wrote.some((x) => x.includes(name) || name.includes(x))).toBe(true);
		await page.reload();
		await expect(page.getByText(/All .* words on this device\./)).toBeVisible();
	});

test('the space the site uses is what its files take, also where the browser counts it wrong', async ({ page }) => {
	await page.addInitScript(() => {
		const real = navigator.storage.estimate.bind(navigator.storage);
		// What Chrome says after an older version's files were removed.
		navigator.storage.estimate = async () => {
			const e = (await real()) as StorageEstimate & { usageDetails?: Record<string, number> };
			const off = 4_290_000_000;
			return { ...e, usage: e.usage! + off, usageDetails: { ...e.usageDetails, fileSystem: (e.usageDetails?.fileSystem ?? 0) + off } };
		};
	});
	await page.goto('/en/languages/');
	await page.getByRole('checkbox', { name: /Persian/ }).check();
	await expect(page.getByText(/All .* words on this device\./)).toBeVisible({ timeout: 25_000 });
	await expect(page.getByText(/This site uses \d{1,2}(\.\d)? MB on this device\./)).toBeVisible();
});

test('words show before anything is downloaded, from the per-word files', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('dl-auto', '0'));
	await page.goto('/en/?w=en%3Aeyeball,it%3Apupilla');
	await expect(page.locator('.bigword')).toHaveText(['eyeball', 'pupilla']);
	await page.goto('/en/languages/');
	for (const name of ['English', 'Italian']) {
		const row = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
		await expect(row.getByText(/Not downloaded yet\.|Most common words/)).toBeVisible();
	}
});

test('the word asked for comes before the common words of its language', async ({ page }) => {
	const asked: string[] = [];
	page.on('request', (r) => /\/data\/en\//.test(r.url()) && asked.push(r.url().split('/').at(-1)!));
	await page.addInitScript(() => localStorage.setItem('dl-auto', '0'));
	await page.goto('/en/?w=en%3Aeyeball');
	await expect(page.locator('.bigword')).toHaveText('eyeball');
	await expect.poll(() => asked.at(-1), { timeout: 15_000 }).toBe('core.bin');
	expect(asked.filter((x) => x.endsWith('.json')).length).toBeGreaterThan(0);
});

test('a meaning opens on a device with no dictionaries yet', async ({ page }) => {
	await page.addInitScript(() => localStorage.setItem('dl-auto', '0'));
	await page.goto('/en/meaning/?c=eye_organ');
	await expect(page.locator('.bigword')).toHaveText('organ of sight');
	await expect(page.getByRole('list', { name: /^organ of sight: / }).getByRole('button', { name: /occhio/ }).first()).toBeVisible();
});

test.describe('a dictionary from an older build', () => {
	test.use({ serviceWorkers: 'block' });
	test('the site’s newer word files come before it', async ({ page }) => {
		test.setTimeout(120_000);
		await page.goto('/en/languages/');
		const english = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'English' }) });
		await page.getByRole('checkbox', { name: /English/ }).check();
		await expect(english.getByText(/on this device\./)).toBeVisible({ timeout: 90_000 });
		// The site moves on to a new build: same words, but this test marks the new build's glosses.
		const real = (await (await page.request.get('/data/manifest.json')).json()) as { languages: Record<string, { version: string }> };
		const was = real.languages.en.version;
		const now = 'f'.repeat(was.length);
		await page.evaluate(() => localStorage.setItem('dl-auto', '0'));
		await page.route('**/data/manifest.json', async (route) => {
			const m = await (await route.fetch()).json();
			m.languages.en.version = now;
			await route.fulfill({ json: m, headers: { 'cache-control': 'no-store' } });
		});
		await page.route(`**/data/en/${now}/**`, async (route) => {
			const res = await route.fetch({ url: route.request().url().replace(now, was) });
			if (!route.request().url().includes('/eb/')) return route.fulfill({ response: res });
			const body = (await res.json()) as Record<string, { c: Record<string, [string | Record<string, string>, ...unknown[]]> }>;
			for (const rec of Object.values(body))
				for (const c of Object.values(rec.c ?? {})) {
					if (typeof c[0] === 'string') c[0] = `NEW ${c[0]}`;
					else if (c[0].en) c[0] = { ...c[0], en: `NEW ${c[0].en}` };
				}
			await route.fulfill({ response: res, json: body });
		});
		await page.goto('/en/?w=en%3Ahead');
		await expect(page.locator('button.meaning', { hasText: /^NEW / }).first()).toBeVisible();
	});
});

test('one language whose file is damaged is asked for again, and the others go on without a connection', async ({ page, context }) => {
	test.setTimeout(120_000);
	await page.goto('/en/languages/');
	const row = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
	for (const name of ['Persian', 'Italian', 'Arabic']) {
		await page.getByRole('checkbox', { name: new RegExp(name) }).check();
		await expect(row(name).getByText(/All .* words on this device\./)).toBeVisible({ timeout: 60_000 });
	}
	await page.evaluate(() => (localStorage.setItem('dl-auto', '0'), navigator.serviceWorker.ready));
	await page.goto('/en/about/');
	const names = (page: Page) =>
		page.evaluate(async (at) => {
			const out: string[] = [];
			const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(at);
			for await (const name of (d as unknown as { keys(): AsyncIterable<string> }).keys()) out.push(name);
			return out.sort();
		}, WORDS_AT);
	const before = await names(page);
	const bad = before.find((x) => x.startsWith('fa-full-'))!;
	// The device lost what is in the Persian file; the page that reads it isn't open.
	await page.close();
	const next = await context.newPage();
	await context.route('**/damage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<title>damage</title>' }));
	await next.goto('/damage.html');
	await next.evaluate(async ([at, name]) => {
		const f = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(at)).getFileHandle(name);
		const bytes = new Uint8Array(await (await f.getFile()).arrayBuffer());
		// It still looks whole from its first bytes: that it isn't shows only once it is read.
		bytes.fill(0, 8, 4096);
		const w = await f.createWritable();
		await w.write(bytes);
		await w.close();
	}, [WORDS_AT, bad]);
	await context.setOffline(true);
	await next.goto('/en/?w=fa%3Aسر');
	await expect(next.locator('.controls').getByRole('button', { name: 'Add +' })).toBeEnabled();
	for (const word of ['pipistrello', 'خفاش']) {
		await next.locator('.controls').getByRole('button', { name: 'Add +' }).click();
		await next.getByRole('combobox', { name: 'Add a word' }).fill(word);
		await expect(next.getByRole('option').filter({ hasText: word === 'خفاش' ? 'Arabic' : 'Italian' }).first()).toBeVisible({ timeout: 15_000 });
		await next.keyboard.press('Escape');
		await next.keyboard.press('Escape');
	}
	// (Its common words may come back, from the browser's own memory of what it has fetched.)
	await expect.poll(async () => (await names(next)).filter((x) => !x.startsWith('fa-core-'))).toEqual(before.filter((x) => x !== bad));
	// The words of the ones that are left come back whole the next time too.
	await next.goto('/en/?w=it%3Apipistrello');
	await expect(next.locator('.bigword')).toHaveText('pipistrello');
	await context.setOffline(false);
});
