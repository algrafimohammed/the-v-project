/**
 * Where text goes inside a circle: in rings around the word, the most important nearest to it, so a
 * word with many meanings fills its circle the way one with few does. Nothing here depends on the
 * zoom or on chance: the same words in the same circles always give the same places, so zooming
 * never moves a meaning, it only shows more or fewer of them.
 *
 * Pure functions, so the geometry is tested apart from the page.
 */
import { deepest, farther, inRegion, nearer, type Box, type Circle, type Placed } from './canvas';
import { aroundFast, solveFast } from './fast/rings';

/** Zoomed far out, text on the canvas is never drawn smaller than this on screen, in pixels. */
export const MIN_TEXT = 9;
/** Where there is no room for that size, a meaning is drawn down to this one before it is left out. Under it no one can read it. */
export const LEAST_TEXT = 7;
/** Size of a meaning's text at scale 1, in canvas units. */
export const TEXT = 15.5;

export interface RingItem {
	key: string;
	w: number;
	h: number;
	lines: number;
	/** Narrower sizes, wrapped on more lines, for a part too thin for the first. */
	alt?: { w: number; h: number; lines: number }[];
	/** A circle (w = h = its diameter) rather than a box. */
	round?: boolean;
	/** Goes as close to this point as it can, instead of to the word. */
	near?: { x: number; y: number };
	/** Placed before the others: something big needs the room more than one meaning does. */
	first?: boolean;
	/** Text already at its final size: the region's scale doesn't touch it. */
	fixed?: boolean;
}

export interface Region {
	uids: string[];
	/** Every item sits inside all of these… */
	ins: Circle[];
	/** …and outside all of these. */
	outs: Circle[];
	/** The middle the rings go around: the word, or the middle of an overlap. */
	centre: { x: number; y: number };
	/** Boxes to keep clear of: the big word, the heads on the edges. */
	fixed: (Box & { round?: boolean })[];
}

type Shape = Box & { round?: boolean };

/** Whether two items come closer to one another than `pad`. */
export function touches(a: Shape, b: Shape, pad = 0): boolean {
	if (a.round && b.round) return nearer(a.x - b.x, a.y - b.y, a.w / 2 + b.w / 2 + pad);
	if (a.round || b.round) {
		const [c, r] = a.round ? [a, b] : [b, a];
		const dx = Math.max(Math.abs(c.x - r.x) - r.w / 2, 0);
		const dy = Math.max(Math.abs(c.y - r.y) - r.h / 2, 0);
		return nearer(dx, dy, c.w / 2 + pad);
	}
	return Math.abs(a.x - b.x) * 2 < a.w + b.w + pad * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + pad * 2;
}

/** Text is wider than it is tall, so a ring of it is an ellipse this much wider than tall. */
const WIDE = 1.35;

/** The spots tried in a region, nearest to its middle first: their places, and how far out each is (which ring it belongs to). */
interface Spots {
	n: number;
	x: Float64Array;
	y: Float64Array;
	d: Float64Array;
}

/** Where `spots` works them out, kept between calls. */
let xs = new Float64Array(0);
let ys = new Float64Array(0);
let ds = new Float64Array(0);

