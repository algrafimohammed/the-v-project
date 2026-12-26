/**
 * Bubbles: a word's meanings grouped inside its circle by the headings Wiktionary nests them
 * under ("The topmost, foremost or leading part" holds "the foam on top of beer", "the end of a
 * table", …). Each heading is a dotted circle with its heading on top. A bubble keeps its place and
 * size at every zoom: zoomed out it shows its heading and how many meanings it holds, and zoomed in,
 * once they can be read, the meanings themselves. Pressing a closed one zooms in to it.
 *
 * Pure functions, so the geometry is tested apart from the page.
 */
import { enlarge, MIN_TEXT, ringsAround, TEXT, type RingItem } from './rings';

/** A meaning in a word's own region, with the headings it is nested under (outermost first). */
export interface Member {
	key: string;
	heads: number[];
	/** This meaning is itself the heading with this index. */
	isHead?: number;
	w: number;
	h: number;
	lines?: number;
}

export interface BubbleTree {
	/** `${uid}#${head}` */
	id: string;
	head: number;
	/** The meaning that is this heading, when it is one of the word's own meanings here. */
	headKey?: string;
	/** Nested bubbles first, then the meanings directly under this heading. */
	bubbles: BubbleTree[];
	items: string[];
	/** Every meaning inside, at any depth (its own heading not counted). */
	count: number;
}

/**
 * Groups a word's own meanings under their headings. A heading with fewer than two meanings
 * under it makes no bubble: its meanings (and the heading, when it is a meaning) go one level up. A meaning that is itself a heading
 * becomes that bubble's heading instead of a meaning inside it.
 */
export function groupMeanings(uid: string, members: Member[]): { bubbles: BubbleTree[]; loose: string[] } {
	type N = { head: number; kids: Map<number, N>; items: string[] };
	const root: N = { head: -1, kids: new Map(), items: [] };
	const headKeys = new Map<number, string>();
	for (const m of members) if (m.isHead !== undefined) headKeys.set(m.isHead, m.key);
	for (const m of members) {
		if (m.isHead !== undefined && members.some((o) => o !== m && o.heads.includes(m.isHead!))) {
			// The heading's own meaning: it names the bubble. Its own place is decided below.
			let n = root;
			for (const h of m.heads) n = n.kids.get(h) ?? (n.kids.set(h, { head: h, kids: new Map(), items: [] }), n.kids.get(h)!);
			if (!n.kids.has(m.isHead)) n.kids.set(m.isHead, { head: m.isHead, kids: new Map(), items: [] });
			continue;
		}
		let n = root;
		for (const h of m.heads) n = n.kids.get(h) ?? (n.kids.set(h, { head: h, kids: new Map(), items: [] }), n.kids.get(h)!);
		n.items.push(m.key);
	}
	const build = (n: N): { bubbles: BubbleTree[]; items: string[] } => {
		const bubbles: BubbleTree[] = [];
		const items = [...n.items];
		for (const k of n.kids.values()) {
			const inner = build(k);
			// A nested bubble's own heading is a meaning too when the word has it.
			const count = inner.items.length + inner.bubbles.reduce((a, b) => a + b.count + (b.headKey ? 1 : 0), 0);
			const headKey = headKeys.get(k.head);
			// A bubble needs at least two meanings inside it; a heading with one meaning under it
			// (even a heading that is itself a meaning) leaves both loose, so no bubble ever holds just one.
			if (count >= 2) bubbles.push({ id: `${uid}#${k.head}`, head: k.head, headKey, bubbles: inner.bubbles, items: inner.items, count });
			else {
				// Too few for a bubble: the heading's own meaning and what it holds sit one level up.
				if (headKey) items.push(headKey);
				items.push(...inner.items, ...inner.bubbles.flatMap(flatten));
			}
		}
		return { bubbles, items };
	};
	const top = build(root);
	return { bubbles: top.bubbles, loose: top.items };
}

function flatten(b: BubbleTree): string[] {
	return [...(b.headKey ? [b.headKey] : []), ...b.items, ...b.bubbles.flatMap(flatten)];
}

