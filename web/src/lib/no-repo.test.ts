import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTACT_EMAIL } from './contact';

/**
 * The app credits every source it uses, but doesn't name its own code's license or point to its
 * repository: the owner's decision of 2026-12-25. LICENSE, README and CREDITS.md in the repository
 * keep them. tests/build.spec.ts checks the built site the same way. The one exception is the address
 * people write to, which the owner chose to show (2026-12-27).
 */
const NOT_IN_THE_APP = /algrafimohammed|AGPL|Affero|open[ -]source|codice sorgente|مفتوحة? المصدر|متن[\u200c ]?باز|the repository|CREDITS\.md in/i;

function files(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
		const path = join(dir, f.name);
		if (f.isDirectory()) return path === join('static', 'data') ? [] : files(path);
		return /\.(ts|js|svelte|html|css|svg|json|webmanifest|txt)$/.test(f.name) && !/\.test\.ts$/.test(f.name) ? [path] : [];
	});
}

/** Comments never reach the browser; what is left is what people can read. */
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|\s)\/\/.*$/gm, '$1');

describe('the app keeps to itself where its code is', () => {
	it('names neither the repository nor the code license in any text or link', () => {
		const found = [...files('src'), ...files('static')].flatMap((path) => {
			const hit = NOT_IN_THE_APP.exec(withoutComments(readFileSync(path, 'utf8')).replaceAll(CONTACT_EMAIL, ''));
			return hit ? [`${path}: ${hit[0]}`] : [];
		});
		expect(found).toEqual([]);
	});
});
