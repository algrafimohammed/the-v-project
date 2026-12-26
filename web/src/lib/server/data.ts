import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { indexRecords } from '#lib/db/records.ts';
import type { WordRecord } from '#lib/db/pack.ts';
import type { Data, Manifest, WordGroup } from '#lib/types.ts';

/** Built by `python -m wordpipe build` (pipeline/wordpipe/publish.py) into build/site/. */
const SITE = resolve('..', 'build', 'site');

let cached: { built: number; data: Data; featured: Record<string, WordRecord>; groups: WordGroup[] } | null = null;

/** The prebuilt pages' words (the prototype's words for now) and the manifest, read at prerender time, and again when they were built again. */
export function serverData() {
	const built = statSync(resolve(SITE, 'manifest.json')).mtimeMs;
	if (cached?.built === built) return cached;
	const read = (name: string) => JSON.parse(readFileSync(resolve(SITE, name), 'utf8'));
	const featured = read('featured.json') as Record<string, WordRecord>;
	const manifest = read('manifest.json') as Manifest;
	const data = indexRecords(featured, read('tags.json'), manifest);
	let groups: WordGroup[] = [];
	try {
		groups = read('wordlist.json').groups;
	} catch {
		/* no word list */
	}
	cached = { built, data, featured, groups };
	return cached;
}

/** The ids of the words that have a prebuilt page. */
export const featuredIds = () => Object.keys(serverData().featured);
