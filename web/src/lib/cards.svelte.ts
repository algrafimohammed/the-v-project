import { tick } from 'svelte';
import { onServer } from './settings-store';
import type { EtyForm } from './etymology';

export type CardKind = 'word' | 'meaning' | 'root' | 'step' | 'sentence';
/** How much larger than usual each kind of card is, 1 as built. */
type Sizes = Partial<Record<CardKind, number>>;
/** The size the person gave each kind of card, text and all, kept on this device; empty until they resize one. */
class CardSize {
	of = $state<Sizes>({});
	/** Sizes being given in this tab, not kept yet. */
	private now: Sizes = {};
	private loaded = false;
	load() {
		if (this.loaded || onServer()) return;
		this.loaded = true;
		this.of = this.stored();
		// A size given in another tab counts here too.
		if (typeof window !== 'undefined') window.addEventListener('storage', (e) => (e.key === 'card-size' || e.key === null) && (this.of = { ...this.stored(), ...this.now }));
	}
	private stored(): Sizes {
		try {
			// Before, a card's sides were kept instead; those say nothing of its text.
			const got = JSON.parse(localStorage.getItem('card-size') ?? '{}') ?? {};
			return Object.fromEntries(Object.entries(got).filter(([, z]) => typeof z === 'number' && z > 0));
		} catch {
			return {};
		}
	}
	set(kind: CardKind, z: number) {
		// Against the zoom it was given at (cardZoom, 0.75 to 1.35): half to three times on the screen is this much.
		this.of[kind] = this.now[kind] = Math.round(Math.min(3 / 0.75, Math.max(0.5 / 1.35, z)) * 100) / 100;
	}
	z(kind: CardKind): number {
		return this.of[kind] ?? 1;
	}
	keep() {
		this.of = { ...this.stored(), ...this.now };
		try {
			localStorage.setItem('card-size', JSON.stringify(this.of));
			this.now = {};
		} catch {
			/* private mode: for this visit only */
		}
	}
}
export const cardSize = new CardSize();

/** A card opens a little smaller on a canvas zoomed out and larger on one zoomed in, as what it is about is; always readable. */
export const cardZoom = (k: number) => Math.min(1.35, Math.max(0.75, Math.sqrt(k)));
/** A computer: a card shows all it says there. On a phone a long one scrolls. */
export const roomy = () => typeof matchMedia !== 'undefined' && !matchMedia('(pointer: coarse), (max-width: 640px)').matches;

/** One step of an etymology as its card tells it. */
export interface StepInfo {
	form: Omit<EtyForm, 'e'>;
	/** What it became, and what it came from: the word, its language and how the one passed to the other. */
	outs: { t: string; l: string; kinds: string[] }[];
	ins: { t: string; l: string; kinds: string[] }[];
	/** What its own tree goes by, when it can have one. */
	tree: string | null;
	/** Where it is recorded, when that isn't Wiktionary. */
	src?: string;
}

/** What a card that stays on the canvas is about, and how it is drawn: kept with the canvas, so it is there without its circle. */
export interface CardItem {
	k: Exclude<CardKind, 'root' | 'sentence'>;
	/** The word's id, the meaning's, or a step's language and form. */
	id: string;
	/** For a step of an etymology: all it says. */
	step?: StepInfo;
	/** For a word opened from a meaning: that meaning. */
	c?: string;
	/** For a meaning: the words it was opened from. */
	words?: string[];
	/** World units for each of its own pixels: it is as large as it was when pressed open, at that zoom. */
	s: number;
	/** Its width, and on a phone the height the screen left it, in its own pixels. */
	w: number;
	h?: number;
}
/**
 * What an item of the canvas that opens a card stands for, from its id: "w:" and "k:" name a circle, "m:" a
 * meaning and its circles, "p:" a circle and a meaning, "v:" a circle, a meaning and a word, "s:" a tree and a step. A meaning only
 * one word has holds a | in its own id (en:eye|noun|16qldg0), so only the first and the last | part the id.
 */
