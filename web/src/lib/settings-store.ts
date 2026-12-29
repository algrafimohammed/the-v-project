/**
 * Where the person's settings are kept. The usual place is localStorage, which the page can read before it
 * is drawn. It is small, and saved canvases can fill it: a setting it has no room for goes to the browser's
 * bigger store (IndexedDB) instead, and back once there is room. Where the browser keeps nothing at all, a
 * setting lasts as long as the page.
 *
 * A setting is in the bigger store only while localStorage couldn't take it, so the one there is the newer.
 * It may be left there all the same (it couldn't be taken off, or another page is just doing so), so each
 * says when it was set, and localStorage when it took one of them back: the later of the two counts.
 */
import { deviceStore } from './device-db';

type Kept = { key: string; value: string; at?: number };
/** When localStorage last took a setting that is, or may be, in the bigger store. */
const TAKEN = 'settings-taken';
const store = deviceStore('settings', 'kept', 'key');
const CHANNEL = 'settings-kept';

/** Settings localStorage has not taken. */
const held = new Map<string, string>();
/** Settings changed since this page opened, here or in another tab: the bigger store may still have an older one. */
const newer = new Set<string>();
/** Settings that neither place has taken: when each was set, and what localStorage had of it then. */
const loose = new Map<string, { at: number; under: string | null }>();
/** When a setting was last changed, as far as this page knows. */
let last = 0;
/** When each was: a word from another tab that comes after a later choice changes nothing. */
const when = new Map<string, number>();
const listeners = new Set<(key: string) => void>();
let channel: BroadcastChannel | null = null;
let opened = false;
/** The bigger store has been read: `held` says all that is in it. */
let known = false;
/** Changes to the bigger store, one after the other. */
let writing: Promise<unknown> = Promise.resolve();

/** On the server there is no page to keep anything for. Where saving is blocked even asking for localStorage throws, and there is one. */
export function onServer(): boolean {
	try {
		return typeof localStorage === 'undefined';
	} catch {
		return false;
	}
}

function note(key: string, value: string | null) {
	newer.add(key);
	if (value === null) held.delete(key);
	else held.set(key, value);
}
function taken(): Record<string, number> {
	try {
		// A damaged one counts for nothing: no setting could be kept otherwise.
		const got: unknown = JSON.parse(localStorage.getItem(TAKEN) ?? '{}');
		return Object.fromEntries(Object.entries(got && typeof got === 'object' ? got : {}).filter((x): x is [string, number] => Number.isFinite(x[1])));
	} catch {
		return {};
	}
}
const inLocal = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};
const tell = (key: string) => listeners.forEach((l) => l(key));

export function readSetting(key: string): string | null {
	return held.get(key) ?? inLocal(key);
}

/** Keeps a setting; null forgets it. */
export function keepSetting(key: string, value: string | null) {
	const alone = known && !held.has(key);
	const at = (last = Math.max(Date.now(), last + 1, (taken()[key] ?? 0) + 1));
	let kept = true;
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
		if (!alone) localStorage.setItem(TAKEN, JSON.stringify({ ...taken(), [key]: at }));
	} catch {
		kept = false;
	}
	when.set(key, at);
	note(key, kept ? null : value);
	loose.delete(key);
	if (kept && alone) {
		// Another tab may have an older choice that neither place took: this one is the later, even where it is what was there before.
		try {
			localStorage.setItem(TAKEN, JSON.stringify({ ...taken(), [key]: at }));
		} catch {
			/* the setting itself is kept */
		}
		channel?.postMessage({ key, value: null, at });
		return;
	}
	channel?.postMessage({ key, value: kept ? null : value, at });
	if (kept || value === null) {
		writing = writing.then(() => store('readwrite', (s) => s.delete(key))).catch(() => {});
		return;
	}
	const now = { at, under: inLocal(key) };
	loose.set(key, now);
	writing = writing
		.then(() => store('readwrite', (s) => s.put({ key, value, at } satisfies Kept)))
		.then(() => loose.get(key) === now && loose.delete(key))
		.catch(() => {});
}

/** Hears of settings that come from the bigger store, or from another tab that has no room for them either. */
export function watchSettings(listener: (key: string) => void) {
	listeners.add(listener);
	if (opened) return;
	opened = true;
	read();
	if (typeof window === 'undefined') return;
	// A page that listens to other tabs can't be kept for the Back button, so it stops while it is away.
	window.addEventListener('pagehide', () => (channel?.close(), (channel = null)));
	window.addEventListener('pageshow', (ev) => ev.persisted && read());
}

let reading: Promise<void> | null = null;
function read() {
	const now = (reading = open().finally(() => reading === now && (reading = null)));
}
/** While the bigger store is still being read, a promise for when it has been: what changes only a part of a setting waits for the whole of it. */
export const stillReading = () => reading;

async function open() {
	newer.clear();
	known = false;
	if (typeof BroadcastChannel !== 'undefined') {
		channel = new BroadcastChannel(CHANNEL);
		channel.onmessage = ({ data }: MessageEvent<{ key: string; value: string | null; at?: number }>) => {
			if ((data.at ?? Infinity) < (when.get(data.key) ?? 0)) return;
			last = Math.max(last, data.at ?? 0);
			when.set(data.key, data.at ?? last);
			loose.delete(data.key);
			note(data.key, data.value);
			tell(data.key);
		};
	}
	const got = await store<Kept[]>('readonly', (s) => s.getAll()).catch(() => null);
	if (!got) return;
	const took = taken();
	last = Math.max(last, ...got.map((x) => x.at ?? 0));
	const all = got.filter((x) => (x.at ?? 0) > (took[x.key] ?? -1));
	known = all.length === got.length;
	// What neither place took is only here, and stays unless another tab has set it since.
	for (const [key, { at, under }] of [...loose]) {
		if ((took[key] ?? 0) > at || inLocal(key) !== under || all.some((x) => x.key === key && (x.at ?? 0) > at)) loose.delete(key);
		else if (!newer.has(key)) keepSetting(key, held.get(key)!);
	}
	const changed = new Set([...held.keys(), ...all.map((x) => x.key)].filter((k) => !newer.has(k)));
	for (const k of changed) held.delete(k);
	for (const { key, value } of all) if (changed.has(key)) held.set(key, value);
	for (const key of changed) {
		// There may be room for it by now.
		if (held.has(key)) keepSetting(key, held.get(key)!);
		tell(key);
	}
}
