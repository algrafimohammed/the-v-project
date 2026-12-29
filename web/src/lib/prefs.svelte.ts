import { LOCALES, type Lang } from './i18n';
import { keepSetting, readSetting, watchSettings } from './settings-store';
import { onLost, readKept as read, writeKept as write } from './tabstore';
import { boardQuery, EXAMPLES, parseBoard, PATHS, type Ref, type Screen } from './board';

export type { Screen };
export type StoreKey = Key;

/**
 * Choices kept on this device: the languages the person uses and each canvas's last state.
 * Canvases are always kept, each tab its own (tabstore.ts) and each screen its own; the Canvas screen is where every kind mixes.
 * A saved item opened on the Saved screen keeps its own canvas too, under "saved:<id>".
 */
type Key = Screen | `saved:${string}`;

const LANGS = 'saved-langs';

class Prefs {
	saved = $state<Lang[]>([]);
	/** The query string of each canvas's last state, e.g. "?w=en:eye,ar:عين". */
	screens = $state<Partial<Record<Key, string>>>({});
	loaded = $state(false);

	load() {
		if (this.loaded) return;
		this.readLangs();
		// Another tab saved a language or took one off.
		const other = (key: string | null) => (key === LANGS || key === null) && this.readLangs();
		window.addEventListener('storage', (e) => other(e.key));
		watchSettings(other);
		onLost(() => {
			for (const [k, q] of Object.entries(this.screens)) write(`screen:${k}`, q || null);
		});
		const screens: Partial<Record<Key, string>> = {};
		// Canvases kept before the example was marked: one that is only the example goes too, once.
		const first = !read('examples-marked');
		write('examples-marked', '1');
		for (const s of ['compare', 'across', 'meaning', 'canvas'] as Screen[]) {
			const q = read(`screen:${s}`);
			if (!q) continue;
			const tried = read(`example:${s}`);
			write(`example:${s}`, null);
			if ((first || tried) && this.onlyExample(s, q, tried)) write(`screen:${s}`, null);
			else screens[s] = q;
		}
		this.screens = screens;
		this.loaded = true;
	}

	private readLangs() {
		const langs = (readSetting(LANGS) ?? '').split(',').filter((l): l is Lang => (LOCALES as readonly string[]).includes(l));
		this.saved = LOCALES.filter((l) => langs.includes(l));
	}

	/** The tip's example was pressed on this screen: what it puts there is not kept for the next visit. */
	markExample(s: Screen, query: string) {
		write(`example:${s}`, query);
	}
	/** The person changed something on it: it is their own canvas now, and kept as any other. */
	keepExample(s: Screen) {
		write(`example:${s}`, null);
	}

	/** The tip's example with nothing added to it isn't the person's own canvas: the next visit starts empty. */
	private onlyExample(s: Screen, q: string, marked: string | null): boolean {
		// Older versions marked it without saying what it was, or not at all.
		const old = !marked || marked === '1';
		const example = old ? EXAMPLES[s] : parseBoard(marked, s);
		const ids = (refs: Ref[]) => refs.map((r) => `${r.kind}:${r.id}:${r.l ?? ''}`).join();
		if (!example?.length || ids(parseBoard(q, s)) !== ids(example)) return false;
		const kept = this.layout<{ extras?: unknown[]; moves?: object; circles?: { y: number; s?: number }[] }>(s);
		if (kept?.extras?.length || Object.keys(kept?.moves ?? {}).length) return false;
		// Those didn't notice a circle moved or resized either; the app puts the example's in one line, at their own size.
		return !old || !kept?.circles?.some((c) => c.y || (c.s ?? 1) !== 1);
	}

	toggleLang(l: Lang) {
		this.readLangs();
		const set = new Set(this.saved);
		if (set.has(l)) set.delete(l);
		else set.add(l);
		this.saved = LOCALES.filter((x) => set.has(x));
		keepSetting(LANGS, this.saved.join(','));
	}

	clearLangs() {
		this.saved = [];
		keepSetting(LANGS, null);
	}

	/** Where a screen's canvas is kept. */
	key(screen: Key): Key {
		return screen;
	}

	/** Remembers a canvas's state; an empty query clears it. */
	remember(screen: Key, query: string) {
		const k = this.key(screen);
		if ((this.screens[k] ?? '') === query) return;
		this.screens = { ...this.screens, [k]: query || undefined };
		write(`screen:${k}`, query || null);
	}

	/** The saved state to restore when a canvas opens without one in its address. */
	restore(screen: Key): string {
		return this.screens[this.key(screen)] ?? '';
	}

	/** Circle positions and sizes for a screen's canvas. */
	layout<T>(screen: Key): T | null {
		const k = this.key(screen);
		return this.getJSON<T>(`layout:${k}`) ?? (k === 'compare' ? this.getJSON<T>('compare-layout') : null);
	}
	setLayout(screen: Key, value: unknown) {
		this.setJSON(`layout:${this.key(screen)}`, value);
	}

	/** Where an open item's settings are kept, for a reload. */
	settingsKey = (screen: Key) => `settings:${screen}`;

	/** Forgets a saved item's own canvas once it is closed. */
	forget(screen: Key) {
		this.setJSON(`layout:${screen}`, null);
		this.setJSON(`saved-sig:${screen}`, null);
		write(this.settingsKey(screen), null);
		if (this.screens[screen] !== undefined) this.screens = { ...this.screens, [screen]: undefined };
		write(`screen:${screen}`, null);
	}

	/** Saved languages first, then the rest, keeping the usual order within each. */
	order(langs: readonly Lang[] = LOCALES): Lang[] {
		return [...langs.filter((l) => this.saved.includes(l)), ...langs.filter((l) => !this.saved.includes(l))];
	}

	/** Only the saved languages, or every language when none is saved. */
	shown(langs: readonly Lang[] = LOCALES): Lang[] {
		return this.saved.length ? langs.filter((l) => this.saved.includes(l)) : [...langs];
	}

	/** Extra state a canvas keeps on this device but not in its address, such as circle positions. */
	getJSON<T>(key: string): T | null {
		const raw = read(key);
		if (!raw) return null;
		try {
			return JSON.parse(raw) as T;
		} catch {
			return null;
		}
	}
	/** Whether it could be kept. */
	setJSON(key: string, value: unknown): boolean {
		return write(key, value === null ? null : JSON.stringify(value));
	}
}

export const prefs = new Prefs();

/** Address of a screen's canvas with one more circle on it, after what that canvas already holds. */
export function addHref(base: string, locale: string, screen: Screen, ref: Ref): string {
	const kept = parseBoard(prefs.restore(screen), screen);
	return `${base}/${locale}/${PATHS[screen]}${boardQuery([...kept, ref])}`;
}
