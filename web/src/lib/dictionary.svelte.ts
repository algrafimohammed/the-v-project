/**
 * The words the app knows about, read from each language's data as they are needed.
 *
 * Each language has a small core pack (its most common words) and a full database. A
 * language's core pack downloads the first time the language is searched or shown; its full
 * database follows in the background for the languages the person uses (saved, site language,
 * or a word on the canvas), unless the device says it is on mobile data or saving data. Both
 * stay on the device (origin private file system) and are downloaded again only when the
 * manifest says that language changed. Until a word's language is fully downloaded, the word
 * comes from small per-word files (kb/ and eb/).
 *
 * All the tabs of the app share one open copy of these (db/worker.ts), so a download or a removal in
 * one shows in every other.
 *
 * Components read the words through `view()`, a `Data` that only holds what has been read so
 * far; `version` changes whenever more arrives.
 */
import { bareAr } from './patterns';
import { OFFENSIVE_KEYS } from './settings.svelte';
import { isHidden } from './tags';
import { browser } from '$app/env';
import { LOCALES, type Lang } from './i18n';
import { compactKey } from './normalize';
import { prefs } from './prefs.svelte';
import { EtymologySource, Gone } from './etymology';
import { bucketOf, expandConcept, expandEntry, isUnlinked, langOf, stubEntry, type PackedConcept, type PackedEntry, type WordRecord, type WordRef } from './db/pack';
import { FILES_AT, WORDS_AT, type FileInfo, type Installed, type Kind, type Req, type Res, type SearchRow, type State } from './db/protocol';
import { forgiven, mergeRows, queryKeys } from './db/queries';
import { Recent } from './recent';
import type { Concept, Data, Entry, Manifest, TagCategory } from './types';
import type { Hit } from './search';

export interface Example {
	id: number;
	t: string;
	tr?: Partial<Record<Lang, { id: number; t: string }>>;
}

export interface LangState {
	/** What is on this device: nothing, the core pack or the whole language. */
	db: 'none' | Kind;
	version: string;
	/** Kept in memory only (this browser can't keep it), so it downloads again next time. */
	memory: boolean;
	busy: { kind: Kind; loaded: number; total: number } | null;
	error: string;
	/** The device has an older version than the site. */
	stale: boolean;
	/** In a database of an older version of the app: it gives way to the word files, a tenth the size. */
	old: boolean;
}

const MANIFEST_KEY = 'data-manifest';
const TAGS_KEY = 'data-tags';
const OFFENSIVE = new Set(OFFENSIVE_KEYS);
const FULL_ON_DATA_KEY = 'full-on-data';
/** "0" stops whole dictionaries from downloading by themselves (the tests set it, to stay quick). */
const AUTO_KEY = 'dl-auto';

type Waiter = { req: Req; resolve: (v: unknown) => void; reject: (e: Error) => void };

const blankState = (): LangState => ({ db: 'none', version: '', memory: false, busy: null, error: '', stale: false, old: false });

/** Whether dictionaries may be on this device: false only when the places they are kept in were never made. */
async function keepsFiles(): Promise<boolean> {
	const made = async (path: string[]) => {
		try {
			let dir = await navigator.storage.getDirectory();
			for (const name of path) dir = await dir.getDirectoryHandle(name);
			return true;
		} catch (e) {
			return (e as DOMException)?.name !== 'NotFoundError';
		}
	};
	return (await made([WORDS_AT])) || made(FILES_AT);
}

/** A word of an Arabic root: one of the app's words, or one only the analyzer knows (no id). */
export interface RootWord {
	id: string | null;
	v: string;
	pat: string | null;
	pos: string;
	/** What the root (or the word) came from, when not a dictionary. */
	by: 'analyzer' | 'ai' | null;
}

/** What a search found, and whether some word files couldn't be reached: a word it didn't find may still be there. */
export interface Found {
	hits: Hit[];
	missed: boolean;
}

/** The size of all the files this site keeps on the device. */
async function filesSize(): Promise<number> {
	const inside = async (d: FileSystemDirectoryHandle): Promise<number> => {
		let n = 0;
		for await (const h of (d as unknown as { values(): AsyncIterable<FileSystemHandle> }).values())
			n += h.kind === 'file' ? (await (h as FileSystemFileHandle).getFile()).size : await inside(h as FileSystemDirectoryHandle);
		return n;
	};
	return inside(await navigator.storage.getDirectory());
}

class Dictionary {
	manifest = $state.raw<Manifest | null>(null);
	tags = $state.raw<Record<string, TagCategory>>({});
	langs = $state<Record<Lang, LangState>>({ ar: blankState(), en: blankState(), it: blankState(), fa: blankState() });
	/** Changes whenever more words, meanings or downloads arrive. */
	version = $state(0);
	ready = $state(false);
	failed = $state(false);
	/** True when this browser keeps the databases on the device. */
	persistent = $state(true);
	fullOnData = $state(false);

	private concepts: Record<string, Concept> = {};
	private entries = new Map<string, Entry>();
	private byConcept = new Map<string, Entry[]>();
	/** Words whose meanings and their words have been read. */
	private complete = new Set<string>();
	/** Meanings whose list of words has been read. */
	private listed = new Set<string>();
	/** Counts the changes of data: what was read before the last one may be out of date. */
	private epoch = 0;
	/** Meanings read before the last change of data: the next reading of one replaces it. */
	private outdated = new Set<string>();
	private base = '';
	private worker: Worker | null = null;
	/** This browser can run the database worker. The worker itself rests while the page is away. */
	private works = false;
	private away = false;
	private nextId = 1;
	private waiting = new Map<number, Waiter>();
	private starting: Promise<void> | null = null;
	private installing = new Map<string, Promise<void>>();
	private wanted = new Set<Lang>();
	/** Word files read lately, about 0.2 MB of memory each. */
	private buckets = new Recent<Promise<Record<string, unknown>>>(150);
	private opfs = true;