export function cardIdParts(id: string): { uids: string[]; concept?: string; word?: string } {
	const body = id.slice(2);
	const first = body.indexOf('|');
	const last = body.lastIndexOf('|');
	if (id.startsWith('m:')) return last < 0 ? { uids: [], concept: body } : { uids: body.slice(last + 1).split('+'), concept: body.slice(0, last) };
	if (id.startsWith('p:') && first >= 0) return { uids: [body.slice(0, first)], concept: body.slice(first + 1) };
	if (id.startsWith('v:') && last > first) return { uids: [body.slice(0, first)], concept: body.slice(first + 1, last), word: body.slice(last + 1) };
	return { uids: [body] };
}

export const cardKey = (c: Pick<CardItem, 'k' | 'id'>) => `${c.k}:${c.id}`;

type Box = { x: number; y: number; w: number; h: number };
/**
 * Where a new card goes: as near as it can to where it opened, on the screen and off the other cards.
 * With no such place it lies over them a head's height (step) lower, so theirs can still be reached.
 */
export function clearOfCards(b: Box, others: Box[], seen: Box, gap: number, step: number): { x: number; y: number } {
	const hits = (x: number, y: number) => others.some((o) => x < o.x + o.w + gap * 0.99 && x + b.w + gap * 0.99 > o.x && y < o.y + o.h + gap * 0.99 && y + b.h + gap * 0.99 > o.y);
	const inside = (x: number, y: number) => x >= seen.x && y >= seen.y && x + b.w <= seen.x + seen.w && y + b.h <= seen.y + seen.h;
	if (!hits(b.x, b.y)) return { x: b.x, y: b.y };
	const xs = [b.x, ...others.flatMap((o) => [o.x - b.w - gap, o.x + o.w + gap])];
	const ys = [b.y, ...others.flatMap((o) => [o.y - b.h - gap, o.y + o.h + gap])];
	const free = xs
		.flatMap((x) => ys.map((y) => ({ x, y, d: Math.hypot(x - b.x, y - b.y) })))
		.filter((p) => inside(p.x, p.y) && !hits(p.x, p.y))
		.sort((p, q) => p.d - q.d)[0];
	if (free) return { x: free.x, y: free.y };
	let y = b.y;
	for (let n = 0; n < 12 && others.some((o) => Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.y - y) < step * 0.9); n++) y += step;
	return { x: b.x, y };
}

export type Side = 'above' | 'below' | 'left' | 'right';

interface Rect {
	left: number;
	top: number;
	right: number;
	bottom: number;
	width: number;
	height: number;
}

/**
 * Puts a card next to its anchor on the side facing away from `centre` (the middle of
 * the diagram the anchor belongs to), so it covers as little of the diagram as it can:
 * a meaning near the top gets its card above it, one on the right gets it to the right.
 * Falls back to the other sides when there is no room, or when the card would cover `bar`
 * (the stage's row of buttons). All values are in stage pixels.
 */
