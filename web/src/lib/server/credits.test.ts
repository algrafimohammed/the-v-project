import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { licenseTexts, parseCredits, parts } from './credits.ts';

describe('the credits page', () => {
	it('reads links and code out of a markdown cell, keeping only web links', () => {
		expect(parts('[Lilak](https://github.com/b00f/lilak) in `data/x/`')).toEqual([
			{ t: 'Lilak', href: 'https://github.com/b00f/lilak' },
			{ t: ' in ' },
			{ t: 'data/x/', code: true }
		]);
		expect(parts('[README](README.md)')).toEqual([{ t: 'README' }]);
	});

	it('lists every source in CREDITS.md, CAMeL Lab included, and the fonts', () => {
		const c = parseCredits(readFileSync(resolve('..', 'CREDITS.md'), 'utf8'));
		const names = c.data.map((row) => row[0].map((p) => p.t).join(''));
		expect(names.some((n) => n.startsWith('Wiktionary'))).toBe(true);
		expect(names.some((n) => n.includes('Camel Morph'))).toBe(true);
		expect(c.data.every((row) => row.length === 3)).toBe(true);
		// Where the files are in the repository is for whoever works on the data, not for the app's readers.
		expect(JSON.stringify([c.data, c.fonts, c.software])).not.toMatch(/"data\/|README|CREDITS\.md|web\/licenses/);
		expect(c.fonts.length).toBeGreaterThanOrEqual(5);
		expect(c.planned.length).toBeGreaterThan(0);
	});

	it('carries a license text for every package that ends up in the app', () => {
		const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
		const texts = licenseTexts();
		const covered = new Set(texts.flatMap((l) => l.covers.flatMap((c) => c.packages ?? [])));
		// Svelte and SvelteKit are build tools too, but their run-time code (and these three small helpers of theirs) ships.
		const shipped = [...Object.keys(pkg.dependencies), 'svelte', '@sveltejs/kit', 'clsx', 'devalue', 'esm-env'];
		expect(shipped.filter((name) => !covered.has(name))).toEqual([]);
		for (const l of texts) {
			expect(l.text.length).toBeGreaterThan(900);
			for (const c of l.covers) expect(c.notice).toMatch(/copyright|public domain/i);
		}
	});
});
