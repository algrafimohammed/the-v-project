/**
 * Where the person's settings are kept. The usual place is localStorage, which the page can read before it
 * is drawn. It is small, and saved canvases can fill it: a setting it has no room for goes to the browser's
 * bigger store (IndexedDB) instead, and back once there is room. Where the browser keeps nothing at all, a
 * setting lasts as long as the page.
 *
 * A setting is in the bigger store only while localStorage couldn't take it, so the one there is the newer.
 */
import { deviceStore } from './device-db';

type Kept = { key: string; value: string };
const store = deviceStore('settings', 'kept', 'key');
const CHANNEL = 'settings-kept';

/** Settings localStorage has not taken. */
const held = new Map<string, string>();
/** Settings changed since this page opened, here or in another tab: the bigger store may still have an older one. */
const newer = new Set<string>();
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
const tell = (key: string) => listeners.forEach((l) => l(key));

export function readSetting(key: string): string | null {
	if (held.has(key)) return held.get(key)!;
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Keeps a setting; null forgets it. */
export function keepSetting(key: string, value: string | null) {
	const was = held.has(key);
	let kept = true;
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		kept = false;
	}
	note(key, kept ? null : value);
	if (kept && !was && known) return;
	channel?.postMessage({ key, value: kept ? null : value });
	writing = writing.then(() => (kept || value === null ? store('readwrite', (s) => s.delete(key)) : store('readwrite', (s) => s.put({ key, value } satisfies Kept)))).catch(() => {});
}

/** Hears of settings that come from the bigger store, or from another tab that has no room for them either. */
export function watchSettings(listener: (key: string) => void) {
	listeners.add(listener);
	if (opened) return;
	opened = true;
	void open();
	if (typeof window === 'undefined') return;
	// A page that listens to other tabs can't be kept for the Back button, so it stops while it is away.
	window.addEventListener('pagehide', () => (channel?.close(), (channel = null)));
	window.addEventListener('pageshow', (ev) => ev.persisted && void open());
}

async function open() {
	newer.clear();
	if (typeof BroadcastChannel !== 'undefined') {
		channel = new BroadcastChannel(CHANNEL);
		channel.onmessage = ({ data }: MessageEvent<{ key: string; value: string | null }>) => {
			note(data.key, data.value);
			tell(data.key);
		};
	}
	const all = await store<Kept[]>('readonly', (s) => s.getAll()).catch(() => null);
	known = true;
	if (!all) return;
	const changed = new Set([...held.keys(), ...all.map((x) => x.key)].filter((k) => !newer.has(k)));
	for (const k of changed) held.delete(k);
	for (const { key, value } of all) if (changed.has(key)) held.set(key, value);
	for (const key of changed) {
		// There may be room for it by now.
		if (held.has(key)) keepSetting(key, held.get(key)!);
		tell(key);
	}
}
