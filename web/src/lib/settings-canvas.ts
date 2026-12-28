import { ringsAround, type RingItem } from './rings';

/**
 * Where everything on the settings canvas stands. Every tab is a circle, as a word is on the other canvases;
 * its options are circles in it, some of them gathered in bubbles. Customization and Accessibility share a few
 * options, so the two overlap and those sit in the part they share. Circles that share nothing never overlap.
 */
export type TabKey = 'customization' | 'languages' | 'accessibility' | 'account' | 'about' | 'licensing';
/** In the order they are read. */
export const TAB_KEYS: TabKey[] = ['customization', 'accessibility', 'languages', 'about', 'account', 'licensing'];

/** Sizes on the canvas at zoom 1: an option's circle, a language's, a topic's. */
export const OPT = 232;
export const LANG = 244;
export const TOPIC = 176;
const NOTE = { w: 380, h: 190 };
/** Room between circles that share nothing, and between those in one circle. */
const APART = 80;
const PAD = 16;

export interface Point {
	x: number;
	y: number;
}
export interface Disc extends Point {
	r: number;
}
/** What a tab holds: options on their own and options in bubbles, by name, with their diameters. */
export interface TabSpec {
	loose: [key: string, d: number][];
	bubbles: { key: string; items: [key: string, d: number][] }[];
	title: { w: number; h: number };
	/** Something in the middle of the circle, so that the title goes to its top. */
	middle?: { w: number; h: number; round?: boolean };
	/** The least radius. */
	least: number;
	/** A note under the circle. */
	note?: boolean;
}
export interface PlacedBubble extends Disc {
	key: string;
	/** Where its title goes, from its own middle. */
	head: { y: number; w: number; h: number };
	items: (Disc & { key: string })[];
}
/** A tab's circle laid out, everything measured from its middle. */
export interface PlacedTab {
	r: number;
	title: Point & { w: number; h: number };
	bubbles: PlacedBubble[];
	loose: (Disc & { key: string })[];
	note?: Point & { w: number; h: number };
}

const HEAD = { w: 220, h: 40 };
const round = (key: string, d: number): RingItem => ({ key, w: d, h: d, lines: 1, round: true });

function layBubble(key: string, items: [string, number][]): Omit<PlacedBubble, 'x' | 'y'> {
	const top = (r: number) => -r + 30 + HEAD.h / 2;
	const got = ringsAround(items.map(([k, d]) => round(k, d)), null, (r) => [{ x: 0, y: top(r), ...HEAD }], PAD);
	return { key, r: got.r, head: { y: top(got.r), ...HEAD }, items: got.placed.map((p) => ({ key: p.key, x: p.x, y: p.y, r: p.w / 2 })) };
}

/** A tab on its own, or beside the one it shares options with: `other` is where that one's circle is for a radius of this one. */
export function layTab(spec: TabSpec, other?: (r: number) => { at: Disc; title: Point }): PlacedTab {
	const bubbles = spec.bubbles.map((b) => layBubble(b.key, b.items));
	const items = [...bubbles.map((b) => ({ ...round(b.key, b.r * 2), first: true })), ...spec.loose.map(([k, d]) => round(k, d))];
	const titleAt = (r: number): Point => (other ? other(r).title : spec.middle ? { x: 0, y: -r + 60 + spec.title.h / 2 } : { x: 0, y: 0 });
	const middle = other || !items.length ? null : spec.middle ? { x: 0, y: 0, ...spec.middle } : { x: 0, y: 0, ...spec.title };
	const fixed = (r: number) => [
		// The handle on the rim.
		{ x: 0, y: -r, w: 90, h: 90 },
		...(middle && !spec.middle ? [] : [{ ...titleAt(r), ...spec.title }]),
		...(other ? [{ x: other(r).at.x, y: other(r).at.y, w: other(r).at.r * 2, h: other(r).at.r * 2, round: true }] : [])
	];
	const got = items.length ? ringsAround(items, middle, fixed, PAD, spec.least) : { r: spec.least, placed: [] };
	const at = new Map(got.placed.map((p) => [p.key, p]));
	return {
		r: got.r,
		title: { ...titleAt(got.r), ...spec.title },
		bubbles: bubbles.map((b) => ({ ...b, x: at.get(b.key)!.x, y: at.get(b.key)!.y })),
		loose: spec.loose.map(([k, d]) => ({ key: k, x: at.get(k)!.x, y: at.get(k)!.y, r: d / 2 })),
		...(spec.note ? { note: { x: 0, y: got.r + 34 + NOTE.h / 2, ...NOTE } } : {})
	};
}

export interface PlacedPair {
	a: PlacedTab;
	b: PlacedTab;
	/** From the middle of the first circle to that of the second. */
	d: number;
	/** The options both have, from the middle of the first. */
	shared: (Disc & { key: string })[];
}

