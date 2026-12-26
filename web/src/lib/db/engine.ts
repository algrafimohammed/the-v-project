/// <reference lib="webworker" />
/**
 * SQLite (WASM) over the languages' databases, for the one tab that has them open (worker.ts decides
 * which). They are kept in the origin private file system through the opfs-sahpool VFS, which needs no
 * special server headers but lets only one page at a time have the files. Where it can't start, a
 * language's core pack is kept in memory instead and the rest comes from the small per-word files.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
// The package doesn't name this file for others to import, so it is given by its place.
import wasmUrl from '../../../node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm?url';
import { FILES_AT, POOL, type Installed, type Kind, type News, type State } from './protocol';
import { part } from './part';
import { conceptIds, concepts, entries, prepare, search, searchConcepts } from './queries';

type Sqlite3 = Awaited<ReturnType<typeof sqlite3InitModule>>;
type DB = InstanceType<Sqlite3['oo1']['DB']>;
type Pool = Awaited<ReturnType<Sqlite3['installOpfsSAHPoolVfs']>>;
type Part = { name: string; bytes: number };

let sqlite3: Sqlite3 | null = null;
let pool: Pool | null = null;
const open = new Map<string, { db: DB; kind: Kind; version: string; file: string }>();
/** Files being downloaded into: listed by the pool, but not databases yet. */
const importing = new Set<string>();
/** Told of downloads and changes, for every tab. */
let tell: (news: News) => void = () => {};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let code: Promise<WebAssembly.Module> | null = null;
/**
 * Reads SQLite's code without starting it. A tab that may have to take over does this while it can: when
 * the time comes there may be no connection, and the browser needn't have kept the file.
 */
export function ready(): Promise<WebAssembly.Module> {
	code ??= fetch(wasmUrl)
		.then((r) => {
			if (!r.ok) throw new Error(`SQLite: HTTP ${r.status}`);
			return r.arrayBuffer();
		})
		.then((b) => WebAssembly.compile(b));
	code.catch(() => (code = null));
	return code;
}

export async function start(onnews: (news: News) => void) {
	tell = onnews;
	if (sqlite3) return;
	const module = await ready();
	sqlite3 = await new Promise<Sqlite3>((resolve, reject) => {
		const instantiateWasm = (imports: WebAssembly.Imports, done: (i: WebAssembly.Instance) => void) => {
			WebAssembly.instantiate(module, imports).then(done, reject);
			return {};
		};
		// (The option is in the library, not in its types.)
		(sqlite3InitModule as (o: object) => ReturnType<typeof sqlite3InitModule>)({ instantiateWasm }).then(resolve, reject);
	});
}

/**
 * Whether the files are free to open, by opening and closing one. Asking the VFS itself each time would
 * register it again and write an error to the console. Throws where the browser can't keep files at all.
 */