export interface SizedBubble {
	id: string;
	head: number;
	headKey?: string;
	count: number;
	depth: number;
	r: number;
	/** Where its contents sit, from its centre: meanings by key, and nested bubbles. */
	items: { key: string; x: number; y: number; w: number; h: number; lines: number }[];
	bubbles: (SizedBubble & { x: number; y: number })[];
	/** The heading's box on the rim, from the centre. */
	label: { x: number; y: number; w: number; h: number };
	/** Where the title's own part of the bubble ends, as a share of its height from the top (titles drawn inside). */
	cap?: number;
	/** The circle around the bubble and a plate that stands out of its rim: how big, and how far above the bubble's middle. */
	reach?: { r: number; up: number };
	/** Size of its text against the usual, when the bubble was shrunk to fit its word's circle. */
	fs?: number;
}

/** What a bubble takes up among its neighbours. */
export const reachOf = (b: SizedBubble): { r: number; up: number } => b.reach ?? { r: b.r, up: 0 };

/** A bubble and all it holds, made `s` times its size (text too), so it fits a crowded circle. */
export function scaleSized(b: SizedBubble, s: number): SizedBubble {
	if (s === 1) return b;
	const box = <T extends { x: number; y: number; w: number; h: number }>(v: T): T => ({ ...v, x: v.x * s, y: v.y * s, w: v.w * s, h: v.h * s });
	return {
		...b,
		r: b.r * s,
		fs: (b.fs ?? 1) * s,
		items: b.items.map(box),
		bubbles: b.bubbles.map((n) => ({ ...scaleSized(n, s), x: n.x * s, y: n.y * s })),
		...(b.reach ? { reach: { r: b.reach.r * s, up: b.reach.up * s } } : {}),
		label: box(b.label)
	};
}

/** Size of a heading's box on the rim, from its text. */
export function headSize(text: string): { w: number; h: number } {
	const n = [...text].length;
	const w = Math.min(320, Math.max(90, n * 7 + 24));
	const lines = Math.max(1, Math.min(2, Math.ceil((n * 7) / (w - 20))));
	return { w, h: lines * 18 + 6 };
}

/** Usual size of a title's text. */
const TITLE = 15.2;

/** How a bubble wears its title: on the rim as plain text or a plate, or inside at the top (choices.svelte.ts). */
export type BubbleLook = '0' | 'A' | 'B' | 'C';

/** The title's box in each look. */
export function titleBox(text: string, look: BubbleLook): { w: number; h: number } {
	if (look === '0' || !text) return headSize(text);
	const n = [...text].length;
	if (look === 'A') {
		// Room for the plate's edges and the number of meanings beside the text.
		const lines = Math.max(1, Math.min(3, Math.ceil((n * 7.6) / 190)));
		return { w: Math.max(90, (n * 7.6 * (lines > 1 ? 1.16 : 1)) / lines + 56), h: lines * 19 + 11 };
	}
	const per = look === 'C' ? 9 : 8.4;
	const w = Math.min(230, Math.max(84, n * per + 14));
	return { w, h: Math.max(1, Math.min(3, Math.ceil((n * per) / w))) * (look === 'C' ? 21 : 19.5) + 2 };
}

/**
 * Sizes a bubble and lays out all it holds, nested bubbles included, its heading on the rim at the
 * top. The bubble keeps this size and place at every zoom; what the zoom changes is whether it shows
 * its contents or only its heading (see `opensAt`).
 */
export function sizeBubble(b: BubbleTree, depth: number, sizeOf: (key: string) => { w: number; h: number; lines?: number }, headText: (b: BubbleTree) => string, look: BubbleLook = '0'): SizedBubble {
	const title = headText(b);
	const hs = titleBox(title, look);
	const inner = b.bubbles.map((x) => sizeBubble(x, depth + 1, sizeOf, headText, look));
	const inside = !!title && (look === 'B' || look === 'C');
	/** From the middle up to the title inside: as high as its width leaves room for. */
	const top = (r: number) => Math.sqrt(Math.max(0, r * r - (hs.w / 2 + 7) ** 2)) - 3;
	const under = (r: number) => -top(r) + hs.h + 8;
	const items: RingItem[] = [
		// Nested bubbles first: they are the biggest.
		...inner.map((x) => ({ key: `b:${x.id}`, w: reachOf(x).r * 2 + 16, h: reachOf(x).r * 2 + 16, lines: 1, round: true })).sort((p, q) => q.w - p.w),
		...b.items.map((k) => {
			const z = sizeOf(k);
			return { key: k, w: z.w, h: z.h, lines: z.lines ?? 2 };
		})
	];
	const { r, placed } = ringsAround(items, null, (r0) => [inside ? { x: 0, y: (under(r0) - r0) / 2, w: r0 * 2, h: r0 + under(r0) } : { x: 0, y: -r0 + hs.h / 2, w: hs.w, h: hs.h }], 10, inside ? Math.max(70, hs.w * 0.66) : Math.max(56, hs.w / 2 + 6));
	const at = new Map(placed.map((p) => [p.key, p]));
	// The smallest circle that holds the bubble and the corners of its plate, less the gap bubbles keep anyway.
	const high = r + hs.h / 2;
	const up = look === 'A' && title ? Math.max(0, ((hs.w / 2) ** 2 + high * high - r * r) / (2 * (high + r)) - 8) : 0;
	return {
		id: b.id,
		head: b.head,
		headKey: b.headKey,
		count: b.count,
		depth,
		r,
		items: b.items.map((k) => {
			const p = at.get(k)!;
			return { key: k, x: p.x, y: p.y, w: p.w, h: p.h, lines: p.lines };
		}),
		bubbles: inner.map((x) => {
			const p = at.get(`b:${x.id}`)!;
			return { ...x, x: p.x, y: p.y + reachOf(x).up };
		}),
		label: { x: 0, y: inside ? -top(r) + hs.h / 2 : -r, ...hs },
		...(up ? { reach: { r: r + up, up } } : {}),
		...(inside ? { cap: (r + under(r)) / (r * 2) } : {})
	};
}