/** `fits`: the size nothing to be placed is smaller than, and its distance from the edge, so spots too near the edge for anything are left out. */
function spots(r: Region, step: number, fits = { w: 8, h: 8, edge: 0 }): Spots {
	const hw = fits.w / 2;
	const hh = fits.h / 2;
	const x0 = Math.max(...r.ins.map((c) => c.x - c.r));
	const x1 = Math.min(...r.ins.map((c) => c.x + c.r));
	const y0 = Math.max(...r.ins.map((c) => c.y - c.r));
	const y1 = Math.min(...r.ins.map((c) => c.y + c.r));
	// The grid is laid from the middle outwards, so a lone circle's text is as even left as right.
	const nx0 = Math.ceil((x0 - r.centre.x) / step);
	const nx1 = Math.floor((x1 - r.centre.x) / step);
	const ny0 = Math.ceil((y0 - r.centre.y) / step);
	const ny1 = Math.floor((y1 - r.centre.y) / step);
	const most = Math.max(0, nx1 - nx0 + 1) * Math.max(0, ny1 - ny0 + 1);
	if (xs.length < most) {
		xs = new Float64Array(most);
		ys = new Float64Array(most);
		ds = new Float64Array(most);
	}
	const lone = r.ins.length === 1 && !r.outs.length ? r.ins[0] : null;
	let n = 0;
	let far = 0;
	for (let i = nx0; i <= nx1; i++)
		for (let j = ny0; j <= ny1; j++) {
			const x = r.centre.x + i * step;
			const y = r.centre.y + j * step;
			if (lone ? farther(Math.abs(x - lone.x) + hw, Math.abs(y - lone.y) + hh, lone.r - fits.edge) : !inRegion(x, y, 8, 8, r.ins, r.outs, 0)) continue;
			xs[n] = x;
			ys[n] = y;
			const d = Math.hypot((x - r.centre.x) / WIDE, y - r.centre.y);
			ds[n++] = d;
			if (d > far) far = d;
		}
	// In order of distance (then from the top, then from the left). Dealt first into narrow rings, a few
	// spots each, so only those few have to be compared with one another.
	const rings = Math.max(1, n >> 2);
	const ringOf = (d: number) => Math.min(rings - 1, Math.floor((d / (far || 1)) * rings));
	const start = new Int32Array(rings + 1);
	for (let i = 0; i < n; i++) start[ringOf(ds[i]) + 1]++;
	for (let i = 0; i < rings; i++) start[i + 1] += start[i];
	const at = new Int32Array(n);
	const next = start.slice();
	for (let i = 0; i < n; i++) at[next[ringOf(ds[i])]++] = i;
	const before = (a: number, b: number) => ds[a] - ds[b] || ys[a] - ys[b] || xs[a] - xs[b];
	for (let q = 0; q < rings; q++)
		for (let i = start[q] + 1; i < start[q + 1]; i++) {
			const v = at[i];
			let j = i - 1;
			for (; j >= start[q] && before(at[j], v) > 0; j--) at[j + 1] = at[j];
			at[j + 1] = v;
		}
	const out: Spots = { n, x: new Float64Array(n), y: new Float64Array(n), d: new Float64Array(n) };
	for (let i = 0; i < n; i++) {
		out.x[i] = xs[at[i]];
		out.y[i] = ys[at[i]];
		out.d[i] = ds[at[i]];
	}
	return out;
}

const stepFor = (r: Region) => Math.max(9, Math.min(...r.ins.map((c) => c.r)) / 24);

/** How a try goes about it. */
interface How {
	/** Each item in the first free spot, tight together, instead of where its ring has most room. */
	snug?: boolean;
	/** The big round ones go out to the edge, side by side, and leave the middle to the text. */
	rim?: boolean;
}

/** What `pack` writes on while it works, kept between calls: it runs hundreds of times for one word. */
let shut = new Uint8Array(0);
let live = new Int32Array(0);
/** The size of an item that had no room at a spot, for boxes and for round ones: nothing as large as it fits there later. */
let noW = [new Float64Array(0), new Float64Array(0)];
let noH = [new Float64Array(0), new Float64Array(0)];
/** The boxes placed so far, side by side: middles, sizes and whether each is round. */
let BX = new Float64Array(0);
let BY = BX;
let BW = BX;
let BH = BX;
let BR = BX;

