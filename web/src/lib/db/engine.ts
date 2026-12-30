/// <reference lib="webworker" />
/**
 * The languages' word files (store.js), for the one tab that answers for all (worker.ts decides which).
 * They are kept in the origin private file system, each written once and never changed, and a language's
 * are read into memory, still packed, when something of it is asked for. Where the browser can't keep
 * files, a language's common words are in memory alone and the rest comes from the small per-word files.
 *
 * A device that has databases from an older version of the app goes on reading them (legacy.ts), until the
 * word files that replace them are down.
 */
import { FILES_AT, WORDS_AT, type FileInfo, type Installed, type Kind, type News, type State } from './protocol';
import { countMeanings, Lookup } from './lookup';
import { part } from './part';
import { Meanings, Pack, whole, Words } from './store.js';

type Legacy = typeof import('./legacy');
type Reader = NonNullable<ReturnType<Legacy['reader']>>;
/** A language's words as they can be read, and what they are. */
interface Language {
	kind: Kind;
	version: string;
	/** The word file, and the files of shared meanings it needs. */
	files: string[];
	reads?: Promise<Lookup | null>;
}

let dir: FileSystemDirectoryHandle | null = null;
/** Told of downloads and changes, for every tab. */
let tell: (news: News) => void = () => {};
/** The word files that are here, whole. */
const files = new Set<string>();
/** Those that are only in memory. */
const held = new Map<string, Uint8Array>();
const languages = new Map<string, Language>();
/** The files of shared meanings that are open: languages read the same one. */
const shared = new Map<string, Promise<Meanings>>();

let legacy: Legacy | null = null;
let code: Promise<Legacy> | null = null;
/** The languages in databases of an older version of the app. */
let old: Installed = {};

/** "<language>-<core or full>-<version>", and for a whole language which files of shared meanings it needs; or one of those. */
const NAME = /^([a-z]{2})-(core|full)-([0-9a-f]+)((?:-[a-z]{2}\.[0-9a-f]+)*)$/;
const SHARED = /^[a-z]{2}\.[0-9a-f]+$/;
const parse = (name: string) => {
	const m = NAME.exec(name);
	return m && { lang: m[1], kind: m[2] as Kind, version: m[3], files: [name, ...m[4].split('-').slice(1)] };
};

async function folder(path: string[], create = false): Promise<FileSystemDirectoryHandle | null> {
	let at = await navigator.storage.getDirectory();
	try {
		for (const name of path) at = await at.getDirectoryHandle(name, { create });
		return at;
	} catch (e) {
		if ((e as DOMException).name === 'NotFoundError') return null;
		throw e;
	}
}
const inside = (d: FileSystemDirectoryHandle) => (d as unknown as { values(): AsyncIterable<FileSystemHandle> }).values();

/** Whether an older version of the app left databases here. The first bytes of each of its files say which it is, if any. */
async function hasOld(): Promise<boolean> {
	const at = await folder(FILES_AT).catch(() => null);
	if (!at) return false;
	try {
		for await (const h of inside(at)) {
			if (h.kind !== 'file') continue;
			if (/^\/[a-z]{2}-(?:core|full)-/.test(await (await (h as FileSystemFileHandle).getFile()).slice(0, 64).text())) return true;
		}
	} catch {
		// Another page has them open.
		return true;
	}
	return false;
}

/**
 * Reads the code that opens an older version's databases, where there are some. A tab that may have to take
 * over does this while it can: when the time comes there may be no connection.
 */
export async function ready(): Promise<void> {
	if (!(await hasOld().catch(() => false))) return;
	code ??= import('./legacy').then(async (l) => (await l.ready(), l));
	code.catch(() => (code = null));
	await code;
}

export async function start(onnews: (news: News) => void) {
	tell = onnews;
}

/** Looks at what is on the device. A file cut short by a crash goes. */
async function look(at: FileSystemDirectoryHandle) {
	const all: FileSystemFileHandle[] = [];
	for await (const h of inside(at)) if (h.kind === 'file') all.push(h as FileSystemFileHandle);
	await Promise.all(
		all.map(async (h) => {
			const f = await h.getFile();
			if ((NAME.test(h.name) || SHARED.test(h.name)) && whole(new Uint8Array(await f.slice(0, 16).arrayBuffer()), f.size)) files.add(h.name);
			else await at.removeEntry(h.name).catch(() => {});
		})
	);
	choose();
}

