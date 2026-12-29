/**
 * Where everything on the settings canvas stands. Every tab is a circle, as a word is on the other canvases;
 * its options are circles in it, some of them gathered in bubbles. Customization and Accessibility share a few
 * options, so the two overlap and those sit in the part they share. Circles that share nothing never overlap.
 * Nothing is packed by chance: what is of one kind is of one size, evenly spaced around the middle.
 */
export type TabKey = 'customization' | 'languages' | 'accessibility' | 'account' | 'about' | 'licensing';
/** In the order they are read. */
export const TAB_KEYS: TabKey[] = ['customization', 'accessibility', 'languages', 'about', 'account', 'licensing'];

/** Sizes on the canvas at zoom 1: an option's circle and a topic's. */
export const OPT = 250;
export const TOPIC = 176;
/** A circle that only opens a note. */
const PLAIN = 165;
/** Room between circles that share nothing, between those in one circle, and between those and its edge. */
const APART = 80;
const GAP = 16;
const EDGE = 16;

export interface Point {
	x: number;
	y: number;
}
export interface Disc extends Point {
	r: number;
}
export type Keyed = Disc & { key: string };
export interface PlacedBubble extends Keyed {
	/** Where its title goes, from its own middle, and the line under it. */
	head: { y: number; h: number };
	items: Keyed[];
}
/** A tab's circle laid out, everything measured from its middle. */
export interface PlacedTab {
	r: number;
	title: Point & { w: number };
	bubbles: PlacedBubble[];
	loose: Keyed[];
}

const TAU = Math.PI * 2;
const at = (a: number, d: number): Point => ({ x: Math.cos(a) * d, y: Math.sin(a) * d });
/** How far from the middle circles of this size stand so that `n` of them go around it without touching. */
const around = (n: number, d: number) => (d + GAP) / 2 / Math.sin(Math.PI / n);

/** Options in a bubble, under its title: four in a square, three in a triangle, five in a ring. The same size for the same options, however many. */
export function layBubble(key: string, items: string[], d: number, r = bubbleRadius(items.length, d)): Omit<PlacedBubble, 'x' | 'y'> {
	const s = (d + GAP) / 2;
	const spots: Point[] =
		items.length === 4
			? [{ x: -s, y: -s }, { x: s, y: -s }, { x: -s, y: s }, { x: s, y: s }]
			: items.length === 3
				? [{ x: -s, y: -s * 0.72 }, { x: s, y: -s * 0.72 }, { x: 0, y: s * 1.02 }]
				: items.map((_, i) => at(Math.PI / 2 + ((i - (items.length - 1) / 2) * TAU) / items.length, around(items.length, d)));
	const top = Math.min(...spots.map((p) => p.y)) - d / 2;
	const h = Math.min(46, (r + top) * 0.62);
	return { key, r, head: { y: top - 5 - h / 2, h }, items: items.map((k, i) => ({ key: k, ...spots[i], r: d / 2 })) };
}
function bubbleRadius(n: number, d: number): number {
	return (n > 4 ? around(n, d) + 12 : ((d + GAP) / 2) * Math.SQRT2) + d / 2 + EDGE;
}

export interface Pair {
	/** The two circles, laid out for how they stand. */
	a: PlacedTab;
	b: PlacedTab;
	/** From the middle of the first circle to that of the second while they overlap. */
	d: number;
	/** The options both have, from the middle of the first. None while they are apart. */
	shared: Keyed[];
}

/**
 * Two tabs that share options. The first has bubbles, on four of five even places around its name; the fifth is for what
 * it shares. `angle`, one of the four sides, is where the second stands; null when they are apart, and each has the shared options as its own.
 * Neither changes size when they part or join.
 */
export function layPair(bubbles: { key: string; items: string[] }[], own: string[], shared: string[], angle: number | null): Pair {
	const most = Math.max(...bubbles.map((b) => b.items.length));
	const rb = bubbleRadius(Math.min(4, most), OPT);
	const n = bubbles.length + 1;
	const ring = around(n, rb * 2);
	const ra = ring + rb + EDGE;
	const o = OPT / 2;
	// The second: what both have stands across the overlap, one beside the other.
	const across = (i: number) => (i - (shared.length - 1) / 2) * (OPT + GAP);
	const far = Math.abs(across(0));
	const r2 = Math.max(around(own.length + shared.length, OPT), 165 + o + GAP) + o + EDGE + 40;
	/** How far from each middle the row of what both have may stand and still be inside. */
	const reach = (r: number) => Math.sqrt(Math.max(0, (r - o - 12) ** 2 - far ** 2));
	const d = reach(ra) + reach(r2);
	const side = angle ?? 0;
	// Under or over the first, the row reads from left to right.
	const way = Math.sin(side) > 0.5 ? -1 : 1;
	const put = (main: number, cross: number): Point => ({ x: Math.cos(side) * main - Math.sin(side) * cross * way, y: Math.sin(side) * main + Math.cos(side) * cross * way });
	const a: PlacedTab = {
		r: ra,
		title: { x: 0, y: 0, w: (ring - rb) * 1.75 },
		bubbles: bubbles.map((b, i) => ({ ...layBubble(b.key, b.items, OPT, rb), ...at(side - ((i + 1) * TAU) / n, ring) })),
		// Apart, what it shared stands together in the fifth place.
		loose: angle === null ? shared.map((key, i) => ({ key, x: ring + at(-Math.PI / 2 + (i * TAU) / 3, around(3, OPT)).x, y: at(-Math.PI / 2 + (i * TAU) / 3, around(3, OPT)).y, r: o })) : []
	};
	const b: PlacedTab = { r: r2, title: { x: 0, y: 0, w: 330 }, bubbles: [], loose: [] };
	if (angle === null) {
		const all = [...shared, ...own];
		b.loose = all.map((key, i) => ({ key, ...at(-Math.PI / 2 + (i * TAU) / all.length, r2 - o - EDGE), r: o }));
	} else {
		// Its own options on its free side, as many above its name as below; or beside one another with the name under them, where the free side is low and wide.
		const flat = Math.abs(Math.cos(side)) > 0.5;
		const cross = (i: number) => (i - (own.length - 1) / 2) * (flat ? OPT + 130 : OPT + GAP);
		const least = (c: number) => Math.sqrt((ra + o + 14) ** 2 - c ** 2) - d;
		const main = Math.max(...own.map((_, i) => least(cross(i))));
		const room = Math.max(main, Math.sqrt((r2 - o - EDGE) ** 2 - cross(0) ** 2));
		const m = flat ? (main + room) / 2 : main + 4;
		b.loose = own.map((key, i) => ({ key, ...put(m, cross(i)), r: o }));
		b.title = { ...put(flat ? (ra - d + r2) / 2 : (m + o + r2) / 2 - 6, 0), w: 330 };
	}
	return { a, b, d, shared: angle === null ? [] : shared.map((key, i) => ({ key, ...put(reach(ra), across(i)), r: o })) };
}

