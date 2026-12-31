import { keepSetting, onServer, readSetting, watchSettings } from './settings-store';
import { writeKept } from './tabstore';

/**
 * Advanced settings kept on this device, and which of them sit on the screen as quick settings.
 * Only options that change what the canvas shows can be put on the screen.
 *
 * A saved item carries the settings it was made with. While it is open they lie over the person's own,
 * in this tab only: what is changed then changes the item, and the person's own come back when it closes.
 */
export type QuickOption = 'ipaUnder' | 'hideOld' | 'compactEty' | 'showOriginal' | 'fullTrees' | 'bubbles' | 'hideOffensive' | 'allStepMeanings' | 'ownPathOnly' | 'edgePointers' | 'allOrders';
export const QUICK_OPTIONS: QuickOption[] = ['ipaUnder', 'hideOld', 'compactEty', 'showOriginal', 'fullTrees', 'bubbles', 'hideOffensive', 'allStepMeanings', 'ownPathOnly', 'edgePointers', 'allOrders'];
/** Each option's value on a device that hasn't changed it. */
const DEFAULTS: Record<QuickOption, boolean> = {
	ipaUnder: false,
	hideOld: false,
	compactEty: false,
	showOriginal: false,
	fullTrees: false,
	bubbles: true,
	hideOffensive: false,
	allStepMeanings: true,
	ownPathOnly: false,
	edgePointers: true,
	allOrders: false
};

/** What a saved item carries: every option but the one about offensive words, which is always the reader's own choice. */
export type ItemOption = Exclude<QuickOption, 'hideOffensive'>;
export const ITEM_OPTIONS = QUICK_OPTIONS.filter((o): o is ItemOption => o !== 'hideOffensive');
export type ItemSettings = Partial<Record<ItemOption, boolean>>;
const isItemOption = (o: string): o is ItemOption => (ITEM_OPTIONS as string[]).includes(o);

/** The saved item that is open, and its settings. */
interface OpenItem {
	/** Which opening of an item this is: the page that opened it closes only its own. */
	turn: number;
	/** Where this tab keeps them while the item is open, for a reload. */
	store: string;
	/** As the item has them, and as they are now. */
	was: Record<ItemOption, boolean>;
	now: Record<ItemOption, boolean>;
	/** Those on the screen only because they differ from the person's own, and those the person took off. */
	pins: ItemOption[];
	off: ItemOption[];
	/** The order on the screen, once the person has changed it. */
	row: QuickOption[];
}

/** Use tags that "Hide old and dead meanings" leaves out. */
export const OLD_KEYS = ['usage:old', 'usage:dead'];
/** Use tags that mark a meaning as rarely used. */
export const RARE_KEYS = ['usage:rare'];
/** Use tags that "Hide offensive words" leaves out. */
export const OFFENSIVE_KEYS = ['usage:offensive'];

const KEY = 'advanced-settings';

/** Accessibility options; they change no canvas, so they can't be put on the screen. */
export type AccessOption = 'readAloud' | 'voiceInput';
export const ACCESS_OPTIONS: AccessOption[] = ['readAloud', 'voiceInput'];

type Stored = Partial<Record<QuickOption | AccessOption, boolean>> & { quick?: QuickOption[]; v?: number };

function read(): Stored {
	try {
		return JSON.parse(readSetting(KEY) ?? '{}') as Stored;
	} catch {
		return {};
	}
}

