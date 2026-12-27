import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** The check before the app starts, in a small copy of the repository where no Python can be found. */
describe('whether the word data is built again', () => {
	let root = '';
	const at = (path: string, minutes: number) => utimesSync(join(root, path), minutes * 60, minutes * 60);
	const put = (path: string) => {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), '');
		at(path, 1);
	};
	const rebuilds = () => {
		const r = spawnSync(process.execPath, [join(root, 'web/scripts/data-fresh.mjs')], { encoding: 'utf8', env: { PATH: '' } });
		expect(r.status).toBe(0);
		return r.stdout.includes('Word data is older than its sources');
	};
	beforeEach(() => {
		root = mkdtempSync(join(tmpdir(), 'fresh-'));
		for (const f of ['data/examples/en.jsonl', 'data/examples/fa.jsonl', 'pipeline/wordpipe/publish.py', 'web/static/data/manifest.json']) put(f);
		mkdirSync(join(root, 'web/scripts'), { recursive: true });
		cpSync('scripts/data-fresh.mjs', join(root, 'web/scripts/data-fresh.mjs'));
		for (const d of ['data/examples', 'data', 'pipeline/wordpipe']) at(d, 1);
		at('web/static/data/manifest.json', 2);
	});
	afterEach(() => rmSync(root, { recursive: true, force: true }));

	it('is not, when nothing changed since', () => expect(rebuilds()).toBe(false));
	it('is, when a file changed', () => {
		at('data/examples/en.jsonl', 3);
		expect(rebuilds()).toBe(true);
	});
	it('is, when a file was deleted', () => {
		rmSync(join(root, 'data/examples/fa.jsonl'));
		expect(rebuilds()).toBe(true);
	});
	it('goes on by the dates when its list of files can’t be read', () => {
		// A folder where the list should be: reading it fails, whoever runs this.
		mkdirSync(join(root, 'build/word-data-sources.txt'), { recursive: true });
		expect(rebuilds()).toBe(false);
		at('data/examples/en.jsonl', 3);
		expect(rebuilds()).toBe(true);
	});
	it('goes by the files’ names once it knows them: Python’s own files coming and going change nothing', () => {
		expect(rebuilds()).toBe(false);
		mkdirSync(join(root, 'pipeline/wordpipe/__pycache__'));
		expect(rebuilds()).toBe(false);
		rmSync(join(root, 'data/examples/fa.jsonl'));
		for (const d of ['data/examples', 'data']) at(d, 1);
		expect(rebuilds()).toBe(true);
	});
});