	/* ---- Starting ---- */

	start(fetcher: typeof fetch, base: string): Promise<void> {
		if (!this.starting) {
			this.base = base;
			this.starting = this.boot(fetcher).catch(() => {
				this.failed = true;
				this.starting = null;
			});
		}
		return this.starting;
	}

	private async boot(fetcher: typeof fetch) {
		this.failed = false;
		this.fullOnData = read(FULL_ON_DATA_KEY) === '1';
		// The choice is the same in every tab; the one it was made in starts the downloads.
		if (browser) window.addEventListener('storage', (e) => e.key === FULL_ON_DATA_KEY && (this.fullOnData = e.newValue === '1'));
		const [manifest, tags] = await Promise.all([this.loadManifest(fetcher), this.loadKept<Record<string, TagCategory>>(fetcher, 'tags.json', TAGS_KEY)]);
		this.manifest = manifest;
		this.tags = tags;
		if (browser && typeof Worker !== 'undefined') {
			this.works = true;
			const opened = (this.opened = this.open());
			// With nothing on the device there is nothing to wait for: words come from the word files meanwhile.
			if (await keepsFiles()) await opened;
		}
		this.ready = true;
		this.version++;
		// Languages the person uses get their data straight away.
		for (const l of prefs.saved) this.use(l, true);
		if (browser) void this.settled().then(() => this.replaceOld());
	}

	/** Databases of an older version of the app give way to the word files, whether their language is in use or not. */
	private replaceOld() {
		for (const l of LOCALES) {
			if (!this.langs[l].old || this.replaced.has(l) || !this.fullAllowed() || read(AUTO_KEY) === '0') continue;
			this.replaced.add(l);
			void this.download(l, this.langs[l].db as Kind);
		}
	}
	/** Tried once in a page: without a connection it can wait for the next. */
	private replaced = new Set<Lang>();

	private opened: Promise<void> | null = null;
	/** Resolves once what the page opened with has been read: what can wait starts then. */
	async settled(): Promise<void> {
		if (!this.starting) return;
		await this.starting;
		await this.opened;
		await this.afterReads();
	}

	/** Opens what is on the device. */
	private async open() {
		try {
			const info = await this.call<State>('init', {});
			this.opfs = info.opfs;
			this.persistent = info.opfs;
			this.apply(info.installed);
			this.restWhenAway();
			if (this.ready) this.version++;
		} catch (e) {
			console.warn('On-device dictionaries are not available here:', e);
			this.works = false;
			this.worker?.terminate();
			this.worker = null;
			this.persistent = false;
			// Downloads asked for meanwhile.
			for (const w of this.waiting.values()) w.reject(new Error('no database worker'));
			this.waiting.clear();
		}
	}

	/* ---- The worker ---- */

	private wake() {
		if (this.worker || !this.works) return;
		const worker = new Worker(new URL('./db/worker.ts', import.meta.url), { type: 'module' });
		this.worker = worker;
		let heard = false;
		worker.onmessage = (ev: MessageEvent<Res>) => {
			heard = true;
			if (this.worker === worker) this.onMessage(ev.data);
		};
		worker.onerror = (ev) => {
			console.warn('Dictionary worker failed:', ev.message);
			if (heard || this.worker !== worker) return;
			// It never started, so nothing asked of it will be answered.
			this.worker = null;
			const lost = [...this.waiting.values()];
			this.waiting.clear();
			for (const w of lost) w.reject(new Error('the database worker did not start'));
		};
		// What the last one hadn't answered when it was stopped.
		for (const w of this.waiting.values()) worker.postMessage(w.req);
	}

	/** Stops the worker, which lets another tab have the databases. The next request starts it again. */
	private rest() {
		this.worker?.terminate();
		this.worker = null;
	}

