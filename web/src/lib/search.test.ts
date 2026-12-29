import { beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { computeVenn, senseTags, tagsInUse } from './venn';
import { indexRecords } from './db/records';
import { countMeanings, Lookup } from './db/lookup';
import { conceptIds, concepts, entries, forgiven, mergeRows, mistakes, prepare, queryKeys, search, searchConcepts, type Db } from './db/queries';
import { Meanings, Pack, Words } from './db/store.js';
import { compactKey } from './normalize';
import type { SearchRow } from './db/protocol';
import type { Lang } from './i18n';
import type { Manifest } from './types';

// The word files the pipeline built (python -m wordpipe build), read as the app reads them; and the same words
// in databases, which the app had before and which say what a search must find.
const DATA = 'static/data';
const SNAP = '../build/snapshots';
const SITE = '../build/site';
const LANGS = ['ar', 'en', 'it', 'fa'];
const dbs: Db[] = [];
const files: Lookup[] = [];
const cores: Lookup[] = [];
let manifest: Manifest;

const openPack = (at: string, parts: { name: string }[]) => Pack.open(new Uint8Array(Buffer.concat(parts.map((p) => readFileSync(`${DATA}/${at}/${p.name}`)))));

beforeAll(async () => {
	if (!existsSync(`${SNAP}/en-full.sqlite`)) throw new Error('Run `python -m wordpipe build` in pipeline/ first.');
	const sqlite3 = await sqlite3InitModule();
	for (const l of LANGS) {
		const file = `/${l}.sqlite`;
		sqlite3.capi.sqlite3_js_posix_create_file(file, new Uint8Array(readFileSync(`${SNAP}/${l}-full.sqlite`)));
		dbs.push(prepare(new sqlite3.oo1.DB(file, 'r') as unknown as Db));
	}
	manifest = JSON.parse(readFileSync(`${DATA}/manifest.json`, 'utf8')) as Manifest;
	const open = openPack;
	const shared = new Map<string, Meanings>();
	for (const [name, f] of Object.entries(manifest.concepts.shared)) shared.set(name, new Meanings(await open(`concepts/${manifest.concepts.version}`, f.parts)));
	for (const l of LANGS as Lang[]) {
		const f = manifest.languages[l];
		files.push(new Lookup(new Words(await open(`${l}/${f.version}`, f.full.parts), f.full.needs.map((n) => shared.get(n)!))));
		cores.push(new Lookup(new Words(await open(`${l}/${f.version}`, f.core.parts))));
	}
});

const find = (q: string, limit = 8) => mergeRows(files.flatMap((d) => d.search(queryKeys(compactKey(q)), limit)) as SearchRow[], limit);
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
		const en = files[LANGS.indexOf('en')];
		const whole = Object.keys(en.searchConcepts('fiancé', 20));
		expect(whole.length).toBeGreaterThan(0);
		expect(Object.keys(en.searchConcepts('fiance\u0301', 20))).toEqual(whole);
		// One that has no single letter for it.
		expect(Object.keys(en.searchConcepts('fian\u0327\u0302ce\u0301', 20))).toEqual(whole);
	});
	it('counts typing mistakes, a swap as one', () => {
		expect(mistakes('kitten', 'sitten', 2)).toBe(1);
		expect(mistakes('abc', 'abcde', 2)).toBe(2);
		expect(mistakes('freind', 'friend', 2)).toBe(1);
		expect(mistakes('beutifull', 'beautiful', 2)).toBe(2);
		expect(mistakes('same', 'same', 2)).toBe(0);
		expect(mistakes('abcdef', 'ghijkl', 2)).toBe(3);
		expect(mistakes('abcdef', 'a', 2)).toBe(3);
	});
	it('forgives a mistake in any letter, the first too, and two in a longer word', () => {
		for (const [typed, meant] of [
			['freind', 'en:friend'],
			['gadren', 'en:garden'],
			['bpple', 'en:apple'],
			['recieve', 'en:receive'],
			['beutifull', 'en:beautiful'],
			['tommorow', 'en:tomorrow'],
			['restaraunt', 'en:restaurant'],
			['maintainance', 'en:maintenance'],
			['pomerigio', 'it:pomeriggio'],
			['مستتشفى', 'ar:مستشفى'],
			['دانشگا', 'fa:دانشگاه'],
			// Persian as Tajik writes it, and a letter of another alphabet in between.
			['китаб', 'fa:کتاب'],
			['دانشگaه', 'fa:دانشگاه']
		])
			expect(find(typed)[0]?.id, typed).toBe(meant);
	});
	it('forgives one mistake, not two, in a word of up to five letters', () => {
		expect([2, 3, 5, 6].map(forgiven)).toEqual([0, 1, 1, 2]);
		const en = dbs[LANGS.indexOf('en')];
		expect(search(en, ['haert'], 8, 1).map((r) => r.id)).toContain('en:heart');
		expect(search(en, ['hzzrt'], 8, 2)).toEqual([]);
	});
	it('puts fewer mistakes first, and guesses only what was asked for', () => {
		const en = dbs[LANGS.indexOf('en')];
		expect(search(en, ['gadren'], 8, 0)).toEqual([]);
		const one = search(en, ['gadren'], 8, 1);
		expect(one.every((r) => r.fuzzy && r.score === 20)).toBe(true);
		expect(search(en, ['gadren'], 8, 2).every((r) => r.score === 10)).toBe(true);
		// The closest guesses hide the others.
		expect(search(en, ['gadren'], 8).map((r) => r.id)).toEqual(one.map((r) => r.id));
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

describe('the word files beside the databases', () => {
	/** The same picks on every run. */
	const picker = (seed: number) => (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff), seed % n);

	it.each(LANGS)('have every word and every meaning as it was (%s)', (l) => {
		const [db, file] = [dbs[LANGS.indexOf(l)], files[LANGS.indexOf(l)]];
		const words = db.selectArrays('SELECT id, j, pop FROM entries ORDER BY n') as [string, string, number][];
		expect(file.words.n).toBe(words.length);
		let wrong = 0;
		words.forEach(([id, j, pop], n) => {
			const w = file.words.word(n);
			if (w.id !== id || w.j !== j || file.words.pops[n] !== pop || file.words.find(id.slice(3)) !== n) wrong++;
		});
		expect(wrong).toBe(0);
		const ids = conceptIds(db);
		expect(file.conceptIds().sort()).toEqual([...ids].sort());
		for (let i = 0; i < ids.length; i += 5000) expect(file.concepts(ids.slice(i, i + 5000))).toEqual(concepts(db, ids.slice(i, i + 5000)));
	}, 60_000);

	it.each(LANGS)('find the same words in the same order, whatever is typed (%s)', (l) => {
		const [db, file] = [dbs[LANGS.indexOf(l)], files[LANGS.indexOf(l)]];
		const keys = (db.selectArrays('SELECT k FROM keys') as [string][]).map(([k]) => k);
		const pick = picker(l.charCodeAt(0));
		const letter = () => [...keys[pick(keys.length)]][0];
		for (let i = 0; i < 250; i++) {
			let q = keys[pick(keys.length)];
			const how = pick(10);
			// Its first letters, some from inside it, or one or two mistakes.
			if (how < 5) q = q.slice(0, 1 + pick(Math.min(7, q.length)));
			else if (how < 6 && q.length > 4) q = q.slice(1 + pick(3));
			else
				for (let m = how < 8 ? 1 : 2; m && q.length > 3; m--) {
					const at = pick(q.length);
					q = q.slice(0, at) + (pick(3) ? letter() : '') + q.slice(at + pick(2));
				}
			const off = ([undefined, undefined, 0, 1, 2] as const)[pick(5)];
			const limit = [8, 12, 50][pick(3)];
			expect(file.search(queryKeys(q), limit, off), `${q} ${limit} ${off}`).toEqual(search(db, queryKeys(q), limit, off));
		}
	}, 60_000);

	it.each(LANGS)('find the same meanings in the same order (%s)', (l) => {
		const [db, file] = [dbs[LANGS.indexOf(l)], files[LANGS.indexOf(l)]];
		const said = (db.selectArrays('SELECT j FROM concepts') as [string][]).flatMap(([j]) => Object.values(JSON.parse(j)[0] as string | Record<string, string>).join('').split(/\s+/));
		const pick = picker(l.charCodeAt(1));
		for (let i = 0; i < 250; i++) {
			const at = pick(said.length);
			let q = said.slice(at, at + 1 + pick(3)).join(' ');
			if (pick(2)) q = q.slice(0, 1 + pick(q.length || 1));
			const limit = [8, 20, 60][pick(3)];
			const [a, b] = [file.searchConcepts(q, limit), searchConcepts(db, q, limit)];
			expect(Object.entries(a), q).toEqual(Object.entries(b));
		}
	}, 60_000);

	it('know a word there is not, also one with a name JavaScript has uses for', () => {
		const ids = ['constructor', '__proto__', 'zzzzq', ''].map((w) => `en:${w}`);
		expect(files[1].entries(ids)).toEqual(entries(dbs[1], ids));
		expect(files[1].concepts(['wk_000000000000', 'constructor', ''])).toEqual({ c: {}, q: {} });
	});

	it('count the meanings of several languages once', () => {
		const all = (l: string[]) => new Set(l.flatMap((x) => conceptIds(dbs[LANGS.indexOf(x)]))).size;
		expect(countMeanings(files)).toBe(all(LANGS));
		expect(countMeanings([files[0], files[3]])).toBe(all(['ar', 'fa']));
		expect(countMeanings([files[0], cores[1]])).toBe(new Set([...files[0].conceptIds(), ...cores[1].conceptIds()]).size);
	});

	it('count the meanings of languages from two versions of the words once', async () => {
		// Persian as another version of the site has it: the same words, with files of shared meanings of its own.
		const f = manifest.languages.fa;
		const own = new Meanings(await openPack(`concepts/${manifest.concepts.version}`, manifest.concepts.shared[f.full.needs[0]].parts));
		const others = files[3].words.places.slice(2) as Meanings[];
		const older = new Lookup(new Words(await openPack(`fa/${f.version}`, f.full.parts), [own, ...others]));
		expect(countMeanings([files[0], files[1], older])).toBe(countMeanings([files[0], files[1], files[3]]));
	}, 60_000);

	it('have the common words in a file of their own that needs no other', () => {
		LANGS.forEach((l, i) => {
			const core = cores[i];
			const f = manifest.languages[l as Lang];
			expect(core.words.n).toBe(f.core_entries);
			const ids = Array.from({ length: core.words.n }, (_, n) => core.words.word(n).id);
			expect(core.entries(ids)).toEqual(entries(dbs[i], ids));
			expect(core.concepts(core.conceptIds())).toEqual(concepts(dbs[i], core.conceptIds()));
		});
	}, 60_000);
});