/** One try: every item at scale `s` with `pad` around it, or null as soon as one has no room. */
function pack(r: Region, items: RingItem[], at: Spots, s: number, pad: number, all: boolean, how: How = {}): Placed[] | null {
	const placed: Placed[] = [];
	const boxes: Shape[] = [];
	if (BX.length < r.fixed.length + items.length) {
		const n = 2 * (r.fixed.length + items.length);
		[BX, BY, BW, BH, BR] = Array.from({ length: 5 }, () => new Float64Array(n));
	}
	const keep = (b: Shape) => {
		const j = boxes.length;
		BX[j] = b.x;
		BY[j] = b.y;
		BW[j] = b.w;
		BH[j] = b.h;
		BR[j] = b.round ? 1 : 0;
		boxes.push(b);
	};
	r.fixed.forEach(keep);
	if (shut.length < at.n) {
		shut = new Uint8Array(at.n);
		live = new Int32Array(at.n);
		noW = [new Float64Array(at.n), new Float64Array(at.n)];
		noH = [new Float64Array(at.n), new Float64Array(at.n)];
	}
	shut.fill(0, 0, at.n);
	for (const a of noW) a.fill(Infinity, 0, at.n);
	/** The spots not shut yet, in order. */
	let lives = at.n;
	for (let i = 0; i < lives; i++) live[i] = i;
	let closed = 0;
	// Room is left along the edge as well as between items, so text drawn larger when zoomed out stays inside.
	const edge = 6 + Math.min(pad, 70) * 0.35;
	// Something too big for its place in a region with nothing cut out of it is not less so when bigger.
	const whole = !r.outs.length;
	let lastRim: { x: number; y: number } | null = null;
	/** The most a spot's height adds to its place on the rim. */
	const high = Math.max(0, ...r.ins.map((c) => c.r - c.y)) * 0.001;
	const X = at.x;
	const Y = at.y;
	const D = at.d;
	const lone = r.ins.length === 1 && whole ? r.ins[0] : null;
	/** The box that was in the way last: often it is again at the next spot. */
	let last = 0;
	/** Whether spot i is free for something this big; `spare` is then the room around it, up to 400, when asked for. */
	let spare = 400;
	function free(i: number, w: number, h: number, round: boolean, roomy: boolean): boolean {
		const kind = round ? 1 : 0;
		if (w >= noW[kind][i] && h >= noH[kind][i]) return false;
		const x = X[i];
		const y = Y[i];
		if (lone && !round ? farther(Math.abs(x - lone.x) + w / 2, Math.abs(y - lone.y) + h / 2, lone.r - edge) : !inRegion(x, y, w, h, r.ins, r.outs, edge, round)) {
			if (whole && !round) {
				noW[0][i] = w;
				noH[0][i] = h;
			}
			return false;
		}
		const many = boxes.length;
		for (let n = -1; n < many; n++) {
			const j = n < 0 ? last : n;
			if (j >= many) continue;
			const ax = Math.abs(x - BX[j]);
			const ay = Math.abs(y - BY[j]);
			const bw = BW[j];
			const bh = BH[j];
			const br = BR[j] === 1;
			let hit: boolean;
			if (round) hit = br ? nearer(ax, ay, w / 2 + bw / 2 + pad) : nearer(Math.max(ax - bw / 2, 0), Math.max(ay - bh / 2, 0), w / 2 + pad);
			else if (br) hit = nearer(Math.max(ax - w / 2, 0), Math.max(ay - h / 2, 0), bw / 2 + pad);
			else hit = ax * 2 < w + bw + pad * 2 && ay * 2 < h + bh + pad * 2;
			if (!hit) continue;
			last = j;
			noW[kind][i] = w;
			noH[kind][i] = h;
			// Inside something already placed: no smaller text fits there either.
			if (ax * 2 < (br ? bw * 0.7 : bw) && ay * 2 < (br ? bh * 0.7 : bh)) {
				shut[i] = 1;
				closed++;
			}
			return false;
		}
		spare = 400;
		if (roomy) {
			// The space to the nearest box: worked out in full only for one that may be the nearest so far.
			let spare2 = 160000 * (1 + 1e-12);
			for (let j = 0; j < many; j++) {
				const dx = Math.max(Math.abs(x - BX[j]) - (w + BW[j]) / 2, 0);
				const dy = Math.max(Math.abs(y - BY[j]) - (h + BH[j]) / 2, 0);
				if (dx * dx + dy * dy > spare2) continue;
				spare = Math.min(spare, Math.hypot(dx, dy));
				spare2 = spare * spare * (1 + 1e-12);
			}
		}
		return true;
	}
	for (const it of items) {
		const k = it.fixed ? 1 : s;
		const sizes = [{ w: it.w, h: it.h, lines: it.lines }, ...(it.alt ?? [])];
		let best: { x: number; y: number; w: number; h: number; lines: number } | null = null;
		const round = !!it.round;
		const onRim = !!how.rim && !!it.first && !it.near;
		const near = it.near ?? null;
		if (closed) {
			let n = 0;
			for (let i = 0; i < lives; i++) if (!shut[live[i]]) live[n++] = live[i];
			lives = n;
			closed = 0;
		}
		let order: Int32Array | null = null;
		if (near) {
			const from = new Float64Array(at.n);
			for (let n = 0; n < lives; n++) from[live[n]] = Math.hypot(X[live[n]] - near.x, Y[live[n]] - near.y);
			order = live.slice(0, lives).sort((a, b) => from[a] - from[b] || a - b);
		}
		for (const size of sizes) {
			const w = size.w * k;
			const h = size.h * k;
			let ring = Infinity;
			let score = -Infinity;
			let got = -1;
			if (onRim) {
				// The farthest out, and of those the nearest to the one before it; the first in order when several are as good.
				for (let n = lives - 1; n >= 0; n--) {
					const i = live[n];
					// Nearer in nothing better comes: a spot is never higher up than the region's top.
					if (D[i] * 1.0000001 + high < score) break;
					const v = D[i] - (lastRim ? Math.hypot(X[i] - lastRim.x, Y[i] - lastRim.y) * 0.35 : 0) - Y[i] * 0.001;
					if (v >= score && free(i, w, h, round, false)) {
						score = v;
						got = i;
					}
				}
			} else if (order || how.snug) {
				const from = order ?? live;
				for (let n = 0; n < lives; n++)
					if (!shut[from[n]] && free(from[n], w, h, round, false)) {
						got = from[n];
						break;
					}
			} else {
				const roomy = placed.length > 0;
				for (let n = 0; n < lives; n++) {
					const i = live[n];
					// Past the ring of the nearest free spot nothing better comes.
					if (D[i] > ring) break;
					if (shut[i] || !free(i, w, h, round, roomy)) continue;
					// The first free spot sets the ring; within it the item goes where there is most room.
					if (ring === Infinity) ring = D[i] + 16 + pad * 0.5;
					const v = spare - (D[i] * 0.05 + Math.abs(X[i] - r.centre.x) * 0.002);
					if (v > score) {
						score = v;
						got = i;
					}
				}
			}
			if (got >= 0) {
				best = { x: X[got], y: Y[got], w, h, lines: size.lines };
				break;
			}
		}
		if (onRim && best) lastRim = best;
		if (!best) {
			if (!all) return null;
			// Nothing free: where it covers least, never in another part of the diagram.
			const size = sizes[sizes.length - 1];
			const w = size.w * k;
			const h = size.h * k;
			let least = Infinity;
			for (let i = 0; i < at.n; i++) {
				const x = X[i];
				const y = Y[i];
				let cover = 0;
				for (const b of boxes) {
					const ox = Math.min(x + w / 2, b.x + b.w / 2) - Math.max(x - w / 2, b.x - b.w / 2);
					const oy = Math.min(y + h / 2, b.y + b.h / 2) - Math.max(y - h / 2, b.y - b.h / 2);
					if (ox > 0 && oy > 0) cover += ox * oy;
				}
				// Crossing an edge is better than lying on other text.
				if (cover < least && !inRegion(x, y, w, h, r.ins, r.outs, 0, it.round)) cover += w * h * 0.1;
				if (cover < least) {
					least = cover;
					best = { x, y, w, h, lines: size.lines };
				}
			}
			if (!best) {
				const x0 = Math.max(...r.ins.map((c) => c.x - c.r));
				const x1 = Math.min(...r.ins.map((c) => c.x + c.r));
				const y0 = Math.max(...r.ins.map((c) => c.y - c.r));
				const y1 = Math.min(...r.ins.map((c) => c.y + c.r));
				best = { ...deepest(r.ins, r.outs, x0, x1, y0, y1, 4), w, h, lines: size.lines };
			}
			placed.push({ key: it.key, uids: r.uids, ...best, tight: true, ...(it.round ? { round: true } : {}) });
			keep({ ...best, round: it.round });
			continue;
		}
		placed.push({ key: it.key, uids: r.uids, ...best, ...(it.round ? { round: true } : {}) });
		keep({ ...best, round: it.round });
	}
	return placed;
}

