import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dictionary } from './dictionary.svelte';
import type { Entry } from './types';

/** The site's files, by a part of their address; a missing one answers 500. */
let site: Record<string, unknown> = {};
const asked: string[] = [];
// The parts of the store these tests set by hand: what is on the device, and the worker's answers.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const d = dictionary as any;
let answers: Record<string, (args: Record<string, unknown>) => unknown> = {};
const files = (version: string) => ({ version, kb: { count: 1 }, eb: { count: 1 }, xb: { count: 1 } });
const manifest = (version: string) => ({ languages: { en: files(version) }, concepts: { version, cb: { count: 1 } } });
const packed = (concept: string) => ({ p: 'noun', s: [[concept, 0, 'pd']] });
const record = (concept: string, gloss: string) => ({ e: packed(concept), c: { [concept]: [gloss] }, q: {} });

beforeEach(() => {
	site = {};
	asked.length = 0;
	answers = {};
	for (const k of ['entries', 'byConcept', 'complete', 'listed', 'outdated', 'unread']) d[k].clear();
	d.concepts = {};
	d.buckets.clear?.();
	d.buckets = new (d.buckets.constructor as new (n: number) => unknown)(150);
	d.askedFor.clear();
	d.missing = null;
	d.base = '';
	d.manifest = manifest('v1');
	d.works = true;
	d.langs.en = { db: 'none', version: '', memory: false, busy: null, error: '', stale: false, old: false };
	d.use = () => Promise.resolve();
	d.call = (op: string, args: Record<string, unknown>) => (answers[op] ? Promise.resolve().then(() => answers[op](args)) : Promise.reject(new Error(`no ${op}`)));
	vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
	vi.stubGlobal('fetch', async (url: string) => {
		asked.push(url);
		const key = Object.keys(site).find((k) => url.includes(k));
		return key ? new Response(JSON.stringify(site[key])) : new Response('no', { status: 500 });
	});
});
afterEach(() => vi.unstubAllGlobals());

const lastly = () => vi.waitFor(() => expect(d.reading).toBe(0));