/** Two tabs that overlap, `angle` from the first to the second: the overlap is just wide enough for what they share. */
export function layPair(a: TabSpec, b: TabSpec, shared: [string, number][], angle: number): PlacedPair {
	const ux = Math.cos(angle);
	const uy = Math.sin(angle);
	const most = Math.max(...shared.map(([, d]) => d));
	const across = (i: number) => (i - (shared.length - 1) / 2) * (most + PAD);
	/** The least width of an overlap of circles this large that holds what they share, one beside the other across it. */
	const lens = (ra: number, rb: number): number => {
		for (let w = most + 20; w < Math.min(ra, rb) * 1.6; w += 8) {
			const t = ra - w / 2;
			const d = ra + rb - w;
			if (shared.every(([, size], i) => Math.hypot(t, across(i)) + size / 2 + 12 <= ra && Math.hypot(d - t, across(i)) + size / 2 + 12 <= rb)) return w;
		}
		return Math.min(ra, rb) * 1.6;
	};
	// Each circle's size asks for the other's: a few rounds settle both.
	let ra = a.least;
	let rb = b.least;
	let pa: PlacedTab | undefined;
	let pb: PlacedTab | undefined;
	const beside = (sign: 1 | -1, r2: () => number) => (r: number) => {
		const w = sign > 0 ? lens(r, r2()) : lens(r2(), r);
		const d = r + r2() - w;
		return { at: { x: sign * ux * d, y: sign * uy * d, r: r2() }, title: { x: (-sign * ux * w) / 2, y: (-sign * uy * w) / 2 } };
	};
	for (let n = 0; n < 3; n++) {
		pb = layTab({ ...b, least: b.least }, beside(-1, () => ra));
		rb = pb.r;
		pa = layTab({ ...a, least: a.least }, beside(1, () => rb));
		if (pa.r === ra && n) break;
		ra = pa.r;
	}
	const w = lens(ra, rb);
	const d = ra + rb - w;
	const t = ra - w / 2;
	return { a: pa!, b: pb!, d, shared: shared.map(([key, size], i) => ({ key, x: ux * t - uy * across(i), y: uy * t + ux * across(i), r: size / 2 })) };
}

type Foot = { r: number; note?: { x: number; y: number; w: number; h: number } };
const boxHit = (c: Disc, n: { x: number; y: number; w: number; h: number }, pad: number) => Math.hypot(Math.max(Math.abs(c.x - n.x) - n.w / 2, 0), Math.max(Math.abs(c.y - n.y) - n.h / 2, 0)) < c.r + pad;
/** Whether two tabs, each a circle and maybe a note under it, are too close. */
export function clash(a: Point & Foot, b: Point & Foot, pad = APART): boolean {
	if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + pad) return true;
	const na = a.note && { ...a.note, x: a.x + a.note.x, y: a.y + a.note.y };
	const nb = b.note && { ...b.note, x: b.x + b.note.x, y: b.y + b.note.y };
	// A note also keeps clear of the symbol that stands out from the circle's edge.
	return (!!na && boxHit(b, na, pad / 2 + 40)) || (!!nb && boxHit(a, nb, pad / 2 + 40)) || (!!na && !!nb && Math.abs(na.x - nb.x) < (na.w + nb.w) / 2 + pad / 2 && Math.abs(na.y - nb.y) < (na.h + nb.h) / 2 + pad / 2);
}

export function boundsOf(all: (Point & Foot)[]): { x0: number; y0: number; x1: number; y1: number } {
	const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
	for (const c of all) {
		b.x0 = Math.min(b.x0, c.x - c.r, c.note ? c.x + c.note.x - c.note.w / 2 : Infinity);
		b.x1 = Math.max(b.x1, c.x + c.r, c.note ? c.x + c.note.x + c.note.w / 2 : -Infinity);
		b.y0 = Math.min(b.y0, c.y - c.r - 40);
		b.y1 = Math.max(b.y1, c.y + c.r, c.note ? c.y + c.note.y + c.note.h / 2 : -Infinity);
	}
	return b;
}

/** Places the others around those that stand already, one after the other, where the whole stays largest on a screen this wide for its height. */
export function placeAround(standing: (Point & Foot)[], others: Foot[], aspect: number): Point[] {
	const all = [...standing];
	const out: Point[] = [];
	const STEP = 60;
	for (const o of others) {
		const b = boundsOf(all);
		const cx = (b.x0 + b.x1) / 2;
		const cy = (b.y0 + b.y1) / 2;
		const reach = o.r + APART + 40 + (o.note ? o.note.h : 0);
		let best: Point = { x: b.x1 + reach, y: cy };
		let least = Infinity;
		for (let x = b.x0 - reach; x <= b.x1 + reach; x += STEP)
			for (let y = b.y0 - reach; y <= b.y1 + reach; y += STEP) {
				const at = { x, y, ...o };
				const n = boundsOf([at]);
				const w = Math.max(b.x1, n.x1) - Math.min(b.x0, n.x0);
				const h = Math.max(b.y1, n.y1) - Math.min(b.y0, n.y0);
				const cost = Math.max(w / aspect, h) + Math.min(w / aspect, h) * 0.12 + Math.hypot(x - cx, y - cy) * 0.05;
				if (cost < least && !all.some((c) => clash(at, c))) {
					least = cost;
					best = { x, y };
				}
			}
		all.push({ ...best, ...o });
		out.push(best);
	}
	return out;
}