async function filesFree(): Promise<boolean> {
	let dir = await navigator.storage.getDirectory();
	try {
		for (const name of FILES_AT) dir = await dir.getDirectoryHandle(name);
	} catch (e) {
		if ((e as DOMException).name === 'NotFoundError') return true;
		throw e;
	}
	for await (const h of (dir as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
		if (h.kind !== 'file') continue;
		try {
			(await (h as FileSystemFileHandle).createSyncAccessHandle()).close();
			return true;
		} catch {
			return false;
		}
	}
	return true;
}

/**
 * Opens the files, waiting up to `patience` for another page to let go of them: one that has just
 * closed may take a moment, and a tab with an older version of the app keeps them until it closes.
 * "never" means that this browser can't keep them.
 */
export async function openFiles(patience: number): Promise<'open' | 'busy' | 'never'> {
	if (pool) return 'open';
	const until = Date.now() + patience;
	for (let wait = 25; ; wait = Math.min(wait * 2, 400)) {
		try {
			if (await filesFree()) {
				// (forceReinitIfPreviouslyFailed is in the library, not yet in its types.)
				const options = { name: POOL, initialCapacity: 12, forceReinitIfPreviouslyFailed: true };
				const p = await sqlite3!.installOpfsSAHPoolVfs(options);
				await p.reserveMinimumCapacity(16);
				// What was only in memory until now gives way to what is on the device.
				closeAll();
				pool = p;
			}
		} catch (e) {
			const text = e instanceof Error ? e.message : String(e);
			if (/Missing required OPFS/.test(text) || typeof navigator.storage?.getDirectory !== 'function') return 'never';
		}
		if (pool) {
			// The databases too, before anyone is answered: a search that waited for this may be next.
			installed();
			return 'open';
		}
		if (Date.now() + wait > until) return 'busy';
		await sleep(wait);
	}
}

export function closeAll() {
	for (const o of open.values()) o.db.close();
	open.clear();
}

export const state = (): State => ({ opfs: !!pool, installed: installed() });

/** How many different meanings the open dictionaries hold; worked out once for each set of them. */
let counted: { key: string; n: number } | null = null;
function countConcepts(): number {
	const key = [...open].map(([lang, o]) => `${lang}:${o.kind}:${o.version}`).join();
	if (counted?.key !== key) {
		const all = new Set<string>();
		for (const { db } of open.values()) for (const id of conceptIds(db)) all.add(id);
		counted = { key, n: all.size };
	}
	return counted.n;
}

/** Throws when the database holds another version, or isn't whole. */
function checkVersion(db: DB, version: string) {
	const meta: Record<string, string> = {};
	for (const r of db.selectArrays('SELECT k, v FROM meta') as [string, string][]) meta[r[0]] = r[1];
	if (meta.version !== version && meta.of !== version) throw new Error(`expected version ${version}, got ${meta.version}`);
}

/** Opens one of the pool's files and checks it: a download cut short leaves a file SQLite calls malformed. */
function openFile(file: string, version: string): DB {
	const db = prepare(new pool!.OpfsSAHPoolDb(file) as unknown as DB);
	try {
		checkVersion(db, version);
		return db;
	} catch (e) {
		db.close();
		throw e;
	}
}

function parseName(file: string): { lang: string; kind: Kind; version: string } | null {
	const m = /^\/([a-z]{2})-(core|full)-([0-9a-f]+)\.db$/.exec(file);
	return m ? { lang: m[1], kind: m[2] as Kind, version: m[3] } : null;
}

/** What is on the device, opening the best database of each language (full before core). */
function installed(): Installed {
	const out: Installed = {};
	if (!pool) {
		for (const [lang, o] of open) out[lang] = [{ kind: o.kind, version: o.version, memory: true }];
		return out;
	}
	const files = pool
		.getFileNames()
		.filter((f) => !importing.has(f))
		.map((f) => ({ f, p: parseName(f) }))
		.filter((x) => x.p);
	for (const { f, p } of files) (out[p!.lang] ??= []).push({ kind: p!.kind, version: p!.version, file: f });
	for (const [lang, list] of Object.entries(out)) {
		list.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'full' ? -1 : 1));
		while (list.length) {
			const best = list[0];
			const cur = open.get(lang);
			if (cur?.file === best.file) break;
			try {
				const db = openFile(best.file!, best.version);
				cur?.db.close();
				open.set(lang, { db, kind: best.kind, version: best.version, file: best.file! });
				break;
			} catch {
				// Not a whole database: it goes, and the next best one serves.
				pool.unlink(best.file!);
				list.shift();
			}
		}
		if (!list.length) delete out[lang];
	}
	return out;
}

