/**
 * What the person saved, kept on this device: whole diagrams and canvases (with where each circle
 * was), single elements (a word, a word in other languages, a meaning) and, later, etymologies.
 * Opening one goes back to the screen it came from, as it was saved.
 */
import type { Screen } from './board';
import { nowIds } from './ids';
import { onServer } from './settings-store';
import type { ItemSettings } from './settings.svelte';
import { keep } from './tabstore';

export type SavedType = 'diagram' | 'canvas' | 'element' | 'etymology';
export type ElementKind = 'word' | 'across' | 'meaning' | 'note';

export interface SavedItem {
	id: string;
	type: SavedType;
	kind?: ElementKind;
	title: string;
	/** The language of the title when it is a word. */
	lang?: string;
	/** Screen and address to open it on. */
	screen: Screen;
	query: string;
	/** Positions and sizes (and a canvas's notes and shapes), as the screen stores them. */
	layout?: unknown;
	/** The canvas as one string when it was saved, to tell whether it has changed since. */
	sig?: string;
	/** A note's text, or an etymology tree as the person left it. */
	text?: string;
	ety?: unknown;
	/** The settings it was made with, which it opens with. Items saved before they were kept open with the person's own. */
	settings?: ItemSettings;
	/** A small picture of a diagram or canvas, for the grid on the Saved screen. */
	preview?: SavedPreview;
	at: string;
	/** When it was saved the last times before this one: whether whoever saved it knew of another tab's version. */
	after?: string[];
}

/** Circles (place, size, kind and name) and notes, shapes and trees (place, size, kind and text) in world units. */
export interface SavedPreview {
	c: { x: number; y: number; r: number; k: string; t: string }[];
	e: { k: string; x: number; y: number; w: number; h: number; t?: string }[];
}

const KEY = 'saved-items';

/** An id for a saved thing, different on every device. */
export const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** How many saves before it an item remembers. */
const MEMORY = 5;
const after = (was: SavedItem | undefined) => (was ? [...(was.after ?? []), was.at].slice(-MEMORY) : undefined);

/** What is in an item, its settings with it, whatever it is called and whenever it was saved. */
export const contentOf = (x: SavedItem) => JSON.stringify([x.query, x.layout, x.text, x.ety, ...(x.settings ? [x.settings] : [])]);

/** How long another tab's list may still have been written without knowing of a change made here, in ms. */
const CROSSING = 1000;

class Saved {
	items = $state<SavedItem[]>([]);
	loaded = false;
	/** The list as it was last read or written: whether another tab has changed it since. */
	private kept: string | null = null;
	/** Things this tab changed in the last moments: when they were saved before each change, and as they are now (null: not there). */
	private recent = new Map<string, { was: (string | null)[]; now: SavedItem | null; when: number }>();
	/** The thing open on its own screen, as it was when it was opened: it stays there if another tab deletes it. */
	held = $state.raw<SavedItem | null>(null);
	/** The name of a thing that was changed here and in another tab, and is now there twice. */
	twice = $state('');

	load() {
		if (this.loaded || onServer()) return;
		this.read();
		this.loaded = true;
		// Another tab saved or deleted something: show it here too.
		window.addEventListener('storage', (e) => (e.key === KEY || e.key === null) && this.read());
	}

	private read() {
		try {
			this.kept = localStorage.getItem(KEY);
			this.items = JSON.parse(nowIds(this.kept ?? '[]')) as SavedItem[];
		} catch {
			this.items = [];
		}
		this.crossed();
	}

	/**
	 * Two tabs that write at the same moment each write their own list, and the later one stands. The tab
	 * whose change it lacks makes the change again. A thing changed there too, knowing of this one, stays;
	 * not knowing of it, both versions are kept.
	 */
	private crossed() {
		let list = this.items;
		for (const [id, c] of this.recent) {
			if (Date.now() - c.when > CROSSING) {
				this.recent.delete(id);
				continue;
			}
			const there = list.find((x) => x.id === id);
			const unknown = !!there && !!c.now && (there.at === c.now.at || (!there.after?.includes(c.now.at) && !!there.after?.some((at) => c.was.includes(at))));
			if (unknown && contentOf(there) !== contentOf(c.now!)) {
				this.recent.delete(id);
				const [last, first] = c.now!.at > there.at ? [c.now!, there] : [there, c.now!];
				const other = this.beside(first);
				list = [other, ...list.map((x) => (x.id === id ? { ...last, after: [...(last.after ?? []), first.at].slice(-MEMORY) } : x))];
				this.twice = last.title;
				continue;
			}
			if (there?.at === c.now?.at || !c.was.includes(there?.at ?? null)) continue;
			if (!c.now) list = list.filter((x) => x.id !== id);
			else if (there) list = list.map((x) => (x.id === id ? c.now! : x));
			else list = [c.now, ...list];
		}
		if (list === this.items) return;
		this.items = list;
		this.write();
	}