/** The best file of each language: a whole one before the common words, if the meanings it needs are here. */
function choose() {
	for (const name of files) {
		const p = parse(name);
		if (!p || !p.files.every((f) => files.has(f))) continue;
		const cur = languages.get(p.lang);
		if (!cur || (p.kind === 'full' && cur.kind === 'core')) languages.set(p.lang, p);
	}
}

/**
 * Finds the files. An older version's databases can be in use by a tab that still runs it: they are waited
 * for up to `patience`, and so is the code that reads them; then "busy" says that they may be had later. "never" means that
 * this browser can't keep files.
 */
export async function openFiles(patience: number): Promise<'open' | 'busy' | 'never'> {
	if (!dir) {
		try {
			dir = await folder([WORDS_AT], true);
			// What was only in memory until now gives way to what is on the device.
			closeAll();
			await look(dir!);
		} catch {
			dir = null;
			return 'never';
		}
	}
	if (legacy || !(await hasOld())) {
		if (!legacy) void clear();
		return 'open';
	}
	code ??= import('./legacy').then(async (l) => (await l.ready(), l));
	// The code may be long in coming, or not come (a bad connection, and it wasn't kept): the word files that are
	// here open without it, and it is tried again.
	const l = await Promise.race([code.catch(() => ((code = null), null)), new Promise<null>((r) => setTimeout(r, patience, null))]);
	if (!l) return 'busy';
	const got = await l.openFiles(patience);
	if (got !== 'open') return got === 'busy' ? 'busy' : 'open';
	legacy = l;
	old = l.installed();
	// The one that replaces it may be damaged: it is opened first, and one that can't be goes.
	for (const lang of Object.keys(old)) if (languages.get(lang)?.kind === 'full' && (await reads(lang)) && languages.get(lang)?.kind === 'full') await dropOld(lang);
	return 'open';
}

async function dropOld(lang: string) {
	const was = old[lang];
	if (!was) return;
	delete old[lang];
	try {
		await legacy?.remove(lang);
	} catch (e) {
		old[lang] = was;
		throw e;
	}
	if (Object.keys(old).length) return;
	legacy = null;
	await clear();
}
/** The older version's place goes, once nothing in it is needed. Another page may still have it open: then it stays until the next time. */
async function clear() {
	const root = await navigator.storage.getDirectory();
	await root.removeEntry(FILES_AT[0], { recursive: true }).catch(() => {});
}

export function closeAll() {
	languages.clear();
	shared.clear();
	files.clear();
	held.clear();
}

/** Whether an older version's database is still the best there is of a language. */
const byOld = (lang: string) => !!old[lang] && (!languages.has(lang) || (old[lang][0].kind === 'full' && languages.get(lang)!.kind === 'core'));

export function state(): State {
	return { opfs: !!dir, installed: installed() };
}
function installed(): Installed {
	const out: Installed = {};
	for (const [lang, l] of languages) out[lang] = [{ kind: l.kind, version: l.version, ...(held.has(l.files[0]) ? { memory: true } : { file: l.files[0] }) }];
	for (const lang of Object.keys(old)) if (byOld(lang)) out[lang] = old[lang].map((x) => ({ ...x, old: true }));
	out[SHARED_KEY] = [...files].filter((f) => SHARED.test(f)).map((file) => ({ kind: 'full', version: file, file }));
	return out;
}
const SHARED_KEY = 'shared';

const read = async (name: string) => held.get(name) ?? new Uint8Array(await (await (await dir!.getFileHandle(name)).getFile()).arrayBuffer());

