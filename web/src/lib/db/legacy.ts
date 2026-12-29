/// <reference lib="webworker" />
/**
 * The databases that versions of the app before December 2026 kept on the device: read, until the word files
 * that take their place (engine.ts) are down, and then removed. Nothing is written to them any more.
 *
 * They are in the origin private file system, in the opfs-sahpool VFS of SQLite (WASM), which lets only one page at
 * a time have them. SQLite is loaded only where there are some.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
// The package doesn't name this file for others to import, so it is given by its place.
import wasmUrl from '../../../node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm?url';
import { FILES_AT, POOL, type Installed, type Kind } from './protocol';
import { conceptIds, concepts, entries, prepare, search, searchConcepts, type Db } from './queries';

type Sqlite3 = Awaited<ReturnType<typeof sqlite3InitModule>>;
type DB = InstanceType<Sqlite3['oo1']['DB']>;
type Pool = Awaited<ReturnType<Sqlite3['installOpfsSAHPoolVfs']>>;

let sqlite3: Sqlite3 | null = null;
let pool: Pool | null = null;
const open = new Map<string, { db: DB; kind: Kind; version: string; file: string }>();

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

async function start() {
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
export async function free(): Promise<boolean> {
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
			if (await free()) {
				await start();
				// (forceReinitIfPreviouslyFailed is in the library, not yet in its types.)
				const options = { name: POOL, initialCapacity: 12, forceReinitIfPreviouslyFailed: true };
				const p = await sqlite3!.installOpfsSAHPoolVfs(options);
				if (p.isPaused()) await p.unpauseVfs();
				try {
					await p.reserveMinimumCapacity(16);
				} catch (e) {
					// It holds the files already: let go, or this tab would find them taken by itself from now on.
					p.pauseVfs();
					throw e;
				}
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
export function installed(): Installed {
	const out: Installed = {};
	if (!pool) return out;
	const files = pool
		.getFileNames()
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

/** Reads of one language's database, as Lookup has them (lookup.ts). */
export function reader(lang: string) {
	const db = open.get(lang)?.db as Db | undefined;
	return (
		db && {
			entries: (ids: string[]) => entries(db, ids),
			concepts: (ids: string[]) => concepts(db, ids),
			search: (queries: string[], limit: number, off?: 0 | 1 | 2) => search(db, queries, limit, off),
			searchConcepts: (text: string, limit: number) => searchConcepts(db, text, limit),
			conceptIds: () => conceptIds(db)
		}
	);
}

/** Takes a language's databases off the device; with none left, the place they were in is let go of. */
export async function remove(lang: string) {
	open.get(lang)?.db.close();
	open.delete(lang);
	if (!pool) return;
	for (const f of pool.getFileNames()) if (parseName(f)?.lang === lang) pool.unlink(f);
	if (pool.getFileNames().length) return;
	const p = pool;
	pool = null;
	await p.removeVfs().catch(() => {});
}
