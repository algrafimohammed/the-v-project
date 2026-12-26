import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { editDistance } from './search';
import { computeVenn, senseTags, tagsInUse } from './venn';
import { indexRecords } from './db/records';
import { mergeRows, prepare, queryKeys, search, searchConcepts, type Db } from './db/queries';
import { compactKey } from './normalize';
import type { SearchRow } from './db/protocol';
import type { Manifest } from './types';

// The databases the pipeline built (python -m wordpipe build), read as the app reads them.
const SNAP = '../build/snapshots';
const SITE = '../build/site';
const LANGS = ['ar', 'en', 'it', 'fa'];
const dbs: Db[] = [];

beforeAll(async () => {
	if (!existsSync(`${SNAP}/en-full.sqlite`)) throw new Error('Run `python -m wordpipe build` in pipeline/ first.');
	const sqlite3 = await sqlite3InitModule();
	for (const l of LANGS) {
		const file = `/${l}.sqlite`;
		sqlite3.capi.sqlite3_js_posix_create_file(file, new Uint8Array(readFileSync(`${SNAP}/${l}-full.sqlite`)));
		dbs.push(prepare(new sqlite3.oo1.DB(file, 'r') as unknown as Db));
	}
});

const find = (q: string, limit = 8) => mergeRows(dbs.flatMap((d) => search(d, queryKeys(compactKey(q)), limit)) as SearchRow[], limit);
const top = (q: string) => find(q)[0]?.id;

describe('search (on-device database)', () => {
	it('finds Arabic with or without diacritics, hamza and the article', () => {
		expect(top('عين')).toBe('ar:عين');
		expect(top('عَيْن')).toBe('ar:عين');
		expect(top('العين')).toBe('ar:عين');
		expect(top('ارض')).toBe('ar:أرض');
		expect(find('مدرسه').slice(0, 3).map((h) => h.id)).toEqual(expect.arrayContaining(['ar:مدرسة', 'fa:مدرسه']));
	});
	it('finds inflected forms and transliterations', () => {
		expect(top('eyes')).toBe('en:eye');
		expect(top('عيون')).toBe('ar:عين');
		expect(find('ayn').map((h) => h.id)).toContain('ar:عين');
		expect(top('occhi')).toBe('it:occhio');
	});
	it('treats Persian and Arabic yeh/kaf the same and ignores half-spaces', () => {
		expect(top('كليد')).toBe('fa:کلید');
		expect(find('بازی‌کردن').map((h) => h.id)).toContain('fa:بازی کردن');
	});
	it('folds Italian accents', () => {
		expect(find('citta').map((h) => h.id)).toEqual(find('città').map((h) => h.id));
	});
	it('offers a typo match only when nothing matches exactly', () => {
		const hits = find('heaart');
		expect(hits.map((h) => h.id)).toContain('en:heart');
		expect(hits.every((h) => h.fuzzy)).toBe(true);
		expect(find('heart').every((h) => !h.fuzzy)).toBe(true);
	});
	it('finds words beyond the prototype', () => {
		expect(top('eyeball')).toBe('en:eyeball');
		expect(top('ciliegia')).toBe('it:ciliegia');
	});
	it('returns nothing for empty or punctuation-only queries', () => {
		expect(find('  ')).toEqual([]);
		expect(find('؟!')).toEqual([]);
	});
	it('finds meanings by a word whose accent is a mark of its own', () => {
		const en = dbs[LANGS.indexOf('en')];
		const whole = Object.keys(searchConcepts(en, 'fiancé', 20));
		expect(whole.length).toBeGreaterThan(0);
		expect(Object.keys(searchConcepts(en, 'fiance\u0301', 20))).toEqual(whole);
		// One that has no single letter for it.
		expect(Object.keys(searchConcepts(en, 'fian\u0327\u0302ce\u0301', 20))).toEqual(whole);
	});
	it('edit distance', () => {
		expect(editDistance('kitten', 'sitten')).toBe(1);
		expect(editDistance('abc', 'abcde')).toBe(2);
	});
});

describe('computeVenn', () => {
	const data = indexRecords(JSON.parse(readFileSync(`${SITE}/featured.json`, 'utf8')), JSON.parse(readFileSync(`${SITE}/tags.json`, 'utf8')), JSON.parse(readFileSync(`${SITE}/manifest.json`, 'utf8')) as Manifest);
	const byId = (id: string) => data.entries.get(id)!;
	it('splits meanings into three regions in rank order', () => {
		const v = computeVenn(byId('ar:عين'), byId('en:eye'));
		expect(v.both.map((x) => x.concept)[0]).toBe('eye_organ');
		expect(v.onlyA.map((x) => x.concept)).toContain('water_spring');
		const total = v.onlyA.length + v.both.length + v.onlyB.length + v.both.length;
		expect(total).toBe(byId('ar:عين').senses.length + byId('en:eye').senses.length);
	});
	it('is symmetric when the words are swapped', () => {
		const ab = computeVenn(byId('it:tempo'), byId('ar:وقت'));
		const ba = computeVenn(byId('ar:وقت'), byId('it:tempo'));
		expect(ab.onlyA).toEqual(ba.onlyB);
		expect(ab.both.map((x) => x.concept).sort()).toEqual(ba.both.map((x) => x.concept).sort());
	});
	it('hides tagged meanings per side before comparing', () => {
		const a = byId('ar:عين');
		const tags = tagsInUse(a);
		expect(tags).not.toContain('region:msa');
		const hidden = new Set(tags);
		const v = computeVenn(a, byId('en:eye'), hidden);
		expect(v.hiddenA).toBeGreaterThan(0);
		const shown = [...v.onlyA.map((x) => x.sense), ...v.both.map((x) => x.a)];
		expect(shown.length + v.hiddenA).toBe(a.senses.length);
		expect(shown.every((s) => !senseTags(s).some((t) => hidden.has(t)))).toBe(true);
	});
});
