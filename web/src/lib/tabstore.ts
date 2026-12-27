/**
 * Each tab's own canvases, kept on this device: two tabs of the app don't write over each other's.
 *
 * What a tab keeps lies under its own name ("tab:<name>:<key>"), and the name in the tab's session, so
 * a reload finds it. The latest canvas of any tab is also under the plain key, where a new tab starts
 * from. When a tab closes, its canvases wait: the next tab opened without words in its address takes
 * over the last one closed, the one after it the one before, and so on.
 */
import { nowIds } from './ids';

interface Tab {
	/** The page that has it open. */
	owner: string;
	/** When it was closed; 0 while it is open. */
	closed: number;
	/** When its page last said it was there. */
	seen: number;
	/** It holds only what it took from another tab: nothing to bring back. */
	copy?: boolean;
}

const TAB = 'tab:';
const CALL = 'tabs-call';
/** The most closed tabs whose canvases are kept. */
const KEEP = 8;
/** Kept per tab: each screen's circles, places, example and what it was saved as, and an open item's settings. */
const CANVAS = /^(screen|layout|example|saved-sig|settings):|^compare-layout$/;
/** A saved item's canvas while it is open: of no use to a new tab. */
const ITEM = /^[a-z-]+:saved:/;

const page = Math.random().toString(36).slice(2, 10);
let names = 0;
const newName = () => Date.now().toString(36) + page.slice(0, 4) + (names++ || '');
let name = '';
let started = false;
/** The canvases as this tab began, when they were another tab's. */
let began: string | null = null;
/** This tab's canvases as it last kept them: what lies under its name can be another tab's by now. */
const own = new Map<string, string>();
/** In the tab's session, while it shows another site: its canvases, should another tab take them meanwhile. */
const AWAY = 'tab-away';
interface Away {
	owner: string;
	copy: boolean;
	own: [string, string][];
}
/** Told when another tab took this one's canvases over, thinking it closed. */
let onlost: () => void = () => {};

const local = (key: string) => localStorage.getItem(key);
const metaOf = (n: string): Tab | null => {
	try {
		return JSON.parse(local(TAB + n) ?? 'null') as Tab | null;
	} catch {
		return null;
	}
};
const setMeta = (n: string, t: Tab) => keep(TAB + n, JSON.stringify(t));
const allKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!);
/** Every tab the device knows, open or closed. */
function tabs(): { n: string; t: Tab }[] {
	return allKeys()
		.filter((k) => k.startsWith(TAB) && !k.slice(TAB.length).includes(':'))
		.map((k) => ({ n: k.slice(TAB.length), t: metaOf(k.slice(TAB.length))! }))
		.filter((x) => x.t);
}
const keysOf = (n: string) => allKeys().filter((k) => k.startsWith(`${TAB}${n}:`));
function drop(n: string) {
	for (const k of keysOf(n)) localStorage.removeItem(k);
	localStorage.removeItem(TAB + n);
}
/** Closed tabs, the last one closed first. */
const closed = () => tabs().filter((x) => x.t.closed && x.n !== name).sort((a, b) => b.t.closed - a.t.closed);

/** What is on a tab's canvases, whatever they were looked at from. */
function contents(n: string): string {
	const out: unknown[] = [];
	for (const k of keysOf(n).sort()) {
		const key = k.slice(TAB.length + n.length + 1);
		if (ITEM.test(key)) continue;
		if (key.startsWith('screen:')) out.push([key, local(k)]);
		if (!key.startsWith('layout:')) continue;
		const v = JSON.parse(local(k) ?? '{}') as { circles?: { id: string; x: number; y: number; s?: number }[]; extras?: unknown[]; moves?: object };
		const circles = (v.circles ?? []).map((c) => [c.id, Math.round(c.x), Math.round(c.y), c.s ?? 1]);
		if (circles.length || v.extras?.length) out.push([key, circles, v.extras ?? [], v.moves ?? {}]);
	}
	return JSON.stringify(out);
}

function copyFrom(prefix: string, keys: string[]) {
	for (const k of keys) keep(`${TAB}${name}:${k.slice(prefix.length)}`, local(k)!);
}
/** What a copy starts with, once the example that isn't the person's own has been taken off it. */
const begin = () => queueMicrotask(() => (began = contents(name)));
const mine = (more: Partial<Tab> = {}): Tab => ({ owner: page, closed: 0, seen: Date.now(), ...more });

