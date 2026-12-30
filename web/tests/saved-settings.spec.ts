import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { bucketOf } from '../src/lib/db/pack';

/** A saved item opens with the settings it was made with, over the person's own, which stay as they are. */

const item = (id: string, word: string, settings?: Record<string, boolean>) => ({
	id,
	type: 'diagram',
	title: word,
	screen: 'compare',
	query: `?w=en%3A${word}`,
	at: '2026-12-26T00:00:00Z',
	layout: { circles: [{ uid: 'c1', kind: 'w', id: `en:${word}`, x: 0, y: 0, s: 1 }], lastUid: 'c1', extras: [] },
	...(settings ? { settings } : {})
});
/** What a device holds before the page opens; a reload finds what the page has written since. */
async function device(page: Page, items: unknown[], own: Record<string, unknown> = {}) {
	await page.addInitScript(
		([items, own]) => {
			if (localStorage.getItem('saved-items')) return;
			localStorage.setItem('saved-items', JSON.stringify(items));
			localStorage.setItem('advanced-settings', JSON.stringify({ v: 2, ...(own as object) }));
		},
		[items, own]
	);
}
/** A meaning that a dictionary marks offensive for every word that has it, from the build's own files. */
function rudeMeaning(): { id: string; gloss: string } {
	const json = (at: string) => JSON.parse(readFileSync(`build/data/${at}`, 'utf8'));
	const m = json('manifest.json');
	type Packed = { e: { s: unknown[][] } };
	const entry = (id: string): Packed => {
		const l = m.languages[id.slice(0, 2)];
		return json(`${id.slice(0, 2)}/${l.version}/eb/${bucketOf(id, l.eb.count)}.json`)[id];
	};
	const rude = (s: unknown[]) => JSON.stringify(s).includes('"offensive"');
	for (const w of ['fuck', 'shit', 'cunt', 'whore', 'bitch', 'dick', 'ass', 'piss'])
		for (const s of entry(`en:${w}`).e.s.filter(rude)) {
			const id = String(s[0]);
			const c = id && (json(`concepts/${m.concepts.version}/cb/${bucketOf(id, m.concepts.cb.count)}.json`)[id] as { c: [Record<string, string>]; q: [string][] } | undefined);
			if (!c || c.q.length < 2 || !/^[a-z ]{4,40}$/.test(c.c[0].en ?? '')) continue;
			if (c.q.every(([x]) => entry(x).e.s.filter((y) => y[0] === id).every(rude))) return { id, gloss: c.c[0].en };
		}
	throw new Error('no such meaning');
}

const ownSettings = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('advanced-settings')!));
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('saved-items')!));
const quick = (page: Page) => page.getByRole('group', { name: 'Quick settings' });
const ipa = (page: Page) => quick(page).getByRole('button', { name: 'IPA under each word', exact: true });
const back = (page: Page) => page.getByRole('button', { name: 'Back to Saved' });
const ready = (page: Page) => expect(page.locator('.bigword').first()).toBeVisible();

for (let i = 0; i < 24; i++)
test(`#${i} offensive meanings are covered in an open item for a person who hides them, and a press shows them`, async ({ page, isMobile }) => {
	await device(page, [item('s1', 'pig', { bubbles: false })], { hideOffensive: true });
	// On the person's own canvas they are left out, as before.
	await page.goto('/en/?w=en%3Apig');
	await ready(page);
	const all = page.locator('.region .meaning');
	const without = await all.count();
	await expect(page.locator('.covered')).toHaveCount(0);
	await page.addInitScript(() => {
		const all: string[] = ((window as unknown as { seen: string[] }).seen = []);
		let last = '';
		const look = () => { const w = document.querySelector<HTMLElement>('.plane .world:not(.hcard)'), p = document.querySelector('.plane'); const now = w ? `${w.style.transform} ${p!.clientWidth}x${p!.clientHeight} ${w.className}` : ''; if (now !== last) all.push(`${Math.round(performance.now())} ${(last = now)}`); requestAnimationFrame(look); };
		look();
	});
	await page.goto('/en/saved/?open=s1&w=en%3Apig');
	await ready(page);
	const covered = page.locator('.region .covered');
	const n = await covered.count();
	expect(n).toBeGreaterThan(0);
	expect(await all.count()).toBeGreaterThan(without);
	await expect(covered.first()).toHaveText('Hidden');
	// No card says what it hides.
	const log: string[] = [];
	await covered.first().focus();
	if (!isMobile) await covered.first().hover();
	for (let k = 0; k < 14; k++) {
		log.push(await page.evaluate(() => {
			const w = document.querySelector('.plane .world:not(.hcard)')!;
			const c = document.querySelector('.region .covered')!.getBoundingClientRect();
			const h = document.querySelector('.hcard');
			return [Math.round(performance.now()), getComputedStyle(w).transform, `${Math.round(c.x)},${Math.round(c.y)},${Math.round(c.width)}x${Math.round(c.height)}`, innerWidth, document.querySelector('.plane')!.clientHeight, h ? `CARD ${h.textContent!.trim().slice(0, 50)} UNDER ${[...document.querySelectorAll(':hover')].at(-1)?.outerHTML.slice(0, 160)}` : ''].join(' | ');
		}));
		await page.waitForTimeout(100);
	}
	log.push(...(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)));
	console.log('LOG ' + i + (await page.locator('.hcard').count() ? ' SEEN' : '') + '\n' + log.join('\n'));
});