	/** Notes a change made here, in case another tab's list crosses with it. */
	private changed(id: string, was: SavedItem | undefined, now: SavedItem | null) {
		const before = this.recent.get(id);
		const known = before && Date.now() - before.when < CROSSING ? before.was : [];
		this.recent.set(id, { was: [...known, was?.at ?? null], now: now && ($state.snapshot(now) as SavedItem), when: Date.now() });
	}

	/** An earlier version of a thing, as a thing of its own: it keeps the time it was saved. */
	private beside(x: SavedItem): SavedItem {
		const out = { ...x, id: newId(), title: `${x.title} (2)` };
		this.changed(out.id, undefined, out);
		return out;
	}

	/** Before a change: takes in what another tab has written, or writing this tab's list would undo it. */
	fresh() {
		this.load();
		try {
			if (localStorage.getItem(KEY) !== this.kept) this.read();
		} catch {
			/* private mode: this tab's list is all there is */
		}
	}

	private write(): boolean {
		try {
			const text = JSON.stringify(this.items);
			keep(KEY, text);
			this.kept = text;
			return true;
		} catch {
			/* private mode or full: nothing more to keep */
			return false;
		}
	}

	/** Saves an item; saving the same thing again only moves it to the top. */
	add(item: Omit<SavedItem, 'id' | 'at'>): SavedItem {
		this.fresh();
		const same = this.items.find((x) => sameItem(x, item));
		const out: SavedItem = { ...item, id: same?.id ?? newId(), at: new Date().toISOString(), after: after(same) };
		this.changed(out.id, same, out);
		this.items = [out, ...this.items.filter((x) => x.id !== out.id)];
		this.write();
		return out;
	}

	get(id: string): SavedItem | undefined {
		this.load();
		return this.items.find((x) => x.id === id);
	}

	/**
	 * Changes a saved item in place, keeping its place in the list. `both`: what it held until now comes from
	 * another tab and stays, as an item of its own beside it.
	 */
	update(id: string, patch: Partial<Omit<SavedItem, 'id'>>, both = false) {
		this.fresh();
		const was = this.items.find((x) => x.id === id);
		if (!was) return;
		const now = { ...was, ...patch, at: new Date().toISOString(), after: after(was) };
		this.changed(id, was, now);
		const other = both ? [this.beside(was)] : [];
		this.items = this.items.flatMap((x) => (x.id === id ? [now, ...other] : [x]));
		this.write();
	}

	/** Saves a thing under its own id: one that was deleted while it was open. */
	put(item: SavedItem) {
		this.fresh();
		const was = this.items.find((x) => x.id === item.id);
		const out = { ...item, at: new Date().toISOString(), after: after(was ?? item) };
		this.changed(out.id, was, out);
		this.items = [out, ...this.items.filter((x) => x.id !== out.id)];
		this.write();
	}

	/** Whether this thing is saved as it is now. */
	has(item: Omit<SavedItem, 'id' | 'at'>): boolean {
		this.load();
		return this.items.some((x) => sameItem(x, item));
	}

	remove(id: string) {
		this.fresh();
		this.changed(id, this.items.find((x) => x.id === id), null);
		this.items = this.items.filter((x) => x.id !== id);
		this.write();
	}

	of(type: SavedType): SavedItem[] {
		return this.items.filter((x) => x.type === type);
	}
}

/** The same saved thing: an element by its address; a note or tree by its content too; a canvas by its state. */
export function sameItem(x: Omit<SavedItem, 'id' | 'at'>, y: Omit<SavedItem, 'id' | 'at'>): boolean {
	if (x.type !== y.type || x.kind !== y.kind) return false;
	if (x.type === 'element' && x.kind === 'note') return x.text === y.text;
	if (x.type === 'element') return x.query === y.query;
	if (x.type === 'etymology') return x.query === y.query && JSON.stringify(x.ety ?? null) === JSON.stringify(y.ety ?? null);
	return !!x.sig && x.sig === y.sig && x.screen === y.screen;
}

export const saved = new Saved();

export type SortOrder = 'newest' | 'name' | 'kind';
const KIND_ORDER: ElementKind[] = ['word', 'across', 'meaning', 'note'];

/** Saved elements in the chosen order; ties keep the newest first. */
export function sortItems(items: SavedItem[], order: SortOrder): SavedItem[] {
	const newest = (a: SavedItem, b: SavedItem) => b.at.localeCompare(a.at);
	const list = [...items];
	if (order === 'name') return list.sort((a, b) => a.title.localeCompare(b.title) || newest(a, b));
	if (order === 'kind') return list.sort((a, b) => KIND_ORDER.indexOf(a.kind ?? 'word') - KIND_ORDER.indexOf(b.kind ?? 'word') || newest(a, b));
	return list.sort(newest);
}