/** The words of a language, open. A file that can't be read goes, and the language counts as not downloaded. */
function reads(lang: string): Promise<Lookup | null> {
	const l = languages.get(lang);
	if (!l) return Promise.resolve(null);
	return (l.reads ??= (async () => {
		const packs = l.files.map((name, i) => {
			if (!i) return read(name).then((b) => Pack.open(b));
			let s = shared.get(name);
			if (!s) {
				shared.set(name, (s = read(name).then(async (b) => new Meanings(await Pack.open(b)))));
				s.catch(() => shared.delete(name));
			}
			return s;
		}) as [Promise<Pack>, ...Promise<Meanings>[]];
		try {
			const [pack, ...others] = await Promise.all(packs);
			return new Lookup(new Words(pack, others));
		} catch (e) {
			console.warn(`The words of ${lang} could not be read:`, e);
			if (languages.get(lang) !== l) return reads(lang);
			languages.delete(lang);
			// Only the file that is broken goes: other languages may read the same meanings.
			const bad = (await Promise.allSettled(packs)).flatMap((x, i) => (x.status === 'rejected' ? [l.files[i]] : []));
			await Promise.all((bad.length ? bad : l.files.slice(0, 1)).map(drop));
			// One that needs it and hasn't read it yet can't any more: its common words may be here.
			for (const [other, o] of languages) if (!o.reads && !o.files.every((f) => files.has(f))) languages.delete(other);
			choose();
			tell({ type: 'state', ...state() });
			return reads(lang);
		}
	})());
}
async function reader(lang: string): Promise<Reader | Lookup | null> {
	return (byOld(lang) && legacy?.reader(lang)) || (await reads(lang));
}

async function drop(name: string) {
	files.delete(name);
	held.delete(name);
	shared.delete(name);
	await dir?.removeEntry(name).catch(() => {});
}

/**
 * Writes a file the way Chrome counts right: what goes through an access handle it forgets when it is closed, and
 * once such a file is removed it takes the site to use 4 GB. False where the browser hasn't got this way, or refuses it.
 */
async function putWhole(h: FileSystemFileHandle, bytes: Uint8Array): Promise<boolean> {
	if (!h.createWritable) return false;
	try {
		const to = await h.createWritable();
		await to.write(bytes as Uint8Array<ArrayBuffer>);
		await to.close();
		return true;
	} catch (e) {
		if ((e as DOMException).name === 'QuotaExceededError') throw e;
		return false;
	}
}

/**
 * Writes a file so that it counts only once all of it is there: the browser puts it in place when it is
 * closed, or, where it can't (Safari before 26), the first bytes, which say what it is, come last.
 */
async function keep(name: string, bytes: Uint8Array) {
	if (!dir) {
		held.set(name, bytes);
		files.add(name);
		return;
	}
	const h = await dir.getFileHandle(name, { create: true });
	try {
		if (!(await putWhole(h, bytes))) {
			const to = await h.createSyncAccessHandle();
			try {
				to.truncate(0);
				if (to.write(bytes.subarray(16), { at: 16 }) !== bytes.length - 16) throw new Error('no room on the device');
				to.flush();
				to.write(bytes.subarray(0, 16), { at: 0 });
				to.flush();
			} finally {
				to.close();
			}
		}
	} catch (e) {
		await drop(name);
		throw e;
	}
	files.add(name);
}

/** Downloads running now: tabs that ask for the same one share it. */
const installs = new Map<string, Promise<Installed>>();
interface InstallArgs {
	lang: string;
	kind: Kind;
	version: string;
	/** The language's file first, then the shared meanings it needs. */
	files: FileInfo[];
}
function install(a: InstallArgs): Promise<Installed> {
	const key = `${a.lang}:${a.kind}:${a.version}`;
	let job = installs.get(key);
	if (!job) {
		job = download(a).finally(() => {
			installs.delete(key);
			tell({ type: 'done', lang: a.lang, kind: a.kind });
			tell({ type: 'state', ...state() });
		});
		installs.set(key, job);
	}
	return job;
}

/** Shared meanings two languages need are downloaded once, also when both are asked for at the same time. */
const coming = new Map<string, Promise<void>>();