describe('the words the app knows', () => {
	it('says when example sentences could not be read, apart from having none', async () => {
		const e = { id: 'en:eye', lang: 'en', ex: true } as Entry;
		await expect(dictionary.examples(e)).rejects.toThrow();
		site['/xb/'] = { 'en:eye': [{ id: 1, t: 'An eye.' }] };
		expect(await dictionary.examples(e)).toHaveLength(1);
		expect(await dictionary.examples({ ...e, id: 'en:other' })).toEqual([]);
	});

	it('waits no longer for a word the downloaded words have whole, nor for a meaning it no longer has', async () => {
		await dictionary.ensureEntries(['en:eye']);
		expect(dictionary.mayCome('en:eye|noun|1')).toBe(true);
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v1' };
		answers = { entries: () => ({ 'en:eye': JSON.stringify(packed('c1')) }), concepts: () => ({ c: { c1: JSON.stringify(['the organ']) }, q: {} }) };
		await dictionary.ensureEntries(['en:eye']);
		expect(d.complete.has('en:eye')).toBe(true);
		expect([dictionary.mayCome('en:eye'), dictionary.mayCome('en:eye|noun|1')]).toEqual([false, false]);
	});

	it('tells a word or a meaning that could not be read from one there is not', async () => {
		await Promise.all([dictionary.ensureEntries(['en:eye', 'en:none']), dictionary.ensureConcepts(['c9'])]);
		expect(['en:eye', 'en:none', 'c9', 'en:eye|noun|1'].map((id) => dictionary.mayCome(id))).toEqual([true, true, true, true]);
		site['/eb/'] = { 'en:eye': record('c1', 'the organ') };
		site['/cb/'] = {};
		await Promise.all([dictionary.ensureEntries(['en:eye', 'en:none']), dictionary.ensureConcepts(['c9'])]);
		expect(['en:eye', 'en:none', 'c9', 'en:eye|noun|1'].map((id) => dictionary.mayCome(id))).toEqual([false, false, false, false]);
	});

	it('finds the words of a newer version of the site when its own files are gone', async () => {
		vi.stubGlobal('fetch', async (url: string) => {
			asked.push(url);
			if (url.endsWith('/manifest.json')) return new Response(JSON.stringify(manifest('v2')));
			if (url.includes('/v1/')) return new Response('no', { status: 404 });
			const key = Object.keys(site).find((k) => url.includes(k));
			return key ? new Response(JSON.stringify(site[key])) : new Response('no', { status: 404 });
		});
		site['/kb/'] = { newword: ['en:newword'] };
		site['/eb/'] = { 'en:newword': record('c1', 'new') };
		expect((await dictionary.search('newword', ['en'])).hits.map((h) => h.entry.id)).toEqual(['en:newword']);
		expect(d.manifest.languages.en.version).toBe('v2');
		// The list was read again once for all of them, and a file that isn't in the new version either is a failure.
		const e = { id: 'en:eye', lang: 'en', ex: true } as Entry;
		await expect(dictionary.examples(e)).rejects.toThrow();
		await lastly();
		expect(asked.filter((u) => u.endsWith('/manifest.json')).length).toBeLessThanOrEqual(1);
	});

	it('downloads a language again when the version it asked for was replaced', async () => {
		const versions: unknown[] = [];
		d.manifest = { languages: { en: { ...files('v1'), core: { gzip_bytes: 1, parts: [] } } } };
		site['/manifest.json'] = { languages: { en: { ...files('v2'), core: { gzip_bytes: 1, parts: [] } } } };
		answers.install = ({ version }) => {
			versions.push(version);
			if (version === 'v1') throw new Error('core.bin: HTTP 404');
			return { en: [{ kind: 'core', version: 'v2' }] };
		};
		await dictionary.download('en', 'core');
		expect(versions).toEqual(['v1', 'v2']);
		expect([d.langs.en.version, d.langs.en.error, d.langs.en.busy]).toEqual(['v2', '', null]);
	});

	it('looks on the site too when the whole language on the device is older than the site', async () => {
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v0' };
		answers.search = () => [];
		site['/kb/'] = { newword: ['en:newword'] };
		site['/eb/'] = { 'en:newword': record('c1', 'new') };
		expect((await dictionary.search('newword', ['en'])).hits).toEqual([]);
		d.langs.en.stale = true;
		expect((await dictionary.search('newword', ['en'])).hits.map((h) => h.entry.id)).toEqual(['en:newword']);
	});

	it('looks for typing mistakes one step at a time, only when nothing fits and only while asked to', async () => {
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v1' };
		const steps: unknown[] = [];
		let found = 9;
		answers.search = ({ off }) => (steps.push(off), off === found ? [{ id: 'en:eye', score: 10, fuzzy: true, pop: 1, j: JSON.stringify(packed('c1')) }] : []);
		await dictionary.search('longword', ['en']);
		expect(steps).toEqual([0, 1, 2]);
		steps.length = 0;
		await dictionary.search('short', ['en']);
		expect(steps).toEqual([0, 1]);
		steps.length = 0;
		await dictionary.search('longword', ['en'], 8, async (mistakes) => mistakes < 2);
		expect(steps).toEqual([0, 1]);
		found = 1;
		steps.length = 0;
		expect((await dictionary.search('longword', ['en'])).hits.map((h) => h.fuzzy)).toEqual([true]);
		expect(steps).toEqual([0, 1]);
		found = 0;
		steps.length = 0;
		await dictionary.search('longword', ['en']);
		expect(steps).toEqual([0]);
	});

	it('reads a word again after its meanings could not be read', async () => {
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v1' };
		answers.entries = () => ({ 'en:eye': JSON.stringify(packed('c1')) });
		await dictionary.ensureEntries(['en:eye']);
		expect(d.entries.has('en:eye')).toBe(true);
		expect(d.complete.has('en:eye')).toBe(false);
		answers.concepts = () => ({ c: { c1: JSON.stringify(['organ']) }, q: {} });
		await dictionary.ensureEntries(['en:eye']);
		expect(d.concepts.c1.gloss.en).toBe('organ');
		expect(d.complete.has('en:eye')).toBe(true);
	});

	it('takes a word whole from the site when the device cannot read its meanings', async () => {
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v1' };
		answers.entries = () => ({ 'en:eye': JSON.stringify(packed('c1')) });
		site['/eb/'] = { 'en:eye': record('c1', 'organ') };
		await dictionary.ensureEntries(['en:eye']);
		expect(d.concepts.c1.gloss.en).toBe('organ');
	});

	it('reads the open words again when newer data comes, and a slow older answer does not undo it', async () => {
		site['/v1/eb/'] = { 'en:eye': record('c1', 'old'), 'en:head': record('c2', 'old') };
		site['/v2/eb/'] = { 'en:eye': record('c1', 'new'), 'en:head': record('c3', 'new') };
		site['manifest.json'] = manifest('v2');
		await dictionary.ensureEntries(['en:eye']);
		expect(d.concepts.c1.gloss.en).toBe('old');
		// Asked for just before the news.
		const slow = dictionary.ensureEntries(['en:head']);
		d.langs.en = { ...d.langs.en, db: 'full', version: 'v2', stale: true };
		await d.newerData();
		d.langs.en.db = 'none';
		await slow;
		await lastly();
		await vi.waitFor(() => expect(d.concepts.c1.gloss.en).toBe('new'));
		expect(d.concepts.c3.gloss.en).toBe('new');
		expect(d.entries.get('en:head').senses[0].concept).toBe('c3');
		expect(d.byConcept.get('c2') ?? []).toEqual([]);
	});
});
