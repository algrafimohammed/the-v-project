import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { CONTACT_EMAIL } from '../src/lib/contact';
import { NAME_AR, NAME_LATIN } from '../src/lib/name';

/**
 * What goes to the browser must not point to the app's repository or name the code's license (the
 * owner's decision of 2026-12-25), apart from the address people write to. This reads every built file.
 */
function files(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));
}

test('the built site has no link to the repository and no mention of the code license', ({}, info) => {
	test.skip(info.project.name !== 'desktop', 'the files are the same on every screen');
	test.setTimeout(180_000);
	const build = resolve('build');
	const data = join(build, 'data');
	const found: string[] = [];
	const all = files(build).filter((path) => !/\.(woff2?|png|ico)$/.test(path));
	expect(all.length).toBeGreaterThan(100);

	// The translator's own license (MPL 2.0), whole on the credits page, names the GNU licenses it allows beside it.
	const inMPL = /General Public License, Version 2\.1, the GNU Affero/g;
	// Pages, scripts and styles. The license as people write it, so that letters inside a random hash (AgPl) don't count.
	for (const path of all.filter((p) => !p.startsWith(data))) {
		const hit = /[Aa]lgrafi[Mm]ohammed|\bAGPL\b|\bagpl-\d|Affero/.exec(readFileSync(path, 'latin1').replaceAll(CONTACT_EMAIL, '').replaceAll(inMPL, ''));
		if (hit) found.push(`${path}: ${hit[0]}`);
	}
	// The dictionaries: a language's database may be cut into parts (full-01.bin, full-02.bin…), joined
	// before unpacking. "AGPL" may well be a word in one, so only the repository's address is looked for.
	const whole = new Map<string, string[]>();
	for (const path of all.filter((p) => p.startsWith(data)).sort()) {
		const name = path.replace(/-\d+\.bin$/, '.bin');
		whole.set(name, [...(whole.get(name) ?? []), path]);
	}
	for (const [name, parts] of whole) {
		let bytes: Buffer = Buffer.concat(parts.map((p) => readFileSync(p)));
		if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = gunzipSync(bytes);
		if (bytes.includes('algrafimohammed')) found.push(`${name}: the repository's address`);
	}
	const manifest = JSON.parse(readFileSync(join(build, 'data', 'manifest.json'), 'utf8'));
	expect(manifest.license.code).toBeUndefined();
	expect(manifest.license.data).toBe('CC-BY-SA-4.0');
	expect(found).toEqual([]);
});

for (const l of ['ar', 'en', 'it', 'fa']) {
	test(`the credits page (${l}) shows the sources, the license texts and the copyright notice`, async ({ page }) => {
		await page.goto(`/${l}/credits/`);
		await page.locator('.disc .whole[aria-label^="Camel Morph"]').press('Enter');
		const note = page.locator('.note.out');
		await expect(note).toContainText('New York University Abu Dhabi');
		await page.keyboard.press('Escape');
		// A license's whole text, in a big note that scrolls.
		await page.locator('.disc .whole[aria-label^="SIL Open Font License"]').press('Enter');
		await expect(note).toContainText('PERMISSION & CONDITIONS');
		await expect(note).toContainText('OTHER DEALINGS IN THE FONT SOFTWARE');
		await expect.poll(() => note.evaluate((e) => e.scrollHeight > e.clientHeight && e.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
		await page.keyboard.press('Escape');
		await page.locator('.disc .whole[aria-label="CC BY-SA 4.0"]').press('Enter');
		await expect(note).toContainText(`© 2026 ${l === 'ar' || l === 'fa' ? NAME_AR : NAME_LATIN}`);
	});
}