/** The parts as one stream of the database's bytes, unpacked unless the server already did. */
async function bytes(base: string, parts: Part[], progress: (n: number) => void) {
	let loaded = 0;
	async function* all() {
		for (const p of parts)
			for await (const value of part(base + p.name, p.bytes, loaded > 0)) {
				loaded += value.byteLength;
				progress(loaded);
				yield value;
			}
	}
	const source = all();
	// Read as fast as it is unpacked and written, no faster: the rest needn't wait in memory.
	const raw = new ReadableStream<Uint8Array>({
		async pull(ctrl) {
			const { done, value } = await source.next();
			if (done) ctrl.close();
			else ctrl.enqueue(value);
		}
	});
	const reader = raw.getReader();
	const first = await reader.read();
	if (first.done) throw new Error('empty download');
	const gz = first.value[0] === 0x1f && first.value[1] === 0x8b;
	const rest = new ReadableStream<Uint8Array>({
		start(ctrl) {
			ctrl.enqueue(first.value);
		},
		async pull(ctrl) {
			const { done, value } = await reader.read();
			if (done) ctrl.close();
			else ctrl.enqueue(value);
		}
	});
	return gz ? rest.pipeThrough(new DecompressionStream('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>) : rest;
}

/** The smallest bytes the pool accepts as a database (its header and one 512-byte page). */
function placeholder(): Uint8Array {
	const b = new Uint8Array(512);
	b.set(new TextEncoder().encode('SQLite format 3\0'));
	b[16] = 2; // page size 512
	b[17] = 0;
	return b;
}

/** A database held in memory, given back when it is closed. */
function inMemory(data: Uint8Array): DB {
	const { capi, wasm, oo1 } = sqlite3!;
	const p = wasm.allocFromTypedArray(data);
	const db = new oo1.DB();
	const flags = capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_READONLY;
	db.checkRc(capi.sqlite3_deserialize(db.pointer!, 'main', p, data.byteLength, data.byteLength, flags));
	return db;
}

/** Downloads running now: tabs that ask for the same one share it. */
const installs = new Map<string, Promise<Installed>>();
interface InstallArgs {
	lang: string;
	kind: Kind;
	base: string;
	parts: Part[];
	version: string;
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

async function download({ lang, kind, base, parts, version }: InstallArgs): Promise<Installed> {
	// Already here: never download it again over itself (the same file name would be overwritten).
	const have = open.get(lang);
	if (have && have.version === version && (have.kind === kind || have.kind === 'full')) return installed();
	const into = pool;
	const total = parts.reduce((a, p) => a + p.bytes, 0);
	let last = 0;
	const stream = await bytes(base, parts, (n) => {
		const now = Date.now();
		if (now - last > 150 || n === total) {
			last = now;
			tell({ type: 'progress', lang, kind, loaded: n, total });
		}
	});
	const reader = stream.getReader();
	if (into) {
		const file = `/${lang}-${kind}-${version}.db`;
		// The pool picks a free file slot for a chunked import only when it finishes, so two
		// downloads at once would write into the same slot. Claiming the slot first, with a
		// placeholder imported in one synchronous step, gives each download its own.
		importing.add(file);
		try {
			into.importDb(file, placeholder());
			await into.importDb(file, async () => {
				const { done, value } = await reader.read();
				return done ? undefined : value;
			});
		} catch (e) {
			into.unlink(file);
			throw e;
		} finally {
			importing.delete(file);
		}
		let db: DB;
		try {
			db = openFile(file, version);
		} catch (e) {
			into.unlink(file);
			throw new Error(`${lang} ${kind}: ${e instanceof Error ? e.message : e}`);
		}
		const cur = open.get(lang);
		// A full database replaces everything older; a core pack never replaces a full database.
		if (!cur || kind === 'full' || cur.kind === 'core') {
			cur?.db.close();
			open.set(lang, { db, kind, version, file });
		} else db.close();
		for (const f of into.getFileNames()) {
			const p = parseName(f);
			if (!p || p.lang !== lang || f === file || importing.has(f)) continue;
			if (kind === 'full' || (p.kind === 'core' && p.version !== version)) {
				if (open.get(lang)?.file === f) continue;
				into.unlink(f);
			}
		}
	} else {
		const chunks: Uint8Array[] = [];
		let size = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			chunks.push(value);
			size += value.byteLength;
		}
		// The files became free in the meantime: this belongs there now.
		if (pool) return download({ lang, kind, base, parts, version });
		const all = new Uint8Array(size);
		let at = 0;
		for (const c of chunks) {
			all.set(c, at);
			at += c.byteLength;
		}
		const db = prepare(inMemory(all));
		open.get(lang)?.db.close();
		open.set(lang, { db, kind, version, file: '' });
	}
	return installed();
}

function remove(lang: string) {
	const cur = open.get(lang);
	cur?.db.close();
	open.delete(lang);
	if (pool) for (const f of pool.getFileNames()) if (parseName(f)?.lang === lang && !importing.has(f)) pool.unlink(f);
	const now = state();
	tell({ type: 'state', ...now });
	return now.installed;
}

const db = (lang: string) => open.get(lang)?.db ?? null;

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
			return entries(db(args.lang), args.ids);
		case 'concepts':
			return concepts(db(args.lang), args.ids);
		case 'search':
			return search(db(args.lang), args.queries, args.limit);
		case 'searchConcepts':
			return searchConcepts(db(args.lang), args.text, args.limit);
		case 'countConcepts':
			return countConcepts();
		default:
			throw new Error(`unknown op ${op}`);
	}
}