/**
 * Text scales tried, largest first. Text has one size inside its circle at every zoom, so zooming in only
 * ever makes it bigger; the largest is what a word with few meanings had at 50% zoom. Down to a size that only shows zoomed in: small text in its own place beats text on other text.
 */
const SCALES = [1.75, 1.6, 1.45, 1.3, 1.2, 1.1, 1, 0.92, 0.85, 0.78, 0.71, 0.65, 0.59, 0.53, 0.47, 0.41, 0.35, 0.28, 0.22];
const memo = new Map<string, { placed: Placed[]; s: number }>();

/** How a circle's text was laid out last, from its middle: what `stayPut` starts from. */
export interface LaidOut {
	r: number;
	s: number;
	at: Map<string, { x: number; y: number; w: number; h: number; lines: number }>;
}
export const laidOut = (c: Circle, got: { placed: Placed[]; s: number }): LaidOut => ({
	r: c.r,
	s: got.s,
	at: new Map(got.placed.map((p) => [p.key, { x: p.x - c.x, y: p.y - c.y, w: p.w, h: p.h, lines: p.lines }]))
});

/**
 * A circle's text after something beside it changed: all that still has its place keeps it, and only what
 * a neighbour now lies on moves, to the nearest free spot. Null when that can't be done, or when so much
 * has to move that a fresh layout is better.
 */