	/**
	 * A page the browser puts to sleep would keep the databases from the tabs in use: its worker sleeps
	 * with them. So it stops before that: at once when the page is stored for the Back button or frozen,
	 * and on phones, which put tabs to sleep soon after they are left, when the tab is hidden and nothing
	 * is downloading. (On a computer a hidden tab goes on answering the others.)
	 */
	private restWhenAway() {
		const back = () => {
			this.away = false;
			this.wake();
		};
		const gone = () => {
			this.away = true;
			this.rest();
		};
		window.addEventListener('pagehide', (ev) => ev.persisted && gone());
		window.addEventListener('pageshow', (ev) => ev.persisted && back());
		document.addEventListener('freeze', gone);
		document.addEventListener('resume', back);
		if (!matchMedia('(pointer: coarse)').matches) return;
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'visible') back();
			else {
				this.away = true;
				this.restSoon();
			}
		});
	}

	/** Rests once nothing is running for this tab or another, if the page is still away then. */
	private restSoon() {
		if (!this.worker) return;
		this.call('idle', {}).then(
			() => this.away && !this.waiting.size && this.rest(),
			() => {}
		);
	}

	private loadManifest(fetcher: typeof fetch): Promise<Manifest> {
		return this.loadKept<Manifest>(fetcher, 'manifest.json', MANIFEST_KEY);
	}

	/** A small file from the network, kept on the device for offline visits. */
	private async loadKept<T>(fetcher: typeof fetch, name: string, key: string): Promise<T> {
		try {
			const res = await fetcher(`${this.base}/data/${name}`, { cache: 'no-cache' });
			if (!res.ok) throw new Error(String(res.status));
			const text = await res.text();
			write(key, text);
			return JSON.parse(text) as T;
		} catch (e) {
			// Offline: the copy from the last visit describes what is on the device.
			const kept = read(key);
			if (kept) return JSON.parse(kept) as T;
			throw e;
		}
	}

	private onMessage(msg: Res) {
		// A download may have been started by another tab: it shows in all of them.
		if (msg.type === 'progress') {
			const st = this.langs[msg.lang as Lang];
			if (st) st.busy = { kind: msg.kind, loaded: msg.loaded, total: msg.total };
			return;
		}
		if (msg.type === 'done') {
			const st = this.langs[msg.lang as Lang];
			if (st?.busy?.kind === msg.kind) st.busy = null;
			return;
		}
		if (msg.type === 'state') {
			this.changed(msg);
			return;
		}
		const w = this.waiting.get(msg.id);
		if (!w) return;
		this.waiting.delete(msg.id);
		if (msg.ok) w.resolve(msg.result);
		else w.reject(new Error(msg.error));
	}

	private call<T = unknown>(op: string, args: Record<string, unknown>): Promise<T> {
		if (!this.works) return Promise.reject(new Error('no database worker'));
		const req: Req = { id: this.nextId++, op, args };
		return new Promise<T>((resolve, reject) => {
			const running = this.worker;
			this.waiting.set(req.id, { req, resolve: resolve as (v: unknown) => void, reject });
			if (running) running.postMessage(req);
			else {
				this.wake();
				if (this.away) this.restSoon();
			}
		});
	}

	/** What is on the device changed, in this tab or another, or whether it can be reached at all. */
	private changed(now: State) {
		const before = JSON.stringify(LOCALES.map((l) => [this.langs[l].db, this.langs[l].version]));
		const found = now.opfs && !this.opfs;
		this.opfs = now.opfs;
		this.persistent = now.opfs;
		this.apply(now.installed);
		// A download that another tab was running may have ended with it: if not, its progress says so again.
		for (const l of LOCALES) if (!this.installing.has(`${l}:core`) && !this.installing.has(`${l}:full`)) this.langs[l].busy = null;
		if (!this.ready) return;
		if (JSON.stringify(LOCALES.map((l) => [this.langs[l].db, this.langs[l].version])) !== before) this.version++;
		void this.newerData();
		void this.afterReads().then(() => this.replaceOld());
		// Kept in memory until now, for want of the files: what this tab uses can be kept properly.
		if (found) for (const l of this.wanted) this.use(l, true);
	}

	/** Versions the list of downloads was read again for. */
	private askedFor = new Set<string>();
	/**
	 * Another tab downloaded a version this tab's list doesn't have: the site has new data since this tab
	 * opened. The list is read again, or the two tabs would keep replacing each other's version.
	 */
	private async newerData() {
		const other = LOCALES.filter((l) => this.langs[l].stale).map((l) => `${l}:${this.langs[l].version}`).filter((v) => !this.askedFor.has(v));
		if (!other.length) return;
		for (const v of other) this.askedFor.add(v);
		await this.listAgain();
	}

	/** Reads the list of the site's files again, and with it the words, when they changed. */
	private async listAgain() {
		const now = await this.loadManifest(fetch).catch(() => null);
		if (!now) return;
		const versions = (m: Manifest | null) => [m?.concepts?.version, m?.etymology?.version, m?.sentences?.version, ...LOCALES.map((l) => m?.languages[l]?.version)].join();
		const changed = versions(now) !== versions(this.manifest);
		this.manifest = now;
		for (const l of LOCALES) this.langs[l].stale = this.langs[l].db !== 'none' && !!now.languages[l] && this.langs[l].version !== now.languages[l].version;
		if (changed) this.renew();
		this.version++;
	}

	private missing: Promise<unknown> | null = null;
	private missedAt = 0;
	/**
	 * A file of the list isn't on the site: a newer version of the site took its place while this tab was open.
	 * The list is read again: once for files missing together, and not again for a minute.
	 */
	private moved(): Promise<unknown> {
		if (!this.missing || Date.now() - this.missedAt > 60_000) {
			this.missedAt = Date.now();
			this.missing = this.listAgain();
		}
		return this.missing;
	}

	/** The words' data changed under this page: what it has read is read again. It stays on the screen until then. */
	private renew() {
		const words = [...this.complete];
		const meanings = [...this.listed];
		this.epoch++;
		this.complete.clear();
		this.listed.clear();
		this.outdated = new Set(Object.keys(this.concepts));
		void this.ensureEntries(words).then(() => this.ensureConcepts(meanings));
	}

	/** The files of shared meanings that are on the device. */
	private shared = $state.raw(new Set<string>());

	private apply(installed: Installed) {
		this.shared = new Set((installed.shared ?? []).map((f) => f.version));
		const old = LOCALES.filter((l) => this.langs[l].stale);
		for (const l of LOCALES) {
			const st = this.langs[l];
			const best = installed[l]?.[0];
			const want = this.manifest?.languages[l]?.version ?? '';
			st.db = best?.kind ?? 'none';
			st.version = best?.version ?? '';
			st.memory = !!best?.memory;
			st.old = !!best?.old;
			st.stale = !!best && !!want && best.version !== want;
		}
		// The newest data took the place of older data that words may have been read from.
		if (old.some((l) => !this.langs[l].stale)) this.renew();
	}

	/* ---- Downloads ---- */

	/** True when the device doesn't say it is on mobile data or saving data. */
	private fullAllowed(): boolean {
		if (!this.opfs) return false;
		if (this.fullOnData) return true;
		const c = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection;
		return !(c?.saveData || c?.type === 'cellular');
	}

	setFullOnData(on: boolean) {
		this.fullOnData = on;
		write(FULL_ON_DATA_KEY, on ? '1' : null);
		if (on) for (const l of this.wanted) this.use(l, true);
	}

	/**
	 * A language is in use: download its core pack now, and its full database in the background
	 * when `whole` and the connection allows it.
	 */
	use(lang: Lang, whole = false): Promise<void> {
		if (!this.works || !this.manifest?.languages[lang]) return Promise.resolve();
		if (whole) this.wanted.add(lang);
		const st = this.langs[lang];
		// The core pack first, on its own, so common words arrive in seconds; then the rest.
		const missing = () => st.db === 'none' || (st.stale && st.db === 'core');
		// The word the person asked for comes before either: on a slow line it would wait behind them.
		const core = missing() ? this.afterReads().then(() => (missing() ? this.download(lang, 'core') : undefined)) : Promise.resolve();
		if (whole && (st.db !== 'full' || st.stale) && this.fullAllowed() && read(AUTO_KEY) !== '0') {
			core.then(() => {
				if (this.langs[lang].db !== 'full' || this.langs[lang].stale) this.download(lang, 'full');
			});
		}
		return core;
	}

	/** Word files being read now. */
	private reading = 0;
	/** Resolves once no word file is being read, or has been for too long. */
	private async afterReads(): Promise<void> {
		const until = Date.now() + 10_000;
		do await new Promise((r) => setTimeout(r, 50));
		while (this.reading && Date.now() < until);
	}

	/** The files a download brings: the language's own, and for the whole language the meanings it shares with others. */
	private filesOf(lang: Lang, kind: Kind): FileInfo[] {
		const m = this.manifest;
		const f = m?.languages[lang];
		if (!m || !f) return [];
		const needs = kind === 'full' ? (f.full.needs ?? []) : [];
		return [
			{ name: [lang, kind, f.version, ...needs].join('-'), base: `${this.base}/data/${lang}/${f.version}/`, parts: f[kind].parts },
			...needs.map((name) => ({ name, base: `${this.base}/data/concepts/${m.concepts.version}/`, parts: m.concepts.shared[name].parts }))
		];
	}

	/** How many bytes a download still has to bring. */
	size(lang: Lang, kind: Kind): number {
		return this.filesOf(lang, kind)
			.filter((f) => !this.shared.has(f.name))
			.reduce((a, f) => a + f.parts.reduce((b, p) => b + p.bytes, 0), 0);
	}

	/** Downloads a language's core pack or all of it; resolves once it is in use. */
	download(lang: Lang, kind: Kind): Promise<void> {
		const key = `${lang}:${kind}`;
		const running = this.installing.get(key);
		if (running) return running;
		const files = this.manifest?.languages[lang];
		if (!files || !this.works) return Promise.resolve();
		const st = this.langs[lang];
		st.error = '';
		st.busy = { kind, loaded: 0, total: this.size(lang, kind) };
		const job = this.call<Installed>('install', {
			lang,
			kind,
			version: files.version,
			files: this.filesOf(lang, kind)
		})
			.then((installed) => {
				this.apply(installed);
				this.askToPersist();
				// Words read before may now be complete from the database.
				this.version++;
			})
			.catch(async (e: Error) => {
				// The site may have a newer version than the one this tab asked for.
				if (/(404|another file)$/.test(e.message)) await this.moved();
				if (this.manifest?.languages[lang] && this.manifest.languages[lang].version !== files.version) {
					this.installing.delete(key);
					return this.download(lang, kind);
				}
				console.warn(`Download of ${lang} (${kind}) failed:`, e);
				st.error = e.message || 'download failed';
			})
			.finally(() => {
				st.busy = null;
				this.installing.delete(key);
			});
		this.installing.set(key, job);
		return job;
	}

	async remove(lang: Lang) {
		if (!this.works) return;
		this.wanted.delete(lang);
		this.apply(await this.call<Installed>('remove', { lang }));
		this.version++;
	}

	private persistAsked = false;
	private askToPersist() {
		if (this.persistAsked || !browser) return;
		this.persistAsked = true;
		navigator.storage?.persist?.().catch(() => {});
	}

	/** Bytes the browser says this site uses, and how much it may use. */
	async usage(): Promise<{ usage: number; quota: number } | null> {
		const est: (StorageEstimate & { usageDetails?: { fileSystem?: number } }) | null | undefined = await navigator.storage?.estimate?.().catch(() => null);
		if (!est) return null;
		let usage = est.usage ?? 0;
		// Chrome can go on counting an older version's files wrong after they are gone, by up to 4 GB: the files say what they are.
		const counted = est.usageDetails?.fileSystem;
		if (counted) usage += (await filesSize().catch(() => counted)) - counted;
		return { usage, quota: est.quota ?? 0 };
	}

	/* ---- The words read so far ---- */

	private ety: EtymologySource | null = null;
	/** Etymology trees, fetched per word from the build's files. */
	get etymology(): EtymologySource {
		this.ety ??= new EtymologySource(() => this.base, () => this.manifest?.etymology, undefined, () => this.moved());
		return this.ety;
	}

	view(): Data {
		void this.version;
		return { concepts: this.concepts, tags: this.tags, entries: this.entries, byConcept: this.byConcept, manifest: this.manifest! };
	}

	private hasDb(lang: Lang) {
		return this.works && this.langs[lang].db !== 'none';
	}

	/**
	 * A word file: `at` says which, from the list, and the list is read again when the site doesn't have it any more.
	 * Every file the list names exists, so any other answer is a failure, and the next time asks again.
	 */
	private async file(at: (m: Manifest | null) => string | undefined): Promise<Record<string, unknown>> {
		const url = at(this.manifest);
		if (!url) return {};
		try {
			return await this.read(url);
		} catch (e) {
			if (!(e instanceof Gone)) throw e;
			if (at(this.manifest) === url) await this.moved();
			const now = at(this.manifest);
			if (now === url) throw e;
			return now ? this.read(now) : {};
		}
	}
	/** One file, read once. */
	private read(url: string): Promise<Record<string, unknown>> {
		let p = this.buckets.get(url);
		if (!p) {
			this.reading++;
			p = fetch(url)
				.then((r) => {
					if (r.status === 404) throw new Gone();
					if (!r.ok) throw new Error(String(r.status));
					return r.json();
				})
				.finally(() => this.reading--);
			p.catch(() => this.buckets.delete(url));
			this.buckets.set(url, p);
		}
		return p;
	}

	/** One of the files of the study board's sentences. */
	sentenceFile(name: string): Promise<unknown> {
		return this.file((m) => (m?.sentences ? `${this.base}/data/sentences/${m.sentences.version}/${name}` : undefined));
	}

	/** Where the list says a key of a language is. */
	private at(m: Manifest | null, lang: Lang, kind: 'kb' | 'eb' | 'xb' | 'rt' | 'rk', key: string): string | undefined {
		const files = m?.languages[lang];
		return files?.[kind] && `${this.base}/data/${lang}/${files.version}/${kind}/${bucketOf(key, files[kind].count)}.json`;
	}

	/** `failed` hears of a file that couldn't be reached: without a connection, "not found" would be untrue. */
	private bucket<T>(lang: Lang, kind: 'kb' | 'eb' | 'xb' | 'rt' | 'rk', key: string, failed?: () => void): Promise<T | undefined> {
		return this.file((m) => this.at(m, lang, kind, key)).then((b) => b[key] as T | undefined).catch(() => (failed?.(), undefined));
	}

	/** Adds a whole word; the word's own meanings get the word in their lists. */
	private addEntry(id: string, packed: PackedEntry): Entry {
		const { entry, own } = expandEntry(id, packed);
		Object.assign(this.concepts, own);
		const old = this.entries.get(id);
		this.entries.set(id, entry);
		if (old) {
			// A meaning that named an English word and no longer does, or names another: that word leaves its list.
			for (const s of old.senses) {
				if (!s.names || entry.senses.some((x) => x.concept === s.concept && x.names === s.names)) continue;
				const list = this.byConcept.get(s.concept);
				const i = list?.findIndex((w) => w.id === s.names) ?? -1;
				if (i >= 0) list!.splice(i, 1);
			}
			for (const [concept, list] of this.byConcept) {
				const i = list.indexOf(old);
				if (i < 0) continue;
				// Newer data can have taken a meaning from the word; another word's meaning that names it stays its own.
				if (entry.senses.some((s) => s.concept === concept) || (isUnlinked(concept) && !concept.startsWith(`${id}|`))) list[i] = entry;
				else list.splice(i, 1);
			}
		}
		for (const s of entry.senses) {
			const list = this.byConcept.get(s.concept);
			if (!list) {
				if (isUnlinked(s.concept)) this.byConcept.set(s.concept, [entry]);
			} else if (!list.includes(entry)) list.push(entry);
			// A meaning that only names an English word has that word for its translation.
			if (!s.names) continue;
			let en = this.entries.get(s.names);
			if (!en) {
				en = stubEntry([s.names, 0, s.pos, 'd'], s.concept);
				this.entries.set(en.id, en);
			}
			const words = this.byConcept.get(s.concept)!;
			if (!words.includes(en)) words.push(en);
		}
		return entry;
	}

	private addConcept(id: string, packed: PackedConcept) {
		if (!this.concepts[id] || this.outdated.delete(id)) this.concepts[id] = expandConcept(packed);
	}

	/** The list of words of a meaning; words not read yet stand in as partial words. */
	private addList(concept: string, refs: WordRef[]) {
		const list: Entry[] = [];
		for (const ref of refs) {
			let e = this.entries.get(ref[0]);
			if (!e) {
				e = stubEntry(ref, concept);
				this.entries.set(e.id, e);
			} else if (e.partial && !e.senses.some((s) => s.concept === concept)) {
				e.senses.push(stubEntry(ref, concept).senses[0]);
			}
			list.push(e);
		}
		for (const e of this.byConcept.get(concept) ?? []) if (!list.includes(e) && !e.partial) list.push(e);
		this.byConcept.set(concept, list);
		this.listed.add(concept);
	}

	private finishLists(entry: Entry) {
		for (const s of entry.senses) {
			if (!this.listed.has(s.concept)) {
				const list = this.byConcept.get(s.concept) ?? [];
				if (!list.includes(entry)) list.push(entry);
				this.byConcept.set(s.concept, list);
				this.listed.add(s.concept);
			}
		}
		this.complete.add(entry.id);
	}

	/** Words and meanings that couldn't be read: no connection, say. One the data doesn't have isn't among them. */
	private unread = new Set<string>();
	/** Whether a word or a meaning may still come: it couldn't be read, which doesn't say that there is none. */
	mayCome(id: string): boolean {
		return this.unread.has(id) || this.unread.has(this.ownerOf(id) ?? '');
	}

	/** Reads whole words (meanings, glosses and the words that share each meaning). */
	async ensureEntries(ids: string[]): Promise<void> {
		const todo = [...new Set(ids)].filter((id) => !this.complete.has(id) && (LOCALES as readonly string[]).includes(langOf(id)));
		if (!todo.length) return;
		const epoch = this.epoch;
		const byLang = new Map<Lang, string[]>();
		for (const id of todo) byLang.set(langOf(id), [...(byLang.get(langOf(id)) ?? []), id]);
		await Promise.all(
			[...byLang].map(async ([lang, list]) => {
				const fromDb = async (ids: string[]) => {
					const found = await this.call<Record<string, string>>('entries', { lang, ids }).catch(() => ({}) as Record<string, string>);
					const added = Object.entries(found).map(([id, j]) => this.addEntry(id, JSON.parse(j) as PackedEntry));
					const cids = [...new Set(added.flatMap((e) => e.senses.map((s) => s.concept)).filter((c) => !isUnlinked(c)))];
					const got = await this.call<{ c: Record<string, string>; q: Record<string, string> }>('concepts', { lang, ids: cids }).catch(() => null);
					// Their meanings couldn't be read: the site's own files may have the words whole, and if not, the next time asks again.
					if (!got) return ids;
					for (const [id, j] of Object.entries(got.c)) this.addConcept(id, JSON.parse(j) as PackedConcept);
					for (const [id, j] of Object.entries(got.q)) this.addList(id, JSON.parse(j) as WordRef[]);
					for (const e of added) this.finishLists(e);
					return ids.filter((id) => !found[id]);
				};
				const fromSite = async (ids: string[]) => {
					const got = await Promise.all(
						ids.map((id) => {
							this.unread.delete(id);
							return this.bucket<WordRecord>(lang, 'eb', id, () => this.unread.add(id)).then((rec) => (rec ? (this.addRecord(id, rec), true) : false));
						})
					);
					return ids.filter((_, i) => !got[i]);
				};
				if (!this.hasDb(lang)) await fromSite(list);
				// A database from an older build than the site's: the site's word files come first, so new
				// data shows at once; the old database serves only when the site can't be reached.
				else if (this.langs[lang].stale) {
					const left = await fromSite(list);
					if (left.length) await fromDb(left);
				} else {
					const left = await fromDb(list);
					for (const id of list) if (!left.includes(id)) this.unread.delete(id);
					await fromSite(left);
				}
			})
		);
		if (epoch !== this.epoch) {
			// The data changed meanwhile, and this may be the older one.
			for (const id of todo) {
				this.complete.delete(id);
				for (const x of this.entries.get(id)?.senses ?? []) {
					this.listed.delete(x.concept);
					this.outdated.add(x.concept);
				}
			}
			return this.ensureEntries(todo);
		}
		this.version++;
	}

	private addRecord(id: string, rec: WordRecord) {
		const e = this.addEntry(id, rec.e);
		for (const [cid, c] of Object.entries(rec.c)) this.addConcept(cid, c);
		for (const [cid, refs] of Object.entries(rec.q)) if (!this.listed.has(cid)) this.addList(cid, refs);
		this.finishLists(e);
	}

	/** Adds prebuilt records (the word pages' data) without a download. */
	seed(records: Record<string, WordRecord>) {
		for (const [id, rec] of Object.entries(records)) if (!this.complete.has(id)) this.addRecord(id, rec);
		this.version++;
	}

	/** Reads meanings by id from whichever language's data has them. */
	async ensureConcepts(ids: string[]): Promise<void> {
		let todo = [...new Set(ids)].filter((id) => !this.listed.has(id) && !isUnlinked(id));
		if (!todo.length) return;
		const [asked, epoch] = [todo, this.epoch];
		/** Something couldn't be read: what is here may not be all, so the next time asks again. */
		let failed = false;
		for (const lang of LOCALES) {
			if (!todo.length) break;
			if (!this.hasDb(lang) || this.langs[lang].stale) continue;
			type Got = { c: Record<string, string>; q: Record<string, string> };
			const got = await this.call<Got>('concepts', { lang, ids: todo }).catch((): Got => ((failed = true), { c: {}, q: {} }));
			for (const [id, j] of Object.entries(got.c)) this.addConcept(id, JSON.parse(j) as PackedConcept);
			for (const [id, j] of Object.entries(got.q)) this.addList(id, JSON.parse(j) as WordRef[]);
			for (const id of Object.keys(got.c)) if (!this.byConcept.has(id)) this.byConcept.set(id, []);
			todo = todo.filter((id) => !got.c[id]);
		}
		// Then the per-meaning files, for a meaning none of the downloaded languages has.
		if (this.manifest?.concepts && todo.length) {
			await Promise.all(
				todo.map(async (id) => {
					const at = (m: Manifest | null) => m?.concepts && `${this.base}/data/concepts/${m.concepts.version}/cb/${bucketOf(id, m.concepts.cb.count)}.json`;
					const got: Record<string, unknown> = await this.file(at).catch(() => ((failed = true), {}));
					const rec = got[id] as { c: PackedConcept; q: WordRef[] } | undefined;
					if (!rec) return;
					this.addConcept(id, rec.c);
					this.addList(id, rec.q);
				})
			);
			todo = todo.filter((id) => !this.listed.has(id));
		}
		// Offline with an older download: its own wording is better than none.
		for (const lang of LOCALES) {
			if (!todo.length) break;
			if (!this.hasDb(lang) || !this.langs[lang].stale) continue;
			type Got = { c: Record<string, string>; q: Record<string, string> };
			const got = await this.call<Got>('concepts', { lang, ids: todo }).catch((): Got => ((failed = true), { c: {}, q: {} }));
			for (const [id, j] of Object.entries(got.c)) this.addConcept(id, JSON.parse(j) as PackedConcept);
			for (const [id, j] of Object.entries(got.q)) this.addList(id, JSON.parse(j) as WordRef[]);
			todo = todo.filter((id) => !got.c[id] || !this.listed.has(id));
		}
		// A meaning of a word that is already here needs no download.
		for (const id of todo) {
			const holders = [...this.entries.values()].filter((e) => !e.partial && e.senses.some((s) => s.concept === id));
			if (holders.length && this.concepts[id]) {
				this.byConcept.set(id, holders);
				if (!failed) this.listed.add(id);
			}
		}
		for (const id of asked) {
			if (failed && !this.concepts[id]) this.unread.add(id);
			else this.unread.delete(id);
		}
		if (epoch !== this.epoch) {
			for (const id of asked) {
				this.listed.delete(id);
				this.outdated.add(id);
			}
			return this.ensureConcepts(asked);
		}
		this.version++;
	}

	/** Unlinked meanings come with their word, so a meaning's own id says which word to read. */
	ownerOf(concept: string): string | null {
		if (!isUnlinked(concept)) return null;
		const parts = concept.split('|');
		return parts.length >= 3 ? parts.slice(0, -2).join('|') : null;
	}

	/** Languages whose data is still coming, for "still downloading" notes. */
	downloading(langs: readonly Lang[] = LOCALES): Lang[] {
		return langs.filter((l) => this.langs[l].busy || (this.works && this.manifest && this.langs[l].db === 'none' && !this.langs[l].error));
	}

	/* ---- Search ---- */

	/** Searches the worker is at now. */
	private asks = new Set<Promise<unknown>>();
	private asking<T>(job: Promise<T>): Promise<T> {
		this.asks.add(job);
		const done = () => this.asks.delete(job);
		job.then(done, done);
		return job;
	}

	/**
	 * What a search waits for after a key is pressed. With whole dictionaries on the device it needs no file
	 * from the site, so it goes at once, or as soon as the search before it is over. Otherwise it waits for a
	 * pause of `ms` in the typing.
	 */
	async pause(ms: number): Promise<void> {
		const here = this.allHere;
		await new Promise((r) => setTimeout(r, here ? 0 : ms));
		while (here && this.asks.size) await Promise.allSettled([...this.asks]);
	}

	/** Reads the dictionaries on this device ahead of a first search, when someone goes to a search box. */
	warm() {
		if (!this.ready) return;
		for (const lang of LOCALES) if (this.hasDb(lang) && !this.langs[lang].old) this.call('warm', { lang }).catch(() => {});
	}

	/**
	 * Finds words in `langs` by any of their keys (lemma, forms, transliteration). Searches the
	 * downloaded data of each language, and looks the whole query up in the per-word files of
	 * languages not fully downloaded, or downloaded before the site's newest data, so an exact
	 * word is always found. When no language has anything, words a typing mistake or two away:
	 * `guess` is asked before each of those steps, and can say no (the person has typed on, say).
	 */
	async search(query: string, langs: readonly Lang[] = LOCALES, limit = 8, guess: (mistakes: 1 | 2) => boolean | Promise<boolean> = () => true): Promise<Found> {
		const queries = queryKeys(compactKey(query));
		if (!queries.length) return { hits: [], missed: false };
		const epoch = this.epoch;
		const rows: (SearchRow & { lang: Lang; rec?: WordRecord })[] = [];
		let missed = false;
		const ask = async (lang: Lang, off: 0 | 1 | 2) => {
			const got = await this.asking(this.call<SearchRow[]>('search', { lang, queries, limit, off })).catch(() => [] as SearchRow[]);
			rows.push(...got.map((r) => ({ ...r, lang })));
		};
		await Promise.all(
			langs.map(async (lang) => {
				if (this.hasDb(lang)) await ask(lang, 0);
				// A whole dictionary older than the site's may lack its newest words.
				if (this.langs[lang].db !== 'full' || this.langs[lang].stale) {
					const ids = new Set<string>();
					for (const qq of queries) for (const id of (await this.bucket<string[]>(lang, 'kb', qq, () => (missed = true))) ?? []) ids.add(id);
					// These lists hold the most common words first.
					const order = [...ids];
					await Promise.all(
						[...ids].map(async (id) => {
							if (rows.some((r) => r.id === id)) return;
							const rec = await this.bucket<WordRecord>(lang, 'eb', id, () => (missed = true));
							if (rec) rows.push({ id, score: 100, fuzzy: false, pop: -order.indexOf(id), j: '', lang, rec });
						})
					);
				}
			})
		);
		for (const off of [1, 2] as const) {
			if (rows.length || forgiven(queries[0].length) < off || !langs.some((l) => this.hasDb(l)) || !(await guess(off))) break;
			await Promise.all(langs.filter((l) => this.hasDb(l)).map((l) => ask(l, off)));
		}
		// Start each language's download only after this search has its answer,
		// so the first results never wait behind it. Of several languages, those written in the letters typed.
		const arabic = /[\u0600-\u06FF]/.test(query);
		for (const l of langs) if (langs.length === 1 || arabic === (l === 'ar' || l === 'fa')) this.use(l);
		// The data changed meanwhile: these rows may be the older ones.
		if (epoch !== this.epoch) return this.search(query, langs, limit, guess);
		return { hits: await this.hitsOf(query, rows, limit), missed };
	}

	/** Whether every language's whole dictionary is on this device, as new as the site's. */
	private get allHere() {
		return Object.values(this.langs).every((l) => l.db === 'full' && !l.stale && !l.old);
	}

	/**
	 * What the dictionaries on this device find, at once: shown until a search that also needs files from the
	 * site has its answer. `still` is asked once the searches before it are over: the person may have typed on.
	 */
	async early(query: string, limit: number, still: () => boolean): Promise<Hit[]> {
		const queries = queryKeys(compactKey(query));
		if (!queries.length || this.allHere) return [];
		while (this.asks.size) await Promise.allSettled([...this.asks]);
		if (!still()) return [];
		const epoch = this.epoch;
		const rows = await Promise.all(
			LOCALES.filter((l) => this.hasDb(l) && !this.langs[l].old).map(async (lang) =>
				(await this.asking(this.call<SearchRow[]>('search', { lang, queries, limit, off: 0 })).catch(() => [] as SearchRow[])).map((r) => ({ ...r, lang }))
			)
		);
		return epoch === this.epoch ? this.hitsOf(query, rows.flat(), limit) : [];
	}

	/** The best of the rows found, as words, each with its first meaning read. */
	private async hitsOf(query: string, rows: (SearchRow & { lang: Lang; rec?: WordRecord })[], limit: number): Promise<Hit[]> {
		const top = mergeRows(rows, limit);
		const hits: Hit[] = [];
		const firstConcepts = new Map<Lang, string[]>();
		for (const r of top) {
			let entry = this.entries.get(r.id);
			if (r.rec) {
				if (!this.complete.has(r.id)) this.addRecord(r.id, r.rec);
				entry = this.entries.get(r.id);
			} else if (!entry || entry.partial) {
				entry = this.addEntry(r.id, JSON.parse(r.j) as PackedEntry);
			}
			if (!entry) continue;
			// The first one of all, and the first that isn't offensive: the list shows that one when the person hides those.
			for (const c of new Set([entry.senses[0]?.concept, entry.senses.find((s) => !isHidden(s, OFFENSIVE))?.concept]))
				if (c && !this.concepts[c]) firstConcepts.set(r.lang, [...(firstConcepts.get(r.lang) ?? []), c]);
			hits.push({ entry, score: r.score, fuzzy: r.fuzzy });
		}
		// The word as it was typed comes before those that only sound or are spelled like it, in every language.
		const typed = bareAr(query.trim().toLowerCase());
		const same = (h: Hit) => Number(h.score >= 100 && bareAr(h.entry.lemma.toLowerCase()) === typed);
		hits.sort((a, b) => same(b) - same(a));
		// The first meaning's gloss shows beside each word in the list.
		await Promise.all(
			[...firstConcepts].map(async ([lang, ids]) => {
				const got = await this.call<{ c: Record<string, string> }>('concepts', { lang, ids }).catch(() => ({ c: {} }));
				for (const [id, j] of Object.entries(got.c)) this.addConcept(id, JSON.parse(j) as PackedConcept);
			})
		);
		this.version++;
		return hits;
	}

	/* ---- Arabic roots and patterns ---- */

	/**
	 * The words that come from an Arabic root: the app's own (with their ids) and the analyzer's
	 * words the dictionaries don't have yet (id 0). Each with its pattern and part of speech.
	 */
	async root(root: string): Promise<RootWord[]> {
		// A download that fails says so (it throws), rather than that the root has no words.
		await this.file((m) => this.at(m, 'ar', 'rt', root));
		const rows = (await this.bucket<[string | 0, string, string | 0, string, 0 | 1 | 2][]>('ar', 'rt', root)) ?? [];
		return rows.map(([id, v, pat, pos, an]) => ({ id: id || null, v, pat: pat || null, pos, by: an === 2 ? ('ai' as const) : an ? ('analyzer' as const) : null }));
	}

	/** Roots for an Arabic word the dictionaries don't have, as the analyzer reads it. */
	async rootsOf(query: string): Promise<{ root: string; v: string; pat: string | null; pos: string }[]> {
		const key = bareAr(query.trim());
		if (!key || !/[\u0600-\u06FF]/.test(key)) return [];
		const rows = (await this.bucket<[string, string, string | 0, string][]>('ar', 'rk', key)) ?? [];
		// The same reading can be there once as a noun and once as an adjective: one line is enough.
		const seen = new Set<string>();
		return rows
			.filter(([root, v, pat]) => {
				const k = `${root}|${v}|${pat}`;
				return !seen.has(k) && !!seen.add(k);
			})
			.map(([root, v, pat, pos]) => ({ root, v, pat: pat || null, pos }));
	}

	/** Meanings whose gloss matches `text`, from every downloaded language. */
	async searchConcepts(text: string, limit = 40): Promise<string[]> {
		const found = new Map<string, number>();
		await Promise.all(
			LOCALES.filter((l) => this.hasDb(l)).map(async (lang) => {
				const got = await this.asking(this.call<Record<string, string>>('searchConcepts', { lang, text, limit })).catch(() => ({}) as Record<string, string>);
				let i = 0;
				for (const [id, j] of Object.entries(got)) {
					this.addConcept(id, JSON.parse(j) as PackedConcept);
					found.set(id, Math.min(found.get(id) ?? Infinity, i++));
				}
			})
		);
		const ids = [...found].sort((a, b) => a[1] - b[1]).map(([id]) => id).slice(0, limit);
		await this.ensureConcepts(ids);
		return ids;
	}

	/** How many different meanings a search can reach: all of the app's, or without a connection those on this device. */
	async countConcepts(): Promise<number> {
		const all = this.manifest?.counts?.concepts ?? 0;
		if (all && navigator.onLine) return all;
		if (!this.works) return 0;
		return this.call<number>('countConcepts', {}).catch(() => 0);
	}

	/** Example sentences for a word (Tatoeba), downloaded when first asked for. Throws when they can't be reached: that is not having none. */
	async examples(entry: Entry): Promise<Example[]> {
		if (!entry.ex) return [];
		let failed = false;
		const got = await this.bucket<Example[]>(entry.lang, 'xb', entry.id, () => (failed = true));
		if (failed) throw new Error('the example sentences could not be read');
		return got ?? [];
	}
}

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
function write(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		/* private mode */
	}
}

export const dictionary = new Dictionary();