/** Circles of one size evenly around what is in the middle: the tab's name, or something else, and then the name has the top place in the ring. */
export function layRing(keys: string[], d: number, title: number, middle = 0): PlacedTab {
	const n = keys.length + (middle ? 1 : 0);
	const ring = Math.max(around(n, d), (middle || title / 2) + d / 2 + 14);
	return {
		r: ring + d / 2 + EDGE,
		title: { x: 0, y: middle ? -ring : 0, w: title },
		bubbles: [],
		loose: keys.map((key, i) => ({ key, ...at(-Math.PI / 2 + ((i + (middle ? 1 : 0)) * TAU) / n, ring), r: d / 2 }))
	};
}

/** Two bubbles, one over and one under the tab's name. */
export function layStack(bubbles: { key: string; items: string[] }[], d: number, title: number): PlacedTab {
	const rb = Math.max(...bubbles.map((b) => bubbleRadius(b.items.length, d)));
	return {
		r: rb * 2 + 50 + EDGE,
		title: { x: 0, y: 0, w: title },
		bubbles: bubbles.map((b, i) => ({ ...layBubble(b.key, b.items, d, rb), x: 0, y: (i ? 1 : -1) * (rb + 50) })),
		loose: []
	};
}

/** Only its name: a press opens its note. */
export const layPlain = (): PlacedTab => ({ r: PLAIN, title: { x: 0, y: 0, w: PLAIN * 1.6 }, bubbles: [], loose: [] });

/** Whether two circles that share nothing are too close. */
export const clash = (a: Disc, b: Disc, pad = APART): boolean => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + pad;

export function boundsOf(all: Disc[]): { x0: number; y0: number; x1: number; y1: number } {
	return {
		x0: Math.min(...all.map((c) => c.x - c.r)),
		x1: Math.max(...all.map((c) => c.x + c.r)),
		// The symbol on the edge stands out over the top.
		y0: Math.min(...all.map((c) => c.y - c.r)) - 40,
		y1: Math.max(...all.map((c) => c.y + c.r))
	};
}

/**
 * Where they all stand at first, in the shape of the screen: the two that overlap, then the two large ones side by side,
 * and the two small ones in the corners between. Along the screen on a computer, down it on a phone.
 */
export function firstPlaces(r: Record<TabKey, number>, d: number, tall: boolean): Record<TabKey, Point> {
	const C = { x: 0, y: 0, r: r.customization };
	const A = { x: d, y: 0, r: r.accessibility };
	const beside = (c: number, size: number) => Math.max(...[C, A].map((o) => o.x + Math.sqrt(Math.max(0, (o.r + size + APART) ** 2 - c ** 2))));
	const total = r.about + r.languages + APART / 2;
	const [ya, yl] = [r.about - total, total - r.languages];
	const x = Math.max(beside(ya, r.about), beside(yl, r.languages));
	const big: Disc[] = [C, A, { x, y: ya, r: r.about }, { x, y: yl, r: r.languages }];
	/** Along the edge of the largest circle, where it has the most room. */
	const corner = (size: number, sign: 1 | -1): Point => {
		const y = sign * (C.r - size);
		let best = { x: d, y, room: -Infinity };
		for (let x = 0; x < d + A.r * 2; x += 20) {
			const room = Math.min(...big.map((o) => Math.hypot(o.x - x, o.y - y) - o.r - size));
			if (room > best.room) best = { x, y, room };
		}
		return best;
	};
	const flip = (p: Point): Point => (tall ? { x: p.y, y: p.x } : { x: p.x, y: p.y });
	return { customization: flip(C), accessibility: flip(A), about: flip(big[2]), languages: flip(big[3]), account: flip(corner(r.account, -1)), licensing: flip(corner(r.licensing, 1)) };
}