export function stayPut(r: Region, items: RingItem[], was: LaidOut): { placed: Placed[]; s: number } | null {
	const c = r.ins[0];
	if (r.ins.length !== 1 || Math.abs(c.r - was.r) > 1) return null;
	const boxes: Shape[] = r.fixed.filter((b) => Math.abs(b.x - c.x) < c.r + b.w && Math.abs(b.y - c.y) < c.r + b.h);
	const placed: Placed[] = [];
	const put = (it: RingItem, x: number, y: number, size: { w: number; h: number; lines: number }) => {
		const p = { key: it.key, uids: r.uids, x, y, w: size.w, h: size.h, lines: size.lines, ...(it.round ? { round: true } : {}) };
		placed.push(p);
		boxes.push(p);
	};
	const moving: { it: RingItem; from: { x: number; y: number }; size: { w: number; h: number; lines: number } }[] = [];
	for (const it of items) {
		const k = it.fixed ? 1 : was.s;
		const old = was.at.get(it.key);
		const sizes = [{ w: it.w, h: it.h, lines: it.lines }, ...(it.alt ?? [])].map((z) => ({ w: z.w * k, h: z.h * k, lines: z.lines }));
		if (!old) {
			moving.push({ it, from: r.centre, size: sizes[sizes.length - 1] });
			continue;
		}
		// Its text is another size now (a language, a font): everything starts afresh.
		const size = sizes.find((z) => Math.abs(z.w - old.w) < 1 && Math.abs(z.h - old.h) < 1);
		if (!size) return null;
		const x = c.x + old.x;
		const y = c.y + old.y;
		if (inRegion(x, y, size.w, size.h, r.ins, r.outs, 2, it.round) && !boxes.some((b) => touches({ x, y, w: size.w, h: size.h, round: it.round }, b, 2))) put(it, x, y, size);
		else moving.push({ it, from: { x, y }, size });
	}
	if (moving.length > Math.max(4, items.length * 0.5)) return null;
	// The largest first, while there is most room.
	for (const { it, from, size } of moving.sort((a, b) => b.size.w * b.size.h - a.size.w * a.size.h)) {
		const got = freeSpot(from, { ...size, round: it.round }, r.ins, r.outs, boxes, c.r * 1.6);
		if (!got) return null;
		put(it, got.x, got.y, size);
	}
	return { placed, s: was.s };
}

/**
 * Lays a region's items out in rings, most important first: the largest text at which all fit, then
 * as much space between them as there is, so they spread over the whole region evenly.
 */
export function ringLayout(r: Region, items: RingItem[], max = 1.75): { placed: Placed[]; s: number } {
	if (!items.length || !r.ins.length) return { placed: [], s: 1 };
	const r1 = (v: number) => Math.round(v * 10) / 10;
	const near = (b: Box) => r.ins.every((c) => Math.abs(b.x - c.x) < c.r + b.w && Math.abs(b.y - c.y) < c.r + b.h);
	const fixed = r.fixed.filter(near);
	const o = { x: r.ins[0].x, y: r.ins[0].y };
	// Kept by shape, wherever on the canvas it is: moving a whole diagram changes nothing in it.
	const key = JSON.stringify([
		r.ins.map((c) => [r1(c.x - o.x), r1(c.y - o.y), r1(c.r)]),
		r.outs.map((c) => [r1(c.x - o.x), r1(c.y - o.y), r1(c.r)]),
		[r1(r.centre.x - o.x), r1(r.centre.y - o.y), max],
		fixed.map((b) => [r1(b.x - o.x), r1(b.y - o.y), r1(b.w), r1(b.h)]),
		items.map((i) => [i.key, r1(i.w), r1(i.h), i.lines, i.alt, i.round, i.first, i.fixed, i.near && [r1(i.near.x - o.x), r1(i.near.y - o.y)]])
	]);
	let got = memo.get(key);
	if (!got) {
		const rel: Region = {
			uids: r.uids,
			ins: r.ins.map((c) => ({ ...c, x: c.x - o.x, y: c.y - o.y })),
			outs: r.outs.map((c) => ({ ...c, x: c.x - o.x, y: c.y - o.y })),
			centre: { x: r.centre.x - o.x, y: r.centre.y - o.y },
			fixed: fixed.map((b) => ({ ...b, x: b.x - o.x, y: b.y - o.y }))
		};
		const order = [...items.map((i) => (i.near ? { ...i, near: { x: i.near.x - o.x, y: i.near.y - o.y } } : i))].sort((a, b) => Number(!!b.first) - Number(!!a.first) || (a.first && b.first ? b.w * b.h - a.w * a.h : 0));
		got = solve(rel, order, max);
		if (memo.size > 400) memo.clear();
		memo.set(key, got);
	}
	return { s: got.s, placed: got.placed.map((p) => ({ ...p, uids: r.uids, x: p.x + o.x, y: p.y + o.y })) };
}