class Settings {
	ipaUnder = $state(false);
	hideOld = $state(false);
	/** Etymologies as the top-to-bottom cards rather than circles laid out sideways. */
	compactEty = $state(false);
	/** Meanings in the dictionary's own wording, never machine translated. */
	showOriginal = $state(false);
	/** Etymology trees open with every step of every branch, not "…" for the steps to other words. */
	fullTrees = $state(false);
	/** A word's meanings grouped in bubbles under their headings. */
	bubbles = $state(true);
	/** Leaves out meanings tagged offensive. */
	hideOffensive = $state(false);
	/** Etymology steps list all their meanings, not the first two. */
	allStepMeanings = $state(true);
	/** Etymology trees show only the way to their own word, with no branches to other words. */
	ownPathOnly = $state(false);
	/** Pointers on the canvas edge to things out of view. */
	edgePointers = $state(true);
	/** Sentences on the study board show every valid word order, not only those people commonly use. */
	allOrders = $state(false);
	/** A speaker button beside words and meanings reads them aloud. */
	readAloud = $state(false);
	/** A microphone button in word search boxes. */
	voiceInput = $state(false);
	/** Options on the screen, in the order they were added. */
	quick = $state<QuickOption[]>([]);
	/** The option just put on the screen, for the hint beside the quick settings. */
	justAdded = $state<QuickOption | null>(null);
	/** The person's own choice of each option, whatever an open item shows. */
	private own = $state.raw<Record<QuickOption, boolean>>({ ...DEFAULTS });
	/** The items that are open, the one in use last: for a moment there are two, while one page takes over from another. */
	private items = $state.raw<OpenItem[]>([]);
	private get item(): OpenItem | null {
		return this.items.at(-1) ?? null;
	}
	/** Changes the item in use. */
	private set item(it: OpenItem) {
		this.items = [...this.items.slice(0, -1), it];
	}
	private turns = 0;
	/** An item with other settings than the person's was just opened: the quick settings say so. */
	itemNote = $state(false);
	loaded = false;

	load() {
		if (this.loaded || onServer()) return;
		this.read();
		this.loaded = true;
		// Another tab changed one: the settings are the same in every tab.
		const other = (key: string | null) => (key === KEY || key === null) && this.read();
		if (typeof window !== 'undefined') window.addEventListener('storage', (e) => other(e.key));
		watchSettings(other);
	}

	private read() {
		const s = read();
		const own = { ...DEFAULTS };
		for (const o of QUICK_OPTIONS) own[o] = s[o] ?? DEFAULTS[o];
		// Kept before every meaning showed by default: the old default isn't a choice the person made.
		if ((s.v ?? 1) < 2) own.allStepMeanings = true;
		this.own = own;
		for (const o of ACCESS_OPTIONS) this[o] = s[o] ?? false;
		this.quick = (s.quick ?? []).filter((q) => QUICK_OPTIONS.includes(q));
		this.show();
	}

	/** What shows: the person's own settings, under those of the item that is open. */
	private show() {
		const it = this.item;
		for (const o of QUICK_OPTIONS) this[o] = it && isItemOption(o) ? it.now[o] : this.own[o];
		if (!it) return;
		const more = ITEM_OPTIONS.filter((o) => this.differs(o) && !it.pins.includes(o) && !it.off.includes(o));
		if (more.length) this.item = { ...it, pins: [...it.pins, ...more] };
	}

	/** Before a change: takes in what other tabs have set, or writing this tab's settings would undo it. */
	private fresh() {
		if (this.loaded) this.read();
		else this.load();
	}

	private write() {
		const out: Stored = { quick: this.quick, v: 2 };
		for (const o of QUICK_OPTIONS) out[o] = this.own[o];
		for (const o of ACCESS_OPTIONS) out[o] = this[o];
		keepSetting(KEY, JSON.stringify(out));
	}

	set(option: QuickOption | AccessOption, on: boolean) {
		const it = this.item;
		if (it && isItemOption(option)) {
			// Changed again: it goes back on the screen if it differs, even if it was taken off before.
			this.item = { ...it, now: { ...it.now, [option]: on }, off: it.off.filter((o) => o !== option) };
			writeKept(it.store, JSON.stringify(this.item.now));
			this.show();
			return;
		}
		this.fresh();
		if (option === 'readAloud' || option === 'voiceInput') this[option] = on;
		else {
			this.own = { ...this.own, [option]: on };
			this.show();
		}
		this.write();
	}

	toggle(option: QuickOption) {
		this.set(option, !this[option]);
	}