export function placeOutward(
	a: Rect,
	s: Rect,
	centre: { x: number; y: number } | null,
	w: number,
	h: number,
	gap = 10,
	bar: Rect | null = null
): { x: number; y: number; side: Side } {
	const ax = a.left + a.width / 2;
	const ay = a.top + a.height / 2;
	const dx = centre ? ax - centre.x : 1;
	const dy = centre ? ay - centre.y : 0;
	const horizontal: Side = dx >= 0 ? 'right' : 'left';
	const vertical: Side = dy >= 0 ? 'below' : 'above';
	const flip = (x: Side): Side => ({ above: 'below', below: 'above', left: 'right', right: 'left' })[x] as Side;
	const prefs: Side[] =
		Math.abs(dx) >= Math.abs(dy)
			? [horizontal, vertical, flip(vertical), flip(horizontal)]
			: [vertical, horizontal, flip(horizontal), flip(vertical)];
	const room: Record<Side, number> = {
		above: a.top - s.top - gap,
		below: s.bottom - a.bottom - gap,
		left: a.left - s.left - gap,
		right: s.right - a.right - gap
	};
	const fits = (side: Side) => (side === 'above' || side === 'below' ? room[side] >= h : room[side] >= w);
	const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
	const covers = (x: number, y: number) => !!bar && x < bar.right && x + w > bar.left && y < bar.bottom && y + h > bar.top;
	const at = (side: Side) => {
		const beside = side === 'left' || side === 'right';
		const x = clamp(beside ? (side === 'left' ? a.left - gap - w : a.right + gap) : ax - w / 2, s.left + 8, s.right - w - 8);
		let y = clamp(beside ? ay - h / 2 : side === 'above' ? a.top - gap - h : a.bottom + gap, s.top + 8, s.bottom - h - 8);
		// Beside its anchor the card can slide down to clear the buttons.
		if (beside && bar && covers(x, y) && bar.bottom + gap + h <= s.bottom - 8) y = bar.bottom + gap;
		return { x, y };
	};
	const clear = (side: Side) => {
		const p = at(side);
		return !covers(p.x, p.y);
	};
	const side = prefs.find((d) => fits(d) && clear(d)) ?? prefs.find(fits) ?? prefs.slice().sort((p, q) => room[q] - room[p])[0];
	const { x, y } = at(side);
	return { x: x - s.left, y: y - s.top, side };
}

/**
 * A card shown beside an item on a canvas while it is pointed at or has the focus. A press makes it
 * a thing of the canvas (CardItem), and so does dragging or resizing it.
 */