async function download({ lang, kind, version, files: wanted }: InstallArgs): Promise<Installed> {
	// Already here: never download it again.
	const have = languages.get(lang);
	if (have && have.version === version && (have.kind === kind || have.kind === 'full')) return installed();
	const needed = wanted.filter((f) => !files.has(f.name));
	const total = needed.reduce((a, f) => a + f.parts.reduce((b, p) => b + p.bytes, 0), 0);
	const loaded = new Map<string, number>();
	let last = 0;
	const progress = (name: string, n: number) => {
		loaded.set(name, n);
		const all = [...loaded.values()].reduce((a, b) => a + b, 0);
		const now = Date.now();
		if (now - last > 150 || all === total) {
			last = now;
			tell({ type: 'progress', lang, kind, loaded: all, total });
		}
	};
	for (const f of needed) {
		// Another language's download may have brought it meanwhile: writing it again would take it from under whoever reads it.
		if (files.has(f.name)) {
			progress(f.name, f.parts.reduce((a, p) => a + p.bytes, 0));
			continue;
		}
		let job = coming.get(f.name);
		if (!job) {
			job = fetchAll(f, (n) => progress(f.name, n))
				.then((bytes) => keep(f.name, bytes))
				.finally(() => coming.delete(f.name));
			coming.set(f.name, job);
		}
		await job;
		progress(f.name, f.parts.reduce((a, p) => a + p.bytes, 0));
	}
	const names = wanted.map((f) => f.name);
	const cur = languages.get(lang);
	// A whole language replaces everything older; the common words never replace a whole one.
	if (!cur || kind === 'full' || cur.kind === 'core') {
		const l: Language = { kind, version, files: names };
		languages.set(lang, l);
		// It is in use once it can be read.
		if (!(await reads(lang)) || languages.get(lang) !== l) throw new Error(`${lang} ${kind}: not a whole word file`);
	}
	if (old[lang] && (kind === 'full' || old[lang][0].kind === 'core')) await dropOld(lang);
	for (const name of [...files]) {
		const p = parse(name);
		if (p?.lang === lang && !names.includes(name) && (kind === 'full' || p.kind === 'core')) await drop(name);
	}
	await tidy();
	return installed();
}

/** Shared meanings that no language here needs go. */
async function tidy() {
	const used = new Set([...files].flatMap((f) => parse(f)?.files ?? []));
	for (const f of [...files]) if (SHARED.test(f) && !used.has(f) && !coming.size) await drop(f);
}

/** A download's bytes, all of them. */
async function fetchAll(f: FileInfo, progress: (n: number) => void): Promise<Uint8Array> {
	const size = f.parts.reduce((a, p) => a + p.bytes, 0);
	const all = new Uint8Array(size);
	let at = 0;
	for (const p of f.parts)
		for await (const value of part(f.base + p.name, p.bytes, at > 0)) {
			if (at + value.byteLength > size) throw new Error(`${p.name}: more than there should be`);
			all.set(value, at);
			progress((at += value.byteLength));
		}
	if (!whole(all, at)) throw new Error(`${f.name}: not a whole word file`);
	return all;
}

async function remove(lang: string) {
	languages.delete(lang);
	await dropOld(lang);
	for (const name of [...files]) if (parse(name)?.lang === lang) await drop(name);
	await tidy();
	const now = state();
	tell({ type: 'state', ...now });
	return now.installed;
}

/** How many different meanings the languages here have; worked out once for each set of them. */
let counted: { key: string; n: Promise<number> } | null = null;
function countConcepts(): Promise<number> {
	const key = JSON.stringify(installed());
	if (counted?.key !== key)
		counted = {
			key,
			n: (async () => {
				const all = await Promise.all(Object.keys(installed()).filter((l) => l !== SHARED_KEY).map(reader));
				const now = all.filter((r): r is Lookup => r instanceof Lookup);
				const before = all.filter((r): r is Reader => !!r && !(r instanceof Lookup));
				return before.length ? new Set([...now, ...before].flatMap((r) => r.conceptIds())).size : countMeanings(now);
			})()
		};
	return counted.n;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function run(op: string, args: any): Promise<unknown> {
	switch (op) {
		case 'init':
			return state();
		case 'install':
			return install(args as InstallArgs);
		case 'remove':
			return remove(args.lang);
		case 'entries':
			return (await reader(args.lang))?.entries(args.ids) ?? {};
		case 'concepts':
			return (await reader(args.lang))?.concepts(args.ids) ?? { c: {}, q: {} };
		case 'search':
			return (await reader(args.lang))?.search(args.queries, args.limit, args.off) ?? [];
		case 'searchConcepts':
			return (await reader(args.lang))?.searchConcepts(args.text, args.limit) ?? {};
		case 'warm': {
			const r = await reader(args.lang);
			if (r instanceof Lookup) for (const _ of r.warm()) await new Promise((next) => setTimeout(next));
			return null;
		}
		case 'countConcepts':
			return countConcepts();
		default:
			throw new Error(`unknown op ${op}`);
	}
}