/** Finds this tab's canvases, or the ones it starts with. False where nothing can be kept. */
function start(): boolean {
	if (started) return !!name;
	started = true;
	if (typeof localStorage === 'undefined' || typeof sessionStorage === 'undefined' || typeof window === 'undefined') return false;
	try {
		const was = sessionStorage.getItem('tab');
		const old = was ? metaOf(was) : null;
		const away = JSON.parse(sessionStorage.getItem(AWAY) ?? 'null') as Away | null;
		sessionStorage.removeItem(AWAY);
		const last = closed().find((x) => !x.t.copy);
		if (away && old?.owner !== away.owner) {
			// Back from another site, and another tab has had these canvases since.
			name = newName();
			for (const [k, v] of away.own) keep(`${TAB}${name}:${k}`, v);
			if (away.copy) begin();
		} else if (was && old && (old.closed || away)) {
			// This tab, reloaded or opened again.
			name = was;
			if (old.copy || away?.copy) begin();
		} else if (!was && last && !location.search) name = last.n;
		else {
			name = newName();
			// A tab made as a copy of an open one starts with its canvases; any other with the latest.
			if (was && old) copyFrom(`${TAB}${was}:`, keysOf(was));
			else copyFrom('', allKeys().filter((k) => CANVAS.test(k) && !ITEM.test(k)));
			begin();
		}
		for (const k of keysOf(name)) own.set(k.slice(TAB.length + name.length + 1), local(k)!);
		setMeta(name, mine());
		sessionStorage.setItem('tab', name);
	} catch {
		name = '';
		return false;
	}
	window.addEventListener('pagehide', () => {
		const here = metaOf(name)?.owner === page;
		const copy = here && began !== null && contents(name) === began;
		try {
			if (here) setMeta(name, mine({ closed: Date.now(), copy }));
		} catch {
			/* a full device: its next page finds it by the session all the same */
		}
		try {
			sessionStorage.setItem(AWAY, JSON.stringify({ owner: page, copy, own: [...own] } satisfies Away));
		} catch {
			/* no room: then only what is under the tab's name comes back */
		}
	});
	window.addEventListener('pageshow', (ev) => ev.persisted && back());
	document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && back());
	window.addEventListener('storage', (ev) => ev.key === CALL && ev.newValue && metaOf(name)?.owner === page && !metaOf(name)!.closed && setMeta(name, mine()));
	setTimeout(tidy, 3000);
	return true;
}

/** The page is in use again after it was away. Meanwhile another tab may have taken its canvases for a closed one's. */
function back() {
	sessionStorage.removeItem(AWAY);
	const now = metaOf(name);
	if (now?.owner === page) {
		if (now.closed) setMeta(name, mine());
		return;
	}
	name = newName();
	began = null;
	setMeta(name, mine());
	for (const [k, v] of own) {
		try {
			keep(`${TAB}${name}:${k}`, v);
		} catch {
			/* no room for this one */
		}
	}
	sessionStorage.setItem('tab', name);
	onlost();
}

/**
 * Puts the closed tabs in order. One that crashed never said it closed: the open ones are called, and
 * those that don't answer are taken for closed.
 */
function tidy() {
	const called = Date.now();
	try {
		if (tabs().some((x) => x.n !== name && !x.t.closed)) localStorage.setItem(CALL, String(called));
	} catch {
		return;
	}
	setTimeout(() => {
		for (const { n, t } of tabs()) if (n !== name && !t.closed && t.seen < called) setMeta(n, { ...t, closed: Math.max(1, t.seen) });
		let kept = 0;
		const own = contents(name);
		for (const { n, t } of closed()) {
			const has = contents(n);
			// Copies wait a moment, for a tab that is only being reloaded.
			const spare = (t.copy || has === '[]' || has === own) && called - t.closed > 60_000;
			if (spare || ++kept > KEEP) drop(n);
		}
	}, 1500);
}

/** Gives up the canvases of the tab closed longest ago, to make room. False when there are none. */
export function makeRoom(): boolean {
	const oldest = closed().at(-1);
	if (oldest) drop(oldest.n);
	return !!oldest;
}

/** Keeps a value, giving up closed tabs' canvases while the device has no room for it. */
export function keep(key: string, value: string) {
	for (;;) {
		try {
			localStorage.setItem(key, value);
			return;
		} catch (e) {
			if (!makeRoom()) throw e;
		}
	}
}

export function onLost(tell: () => void) {
	onlost = tell;
}

/** A value kept on this device: this tab's own if it belongs to a canvas, every tab's otherwise. */
export function readKept(key: string): string | null {
	try {
		if (!CANVAS.test(key)) return local(key);
		const kept = start() ? local(`${TAB}${name}:${key}`) : local(key);
		return kept && nowIds(kept);
	} catch {
		return null;
	}
}

/** Keeps a value, or forgets it (null). False when it can't be kept: private mode, or no room. */
export function writeKept(key: string, value: string | null): boolean {
	try {
		const canvas = CANVAS.test(key) && start();
		if (canvas) {
			// Another tab took this one's canvases for a closed one's, while this page stood still: from here on they are two.
			if (metaOf(name)?.owner !== page) back();
			if (value === null) own.delete(key);
			else own.set(key, value);
		}
		const to = canvas ? [`${TAB}${name}:${key}`, ...(ITEM.test(key) ? [] : [key])] : [key];
		for (const k of to) {
			if (value === null) localStorage.removeItem(k);
			else keep(k, value);
		}
		return true;
	} catch {
		return false;
	}
}