function solve(r: Region, items: RingItem[], max: number): { placed: Placed[]; s: number } {
	const quick = solveFast(r, items, stepFor(r), max);
	return quick ?? solveHere(r, items, max, quick === null);
}
/** The same without WebAssembly; `none` when it is known that nothing fits. */
export function solveHere(r: Region, items: RingItem[], max: number, none = false): { placed: Placed[]; s: number } {
	const at = spots(r, stepFor(r));
	const PAD = 7;
	const hows: How[] = items.some((i) => i.first && i.round) ? [{ rim: true }, { snug: true }, { rim: true, snug: true }] : [{}, { snug: true }];
	// A size whose items together cover more than there is can't fit: those aren't tried.
	const room = at.n * stepFor(r) ** 2;
	const area = items.reduce((a, i) => a + (i.round ? (Math.PI / 4) * i.w * i.h : i.w * i.h), 0);
	for (const s of none ? [] : SCALES) {
		if (s > max || (area * s * s > room * 0.86 && s > 0.22)) continue;
		for (const how of hows) {
			let best = pack(r, items, at, s, PAD, false, how);
			if (!best) continue;
			let lo = PAD;
			let hi = 130;
			for (let n = 0; n < 6; n++) {
				const mid = (lo + hi) / 2;
				// Snug only finds room; spread out, each item goes where there is most of it.
				const t = pack(r, items, at, s, mid, false, { rim: how.rim }) ?? (how.snug ? pack(r, items, at, s, mid, false, how) : null);
				if (t) {
					best = t;
					lo = mid;
				} else hi = mid;
			}
			return { placed: best, s };
		}
	}
	return { placed: pack(r, items, at, SCALES[SCALES.length - 1], 3, true)!, s: SCALES[SCALES.length - 1] };
}

/**
 * The smallest circle that holds these items around a middle box, and where each one sits from its
 * centre. For a word across (its pockets) and for a bubble (its meanings under the heading).
 */
export function ringsAround(items: RingItem[], middle: Shape | null, fixedAt: (r: number) => Shape[] = () => [], pad = 14, from = 60): { r: number; placed: Placed[] } {
	const f = fixedAt(from);
	const key = JSON.stringify([items.map((i) => [i.key, Math.round(i.w), Math.round(i.h), i.lines, i.round]), middle && [middle.w, middle.h], f.map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)]), pad, Math.round(from)]);
	let got = around.get(key);
	if (!got) {
		const start = startOf(items, middle, pad, from);
		got = aroundFast(items, middle, fixedAt, pad, start) ?? solveAround(items, middle, fixedAt, pad, start);
		if (around.size > 600) around.clear();
		around.set(key, got);
	}
	return got;
}
const around = new Map<string, { r: number; placed: Placed[] }>();

/** The smallest size worth trying: anything smaller hasn't the room for what goes in it. */
export function startOf(items: RingItem[], middle: Shape | null, pad: number, from: number): number {
	const covered = items.reduce((a, i) => a + (i.round ? Math.PI * (i.w / 2 + pad / 2) ** 2 : (i.w + pad) * (i.h + pad)), 0) + (middle ? (middle.w + pad) * (middle.h + pad) : 0);
	const most = Math.max(...items.map((i) => (i.round ? i.w / 2 : Math.hypot(i.w, i.h) / 2) + 8), 0);
	return Math.max(from, Math.sqrt((covered * 1.1) / Math.PI), most);
}

/** The search without WebAssembly. */
export function solveAround(items: RingItem[], middle: Shape | null, fixedAt: (r: number) => Shape[], pad: number, start: number): { r: number; placed: Placed[] } {
	// Around a word everything circles the middle; with nothing there, the items may gather from any side.
	const sides: [number, number][] = middle ? [[0, 0]] : [[0, 0], [0, 0.45], [0, 1], [-0.5, 0], [-1, 0.3], [0.5, 0.3], [0, -0.3]];
	const regionAt = (r: number, side: [number, number]): Region => ({ uids: ['r'], ins: [{ uid: 'r', x: 0, y: 0, r }], outs: [], centre: { x: side[0] * r, y: side[1] * r }, fixed: [...(middle ? [middle] : []), ...fixedAt(r)] });
	const tries = items.length > 14 ? sides.slice(0, 3) : sides;
	const step = (r: number) => Math.max(4, r / 30);
	// (A round item reaches at least as far as a box of six tenths its size, whichever way it lies from the middle.)
	const least = (side: 'w' | 'h') => Math.max(8, Math.min(...items.map((i) => (i.round ? i.w * 0.6 : i[side]))));
	const fits = { w: least('w'), h: least('h'), edge: 6 + Math.min(pad, 70) * 0.35 };
	let r = start;
	for (let n = 0; n < 60; n++, r *= 1.035) {
		for (const side of tries) {
			const region = regionAt(r, side);
			const at = spots(region, step(r), fits);
			let best = pack(region, items, at, 1, pad, false, { snug: true });
			if (!best) continue;
			// The same circle, with its room shared out more evenly when that works.
			const even = regionAt(r, [0, 0]);
			const evenAt = side[0] || side[1] ? spots(even, step(r), fits) : at;
			for (const more of [2.4, 1.7, 1.25, 1]) {
				const t = pack(even, items, evenAt, 1, pad * more, false) ?? (evenAt === at ? null : pack(region, items, at, 1, pad * more, false));
				if (t) {
					best = t;
					break;
				}
			}
			return { r: Math.round(r), placed: best };
		}
	}
	const region = regionAt(r, [0, 0]);
	return { r: Math.round(r), placed: pack(region, items, spots(region, r / 32), 1, 2, true)! };
}