/**
 * Whether a bubble shows what it holds at zoom k: once its meanings can be read, or, when it holds
 * more bubbles, once their headings have room. Until then it shows its heading and how many it holds.
 */
export function opensAt(b: SizedBubble, k: number): boolean {
	if (b.items.length && enlarge(TEXT * (b.fs ?? 1), k) > (b.bubbles.length ? 1.9 : 1.3)) return false;
	// A title inside the bubble can't grow past its place, so the bubble opens once the title can be read as it is.
	if (b.cap && enlarge(TITLE * (b.fs ?? 1), k) > 1.15) return false;
	return b.bubbles.every((n) => n.r * k >= 40);
}

/** The smallest zoom at which a bubble shows what it holds. */
export function openZoom(b: SizedBubble): number {
	const text = b.items.length ? MIN_TEXT / (TEXT * (b.fs ?? 1)) : 0;
	return Math.max(text, b.cap ? MIN_TEXT / (TITLE * (b.fs ?? 1)) : 0, ...b.bubbles.map((n) => 42 / n.r));
}

/**
 * How a closed bubble says what it is: its heading at the largest size that fits its circle, never
 * smaller on screen than the smallest text; only the count when the heading has no room.
 */
export function closedText(text: string, r: number, k: number): { size: number; heading: boolean; count: boolean } {
	const least = MIN_TEXT / k;
	const chars = [...text];
	const longest = Math.max(1, ...text.split(/\s+/).map((x) => [...x].length));
	const wide = r * 1.62;
	for (let f = Math.max(least, Math.min(21 / k, r * 0.4)); ; f *= 0.94) {
		const size = Math.max(f, least);
		const lines = Math.ceil((chars.length * size * 0.56) / (wide * 0.9));
		if (chars.length && longest * size * 0.6 <= wide && lines * size * 1.25 + size * 1.3 <= r * 1.5) return { size, heading: true, count: true };
		if (size <= least) break;
	}
	return { size: least, heading: false, count: least * 2.2 <= r * 1.7 };
}

/** Every bubble and meaning inside a sized bubble, placed at (x, y): bubbles outermost first. */
export function flattenSized(b: SizedBubble, x: number, y: number) {
	const bubbles: (SizedBubble & { x: number; y: number; parent?: string })[] = [];
	const items: { key: string; x: number; y: number; w: number; h: number; lines: number; bubble: string }[] = [];
	const walk = (s: SizedBubble, cx: number, cy: number, parent?: string) => {
		bubbles.push({ ...s, x: cx, y: cy, parent });
		for (const it of s.items) items.push({ ...it, x: cx + it.x, y: cy + it.y, bubble: s.id });
		for (const n of s.bubbles) walk(n, cx + n.x, cy + n.y, s.id);
	};
	walk(b, x, y);
	return { bubbles, items };
}

/** The innermost bubble shown that holds a meaning nested under these headings, if any. */
export function bubbleFor(uid: string, heads: number[], shown: Set<string>): string | undefined {
	for (let i = heads.length - 1; i >= 0; i--) {
		const id = `${uid}#${heads[i]}`;
		if (shown.has(id)) return id;
	}
	return undefined;
}