export class CardState {
	active = $state<string | null>(null);
	pinned = $state(false);
	pos = $state({ x: -9999, y: 0, side: 'below' as Side });
	anchor: HTMLElement | null = null;
	card: HTMLElement | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		private stage: () => HTMLElement | undefined,
		/** Screen point the card should face away from, for this item. */
		private centreOf: (id: string, anchor: HTMLElement) => { x: number; y: number } | null,
		/** How large the card is to be at the zoom of now. */
		private want: () => number = () => 1
	) {}

	/** How large it is: as wanted, or as much as the canvas has room for. */
	z = $state(1);

	#seen: HTMLElement | null = null;
	#resize: ResizeObserver | null = null;

	place() {
		const stage = this.stage();
		if (!this.anchor || !stage || !this.active || !this.anchor.isConnected) return;
		const card = this.card ?? stage.querySelector<HTMLElement>('#card-panel');
		// Cards grow as their content renders; place again whenever the size changes.
		if (card && card !== this.#seen && typeof ResizeObserver !== 'undefined') {
			this.#resize ??= new ResizeObserver(() => this.place());
			if (this.#seen) this.#resize.unobserve(this.#seen);
			this.#resize.observe(card);
			this.#seen = card;
		}
		// On a phone a card is as wide as the canvas: it stays above or below its anchor, and scrolls.
		const st = stage.getBoundingClientRect();
		const an = this.anchor.getBoundingClientRect();
		// There it also stays off the zoom buttons at the bottom, which would show from under its corner.
		const bar = st.width < 600 ? stage.querySelector('.zoom')?.getBoundingClientRect() : undefined;
		const within = bar && bar.top > st.top + st.height / 2 ? new DOMRect(st.x, st.y, st.width, bar.top - st.y) : st;
		const room = Math.max(an.top - st.top, within.bottom - an.bottom) - 18;
		if (st.width < 600 && room > 220) stage.style.setProperty('--card-room', `${room}px`);
		else stage.style.removeProperty('--card-room');
		const w0 = card?.offsetWidth || 320;
		const h0 = card?.offsetHeight || 200;
		this.z = roomy() ? Math.max(0.5, Math.min(this.want(), (st.height - 16) / h0, (st.width - 16) / w0)) : 1;
		const w = w0 * this.z;
		const h = h0 * this.z;
		this.pos = placeOutward(
			an,
			within,
			this.centreOf(this.active, this.anchor),
			w,
			h,
			10,
			stage.querySelector('.controls')?.getBoundingClientRect() ?? null
		);
	}

	/** A preview on hover or focus; none while the person drags one. */
	show = async (id: string, el: HTMLElement) => {
		if (this.pinned && this.active !== id) return;
		await this.#open(id, el);
	};

	#open = async (id: string, el: HTMLElement) => {
		clearTimeout(this.#timer);
		const changed = this.active !== id;
		this.active = id;
		this.anchor = el;
		if (changed) this.pos = { ...this.pos, x: -9999 };
		await tick();
		this.place();
	};

	keep = () => clearTimeout(this.#timer);

	/** Keeps a preview open: the person took hold of it. */
	hold = () => {
		clearTimeout(this.#timer);
		this.pinned = true;
	};

	hideSoon = () => {
		if (this.pinned) return;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => {
			if (!this.pinned) this.active = null;
		}, 250);
	};

	/** Opens a card where a press asked for it; the canvas then takes it over as a thing of its own. */
	open = async (id: string, el: HTMLElement) => {
		this.pinned = false;
		await this.#open(id, el);
	};

	close = (returnFocus: boolean) => {
		const el = this.anchor;
		clearTimeout(this.#timer);
		this.pinned = false;
		this.active = null;
		if (returnFocus && el?.isConnected) el.focus();
	};
}

/** Pronunciations by native speakers on Forvo, for this word and language. */
const WIKT_SECTION: Record<string, string> = { ar: 'Arabic', en: 'English', it: 'Italian', fa: 'Persian' };

/** The word's page on the English Wiktionary, at its language's section. */
export function wiktionaryUrl(lemma: string, lang: string): string {
	return `https://en.wiktionary.org/wiki/${encodeURIComponent(lemma.replace(/ /g, '_'))}#${WIKT_SECTION[lang] ?? ''}`;
}

export function forvoUrl(lemma: string, lang: string): string {
	return `https://forvo.com/word/${encodeURIComponent(lemma)}/#${lang}`;
}

/** Home pages of the dictionaries that have no page for a single word. */
const SOURCE_HOME: Record<string, string> = {
	'Arabic WordNet': 'http://globalwordnet.org/resources/arabic-wordnet/',
	MultiWordNet: 'https://multiwordnet.fbk.eu/',
	ItalWordNet: 'http://www.ilc.cnr.it/en/content/italwordnet',
	'Persian WordNet': 'http://www.pwn.ir'
};

/** A text fragment that scrolls a page to the first words of a gloss, where the browser supports it. */
function textFragment(gloss: string | undefined): string {
	// A label before the gloss ("informal: potato") is written differently in the dictionary.
	const text = (gloss ?? '').replace(/^[\p{L} ,]{1,30}:\s+/u, '').replace(/[()[\]{}"“”…]/g, ' ');
	const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 4).join(' ');
	return words ? `:~:text=${encodeURIComponent(words).replace(/-/g, '%2D')}` : '';
}

/**
 * Where a dictionary credit leads: the word's own entry in that dictionary, at the language's section and,
 * where it can, at the meaning itself; a dictionary with no page per word leads to its home page.
 */
export function sourceUrl(name: string, lemma: string, lang: string, gloss?: string): string | null {
	const page = encodeURIComponent(lemma.replace(/ /g, '_'));
	const frag = textFragment(gloss);
	if (name === 'Wiktionary') return `https://en.wiktionary.org/wiki/${page}#${WIKT_SECTION[lang] ?? ''}${frag}`;
	if (name === 'Italian Wiktionary') return `https://it.wiktionary.org/wiki/${page}${frag ? '#' + frag : ''}`;
	if (name === 'Wikidata') return `https://www.wikidata.org/w/index.php?search=${encodeURIComponent(lemma)}&ns146=1`;
	if (name === 'Princeton WordNet 3.0') return `http://wordnetweb.princeton.edu/perl/webwn?s=${encodeURIComponent(lang === 'en' ? lemma : (gloss ?? lemma))}`;
	return SOURCE_HOME[name] ?? null;
}