/* ---- What shows at a zoom: text keeps a size that can be read, and what has no room for it hides ---- */

/**
 * Zooms at which what shows is worked out again. Between two of them the canvas is only scaled, so
 * text changes size in small steps that match the zoom instead of on every frame.
 */
export function zoomStep(k: number): number {
	return Math.pow(1.12, Math.floor(Math.log(k) / Math.log(1.12) + 1e-6));
}

/** The first step at or above zoom k: from there on, what needs k to be read is shown. */
export function zoomStepUp(k: number): number {
	return Math.pow(1.12, Math.ceil(Math.log(k) / Math.log(1.12) - 1e-6));
}

/** How many times its size text has to be drawn to be readable at zoom k. */
export function enlarge(size: number, k: number, min = MIN_TEXT): number {
	return Math.max(1, min / (size * k));
}

/**
 * How far out the zoom has to be before meanings start to leave: never while the whole of what they belong
 * to doesn't fit on the screen. The larger a diagram is, and the more things are joined in it, the farther out.
 */
export function leaveZoom(circles: Circle[], screen: { w: number; h: number }): number {
	if (!circles.length || !screen.w || !screen.h) return Infinity;
	const w = Math.max(...circles.map((c) => c.x + c.r)) - Math.min(...circles.map((c) => c.x - c.r));
	const h = Math.max(...circles.map((c) => c.y + c.r)) - Math.min(...circles.map((c) => c.y - c.r));
	return (Math.min(screen.w / w, screen.h / h) * 0.9) / (1 + 0.12 * (circles.length - 1));
}

/**
 * Which items show, and how many times its size each is drawn in its own place: as large as wanted (`e`)
 * or, with no room for that, the largest that has room, down to `least`. The most important ones come
 * first, and any that would lie on one already shown is left out until there is room. With `all`, each
 * one's own place is kept for it: the others grow around it, and only text no one could read is left out.
 */
export function declutter<T extends { key: string; x: number; y: number; w: number; h: number; e: number; least?: number }>(
	items: T[],
	taken: Shape[],
	inside: (x: number, y: number, w: number, h: number, it: T) => boolean = () => true,
	all = false
): Map<string, number> {
	const out = new Map<string, number>();
	const boxes: Shape[] = [...taken];
	const own = new Map<string, Shape>();
	if (all)
		for (const it of items) {
			const e = Math.max(1, Math.min(it.e, it.least ?? it.e));
			own.set(it.key, { x: it.x, y: it.y, w: it.w * e, h: it.h * e });
		}
	for (const it of items) {
		own.delete(it.key);
		const least = Math.min(it.e, it.least ?? it.e);
		let e = it.e;
		let me: Shape = it;
		for (; ; e = Math.max(least, e * 0.9)) {
			// At its own size everything has a place: the layout gave it one. That is all it takes up, not the size tried last.
			if (e <= 1) {
				me = { x: it.x, y: it.y, w: it.w, h: it.h };
				break;
			}
			me = { x: it.x, y: it.y, w: it.w * e, h: it.h * e };
			const free = (b: Shape) => !touches(me, b, 2);
			if (inside(me.x, me.y, me.w, me.h, it) && boxes.every(free) && (e <= least || [...own.values()].every(free))) break;
			if (e <= least) {
				e = 0;
				break;
			}
		}
		if (!e) continue;
		out.set(it.key, e);
		boxes.push(me);
	}
	return out;
}

/**
 * The free spot nearest to where something was put down: inside its own part of the diagram and on
 * nothing that is already there. Null when there is none within `limit`.
 */
export function freeSpot(at: { x: number; y: number }, size: { w: number; h: number; round?: boolean }, ins: Circle[], outs: Circle[], taken: Shape[], limit = 600): { x: number; y: number } | null {
	const near = taken.filter((b) => Math.abs(b.x - at.x) < limit + (b.w + size.w) / 2 && Math.abs(b.y - at.y) < limit + (b.h + size.h) / 2);
	const ok = (x: number, y: number) => inRegion(x, y, size.w, size.h, ins, outs, 2, size.round) && !near.some((b) => touches({ ...size, x, y }, b, 1));
	if (ok(at.x, at.y)) return { x: at.x, y: at.y };
	for (let d = 6; d <= limit; d += Math.max(6, d * 0.05)) {
		const n = Math.min(60, Math.max(12, Math.round(d / 2)));
		for (let i = 0; i < n; i++) {
			const a = (i / n) * 2 * Math.PI;
			const x = at.x + d * Math.cos(a);
			const y = at.y + d * Math.sin(a);
			if (ok(x, y)) return { x, y };
		}
	}
	return null;
}