	/* ---- The settings of the saved item that is open ---- */

	/** The settings as they are now, for an item to carry. */
	forItem(): Record<ItemOption, boolean> {
		return Object.fromEntries(ITEM_OPTIONS.map((o) => [o, this[o]])) as Record<ItemOption, boolean>;
	}

	/** Whether these are the settings in use. An option the item doesn't have can't differ. */
	match(kept: ItemSettings): boolean {
		return ITEM_OPTIONS.every((o) => typeof kept[o] !== 'boolean' || kept[o] === this[o]);
	}

	/**
	 * Puts an item's settings over the person's own until leaveItem(). `now` is how they were left in this
	 * tab before a reload; an option the item was saved without stays as the person has it.
	 */
	openItem(store: string, kept: ItemSettings, now: ItemSettings | null = null): number {
		this.load();
		const full = (from: ItemSettings, under: Record<ItemOption, boolean>) =>
			Object.fromEntries(ITEM_OPTIONS.map((o) => [o, typeof from[o] === 'boolean' ? from[o] : under[o]])) as Record<ItemOption, boolean>;
		const was = full(kept, this.own);
		this.items = [...this.items, { turn: ++this.turns, store, was, now: full(now ?? {}, was), pins: [], off: [], row: [] }];
		this.show();
		this.itemNote = !now && ITEM_OPTIONS.some((o) => this.differs(o));
		return this.turns;
	}

	/** The item was closed: the person's own settings come back, or those of the item another page has open by now. */
	leaveItem(turn: number) {
		const rest = this.items.filter((x) => x.turn !== turn);
		if (rest.length === this.items.length) return;
		this.items = rest;
		if (!rest.length) this.itemNote = false;
		this.show();
	}

	/** The open item was saved with the settings as they are now. */
	keptItem() {
		if (this.item) this.item = { ...this.item, was: this.item.now };
	}

	/** The open item's settings were changed since it was saved. */
	get itemChanged(): boolean {
		const it = this.item;
		return !!it && ITEM_OPTIONS.some((o) => it.was[o] !== it.now[o]);
	}

	/** This option belongs to the item that is open, not to the person's own settings. */
	ofItem(option: QuickOption): boolean {
		return !!this.item && isItemOption(option);
	}

	/** The open item has this option set otherwise than the person has. */
	differs(option: QuickOption): boolean {
		return !!this.item && isItemOption(option) && this.item.now[option] !== this.own[option];
	}

	/** What is on the screen: the person's own choice of options, then those in which the open item differs. */
	get onScreen(): QuickOption[] {
		const it = this.item;
		if (!it) return this.quick;
		const all = [...this.quick, ...it.pins.filter((o) => !this.quick.includes(o))];
		const first = it.row.filter((o) => all.includes(o));
		return [...first, ...all.filter((o) => !first.includes(o))];
	}

	/** Moves an option on the screen to another place in the row. */
	moveQuick(option: QuickOption, to: number) {
		this.fresh();
		const all = this.onScreen;
		const rest = all.filter((q) => q !== option);
		const at = Math.max(0, Math.min(rest.length, to));
		if (rest.length === all.length || all.indexOf(option) === at) return;
		const row = [...rest.slice(0, at), option, ...rest.slice(at)];
		if (this.item) this.item = { ...this.item, row };
		this.quick = row.filter((q) => this.quick.includes(q));
		this.write();
	}

	/** Puts an option on the screen, or takes it off. */
	setQuick(option: QuickOption, on: boolean) {
		this.fresh();
		const it = this.item;
		if (!on && it && isItemOption(option)) this.item = { ...it, pins: it.pins.filter((o) => o !== option), off: [...it.off, option] };
		if (!on && this.justAdded === option) this.justAdded = null;
		if (on === this.quick.includes(option)) return;
		this.quick = on ? [...this.quick, option] : this.quick.filter((q) => q !== option);
		if (on) this.justAdded = option;
		this.write();
	}
}

export const settings = new Settings();