/* ---- Pockets of a word across: a meaning and the words for it in one round pocket ---- */

const POCKET_GLOSS = 14.5;
const POCKET_WORD = 19;

/** What stands between two words of a line, a comma and a space, against the size of the words. */
const COMMA = 0.62;
/** How many of these words, side by side with commas between them, fill at most `lines` lines `wide` wide, and how many lines they take. */
function flow(widths: number[], size: number, wide: number, lines = Infinity): { words: number; lines: number } {
	let used = 0;
	let x = Infinity;
	for (const [i, w0] of widths.entries()) {
		const w = (w0 / POCKET_WORD + COMMA) * size;
		// One written across its neighbours helps no one.
		if (w > wide * 1.12) return { words: i, lines: used };
		if (x + w > wide) {
			if (used + 1 > lines) return { words: i, lines: used };
			used++;
			x = 0;
		}
		x += w;
	}
	return { words: widths.length, lines: used };
}

/**
 * The smallest pocket that holds a gloss in full, `width` pixels long on one line, with its words under it
 * (each one's width given): it grows with the length of the meaning and with every word that translates it.
 */
export function pocketSize(width: number, words: number[]): { p: number; w: number } {
	let best = { p: Infinity, w: 120 };
	const longest = Math.max(0, ...words) + COMMA * POCKET_WORD;
	for (let w = 104; w <= 440; w += 12) {
		if (longest > w && w < 428) continue;
		const lines = Math.ceil(width / (w * 0.88));
		const h = lines * POCKET_GLOSS * 1.35 + Math.max(1, flow(words, POCKET_WORD, w).lines) * POCKET_WORD * 1.35 + 8;
		// The corners of the text block, less a little: its first and last lines are rarely full.
		const p = Math.hypot(w / 2, h / 2) * 0.99 + 12;
		if (p < best.p) best = { p, w };
	}
	return { p: Math.round(Math.max(70, best.p)), w: best.w };
}

/**
 * How a pocket's text is drawn at zoom k: at a size that reads easily when all of it has room, else
 * smaller, down to the least that can be read. Then the words come first, and the meaning only when there
 * is room for the whole of it; `lines` is 0 when there isn't, and all of it shows close in.
 */
export function pocketText(p: number, w: number, width: number, wordWidths: number[], k: number): { gloss: number; word: number; lines: number; words: number; w: number; empty: boolean } {
	const n = wordWidths.length;
	const near = enlarge(POCKET_GLOSS, k);
	const far = Math.max(1, LEAST_TEXT / (POCKET_GLOSS * k));
	if (near === 1) return { gloss: POCKET_GLOSS, word: POCKET_WORD, lines: 99, words: n, w, empty: true };
	const wide = Math.min(p * 1.7, w * 1.15);
	const room = 2 * Math.sqrt(Math.max(0, (p - 6) ** 2 - (wide / 2) ** 2));
	for (let e = near; ; e = Math.max(far, e * 0.92)) {
		const gloss = POCKET_GLOSS * e;
		// The words are already the larger of the two: far out they grow less.
		const word = Math.max(gloss, POCKET_WORD * Math.max(1, e * 0.85));
		const lines = Math.ceil(((width / POCKET_GLOSS) * gloss) / (wide * 0.88));
		const got = flow(wordWidths, word, wide, Math.max(1, Math.floor(Math.max(room, p * 1.1) / (word * 1.35))));
		const glossH = lines * gloss * 1.35;
		// With no words for it the meaning has the pocket to itself; that there are none is said where a line is free.
		const fits = got.words === n && glossH + (n ? Math.max(1, got.lines) * word * 1.35 : 0) + 6 <= room;
		if (!fits && e > far) continue;
		// It is all such a pocket has to say, so as much of it as fits is better than nothing.
		const some = n ? 0 : Math.floor((room - 6) / (gloss * 1.35));
		if (!fits && some >= 2) return { gloss, word, lines: some, words: 0, w: wide, empty: false };
		return { gloss, word, lines: fits ? lines : 0, words: got.words, w: wide, empty: fits ? glossH + gloss * 1.4 <= room : p > gloss * 3 };
	}
}
