/**
 * Geometry of the compare canvas. Each word is a circle that can be moved and
 * resized freely. Circles that overlap form a Venn diagram; at most three
 * circles may all overlap one another, and a circle may overlap circles of
 * two different diagrams at once. A meaning shared by overlapping circles is
 * drawn once in their common part; otherwise it is drawn in its own circle.
 */

export interface Circle {
	uid: string;
	x: number;
	y: number;
	r: number;
}

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Most circles that may all overlap one another. */
export const MAX_GROUP = 3;
export const MIN_SCALE = 0.5;
export const MAX_SCALE = 3;
/** Ideal distance between two overlapping centres, as a share of the sum of their radii. */
export const OVERLAP = 0.6;

/** Radius for a word with n meanings: room for every meaning plus the word in the middle. */
export function baseRadius(n: number): number {
	return Math.round(Math.max(250, Math.sqrt((n * 36000 + 70000) / Math.PI)));
}

export function overlaps(a: Circle, b: Circle): boolean {
	return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 4;
}

/**
 * Share of a circle's radius that must stay outside any circle overlapping it, so every
 * circle keeps a part of its own for the meanings only it has.
 */
export const KEEP = 0.3;

/** How far the smaller of two circles reaches past the bigger one's edge, as a share of its radius. */
function ownPart(a: Circle, b: Circle): number {
	const [big, small] = a.r >= b.r ? [a, b] : [b, a];
	return (Math.hypot(a.x - b.x, a.y - b.y) + small.r - big.r) / small.r;
}

/** True when one of two circles (nearly) covers the other, leaving it no part of its own. */
export function swallows(a: Circle, b: Circle): boolean {
	return ownPart(a, b) < KEEP;
}

/**
 * The radii a circle may take while resizing, so that it neither covers another circle
 * nor disappears inside one: [smallest, largest]. Circles that already break this are left out,
 * so an old layout never forces a jump.
 */
export function radiusRange(c: Circle, others: Circle[]): [number, number] {
	let lo = 0;
	let hi = Infinity;
	for (const o of others) {
		if (o.uid === c.uid || swallows(c, o)) continue;
		const d = Math.hypot(c.x - o.x, c.y - o.y);
		// Growing: o must keep KEEP·o.r outside c, so c.r ≤ d + (1 − KEEP)·o.r.
		hi = Math.min(hi, d + (1 - KEEP) * o.r);
		// Shrinking: c must keep KEEP·c.r outside o, so c.r ≥ (o.r − d) / (1 − KEEP).
		lo = Math.max(lo, (o.r - d) / (1 - KEEP));
	}
	return [lo, hi];
}

/** Maximal groups of circles in `uids` that all overlap one another (Bron–Kerbosch; n is small). */
export function cliques(uids: string[], adj: (a: string, b: string) => boolean): string[][] {
	const out: string[][] = [];
	const rec = (r: string[], p: string[], x: string[]) => {
		if (!p.length && !x.length) {
			out.push(r);
			return;
		}
		for (const v of [...p]) {
			rec(
				[...r, v],
				p.filter((u) => u !== v && adj(u, v)),
				x.filter((u) => adj(u, v))
			);
			p = p.filter((u) => u !== v);
			x = [...x, v];
		}
	};
	rec([], [...uids], []);
	// Keep the order of `uids` inside each group, so keys are stable.
	return out.map((c) => uids.filter((u) => c.includes(u)));
}

/** How deep a point lies inside all of these circles at the deepest: below 0 when they have no part in common. */
function commonDepth(cs: Circle[]): number {
	const depth = (x: number, y: number) => Math.min(...cs.map((c) => c.r - Math.hypot(x - c.x, y - c.y)));
	// Found where a circle sits whole inside the others, or where two edges cross inside the rest.
	let best = Math.max(...cs.map((c) => depth(c.x, c.y)));
	for (const [i, a] of cs.entries())
		for (const b of cs.slice(i + 1)) {
			const d = Math.hypot(b.x - a.x, b.y - a.y);
			if (!d || d > a.r + b.r || d < Math.abs(a.r - b.r)) continue;
			const along = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
			const off = Math.sqrt(Math.max(0, a.r * a.r - along * along));
			const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
			for (const s of [off, -off]) best = Math.max(best, depth(a.x + ux * along - uy * s, a.y + uy * along + ux * s));
		}
	return best;
}

/**
 * The parts of the diagram where a meaning of these circles is written: their largest groups with a part in common.
 * Three circles can overlap two by two around a gap that none of them covers; the meaning is then in each overlap.
 */
export function sharedParts(uids: string[], circles: Circle[]): string[][] {
	const by = new Map(circles.map((c) => [c.uid, c]));
	// Circles that only touch have no part in common, as in `overlaps`; the edges' crossing is on both, hence the hair.
	const meet = (g: string[]) => g.length < 3 || commonDepth(g.map((u) => ({ ...by.get(u)!, r: by.get(u)!.r - 2 }))) > -1e-6;
	const split = (g: string[]): string[][] => (meet(g) ? [g] : g.flatMap((_, i) => split(g.filter((_, j) => j !== i))));
	const got = cliques(uids, adjacency(circles)).flatMap(split);
	const unique = [...new Map(got.map((g) => [g.join('+'), g])).values()];
	return unique.filter((g) => !unique.some((o) => o.length > g.length && g.every((u) => o.includes(u))));
}

export function adjacency(circles: Circle[]): (a: string, b: string) => boolean {
	const by = new Map(circles.map((c) => [c.uid, c]));
	return (a, b) => a !== b && overlaps(by.get(a)!, by.get(b)!);
}

/** True when no more than three circles all overlap one another. */
export function groupsOk(circles: Circle[]): boolean {
	return cliques(
		circles.map((c) => c.uid),
		adjacency(circles)
	).every((g) => g.length <= MAX_GROUP);
}

function clashes(c: Circle, others: Circle[], allowed: string[]): boolean {
	return others.some((o) => !allowed.includes(o.uid) && overlaps(c, o));
}

/** A free spot to the right of everything, level with `near`. */
function freeSpot(circles: Circle[], r: number, near?: Circle): { x: number; y: number } {
	const right = Math.max(...circles.map((c) => c.x + c.r));
	return { x: right + r + 90, y: near ? near.y : 0 };
}

/**
 * Where a new circle of radius r goes: overlapping the last circle added when
 * that circle's diagram has room (a pair, then a triangle), else in free space.
 */
/** Area two circles share when their centres are d apart. */
export function lensArea(r1: number, r2: number, d: number): number {
	if (d >= r1 + r2) return 0;
	if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
	const a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
	const a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
	const k = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
	return a1 + a2 - k;
}

/**
 * How far apart two circles go so that the part they share is the given share of the smaller one:
 * a new word overlaps the last one as much as their meanings overlap.
 */
export function distanceForShare(r1: number, r2: number, share: number): number {
	const want = Math.PI * Math.min(r1, r2) ** 2 * Math.min(0.85, Math.max(0, share));
	let lo = Math.abs(r1 - r2);
	let hi = r1 + r2;
	for (let i = 0; i < 40; i++) {
		const mid = (lo + hi) / 2;
		if (lensArea(r1, r2, mid) > want) lo = mid;
		else hi = mid;
	}
	return (lo + hi) / 2;
}

/** The share of the smaller circle a pair overlaps by, from how many meanings they share: a sliver when none, at most most of it. */
export function shareFor(shared: number, a: number, b: number): number {
	if (!a || !b) return 0.12;
	return Math.min(0.75, Math.max(0.12, shared / Math.min(a, b)));
}

export function placeNew(circles: Circle[], r: number, lastUid?: string, share?: (last: Circle) => number): { x: number; y: number } {
	if (!circles.length) return { x: 0, y: 0 };
	const last = circles.find((c) => c.uid === lastUid) ?? circles[circles.length - 1];
	const adj = adjacency(circles);
	const near = circles.filter((c) => adj(c.uid, last.uid));
	const tryAt = (x: number, y: number, allowed: string[]) => {
		const c = { uid: '_new', x, y, r };
		return !clashes(c, circles, allowed) && groupsOk([...circles, c]) ? { x, y } : null;
	};
	if (near.length === 0) {
		// Overlap as much as the two words share meanings, when that is known.
		const d = share ? distanceForShare(last.r, r, share(last)) : OVERLAP * (last.r + r);
		for (const deg of [0, 60, -60, 120, -120, 180]) {
			const a = (deg * Math.PI) / 180;
			const p = tryAt(last.x + d * Math.cos(a), last.y + d * Math.sin(a), [last.uid]);
			if (p) return p;
		}
	} else if (near.length === 1) {
		const other = near[0];
		const groupOfTwo = !circles.some((c) => c.uid !== last.uid && c.uid !== other.uid && adj(c.uid, other.uid) && adj(c.uid, last.uid));
		if (groupOfTwo) {
			// The third corner of a triangle: OVERLAP·(r1+r) from one centre and OVERLAP·(r2+r) from the other.
			const pts = circleIntersections(last, OVERLAP * (last.r + r), other, OVERLAP * (other.r + r));
			pts.sort((p, q) => q.y - p.y);
			for (const p of pts) {
				const ok = tryAt(p.x, p.y, [last.uid, other.uid]);
				if (ok) return ok;
			}
		}
	}
	return freeSpot(circles, r, last);
}

export function circleIntersections(
	a: { x: number; y: number },
	ra: number,
	b: { x: number; y: number },
	rb: number
): { x: number; y: number }[] {
	const d = Math.hypot(b.x - a.x, b.y - a.y);
	if (d === 0 || d > ra + rb || d < Math.abs(ra - rb)) return [];
	const l = (ra * ra - rb * rb + d * d) / (2 * d);
	const h = Math.sqrt(Math.max(0, ra * ra - l * l));
	const mx = a.x + (l * (b.x - a.x)) / d;
	const my = a.y + (l * (b.y - a.y)) / d;
	return [
		{ x: mx + (h * (b.y - a.y)) / d, y: my - (h * (b.x - a.x)) / d },
		{ x: mx - (h * (b.y - a.y)) / d, y: my + (h * (b.x - a.x)) / d }
	];
}

/** Past this share of the sum of their radii, two overlapping circles only seem to touch. */
export const SLIVER = 0.88;

/**
 * Tidies a circle that was just dropped so its edge barely crosses one other circle's: two circles that
 * were joined come fully apart, and two that were apart join properly. So a pair is always clearly one
 * or the other, and the drop does what the person was doing.
 */
export function tidyDrop(circles: Circle[], uid: string, joined: Set<string>): { x: number; y: number } {
	const c = circles.find((x) => x.uid === uid)!;
	const touching = circles.filter((o) => o.uid !== uid && overlaps(c, o));
	if (touching.length !== 1) return { x: c.x, y: c.y };
	const o = touching[0];
	const dx = c.x - o.x;
	const dy = c.y - o.y;
	const d = Math.hypot(dx, dy) || 1;
	const sum = c.r + o.r;
	if (d <= SLIVER * sum) return { x: c.x, y: c.y };
	const want = joined.has(o.uid) ? sum + 14 : 0.8 * sum;
	return { x: o.x + (dx / d) * want, y: o.y + (dy / d) * want };
}

/** The smallest move from where something was dropped to a place that is allowed, looking outwards all around. */
export function nearestOk(ok: (dx: number, dy: number) => boolean, limit: number, step = 12): { dx: number; dy: number } | null {
	if (ok(0, 0)) return { dx: 0, dy: 0 };
	for (let d = step; d <= limit; d += Math.max(step, d * 0.06)) {
		const n = Math.min(72, Math.max(12, Math.round((2 * Math.PI * d) / (step * 2))));
		for (let i = 0; i < n; i++) {
			const a = (i / n) * 2 * Math.PI;
			const dx = d * Math.cos(a);
			const dy = d * Math.sin(a);
			if (ok(dx, dy)) return { dx, dy };
		}
	}
	return null;
}

/**
 * New places for circles whose radii changed on their own (meanings hidden by the filter, or more of them
 * arriving), so the picture stays the same: circles that overlapped still do, by as much for their size,
 * and those that stood apart still stand apart. Circles nothing changed near stay where they are.
 */
export function refit<T extends Circle>(circles: T[], radii: Map<string, number>): T[] {
	const next = circles.map((c) => ({ ...c, r: radii.get(c.uid) ?? c.r }));
	const pairs: { i: number; j: number; want: number; least: boolean }[] = [];
	for (let i = 0; i < circles.length; i++)
		for (let j = i + 1; j < circles.length; j++) {
			const [a, b, a2, b2] = [circles[i], circles[j], next[i], next[j]];
			const d = Math.hypot(a.x - b.x, a.y - b.y);
			const sum = a.r + b.r;
			const sum2 = a2.r + b2.r;
			const same = Math.abs(sum - sum2) < 0.5;
			if (overlaps(a, b)) {
				let want = same ? d : (d * sum2) / sum;
				// The smaller of the two keeps a part of its own, as it had, when one of them shrank or grew more than the other.
				if (!swallows(a, b)) want = Math.max(want, Math.max(a2.r, b2.r) - (1 - KEEP) * Math.min(a2.r, b2.r));
				pairs.push({ i, j, want, least: false });
			} else if (same) pairs.push({ i, j, want: Math.min(d, sum2 + 20), least: true });
			else pairs.push({ i, j, want: sum2 + Math.min(20, d - sum), least: true });
		}
	for (let n = 0; n < 80; n++) {
		let most = 0;
		for (const p of pairs) {
			const a = next[p.i];
			const b = next[p.j];
			let dx = b.x - a.x;
			let dy = b.y - a.y;
			let d = Math.hypot(dx, dy);
			if (p.least ? d >= p.want : Math.abs(d - p.want) < 0.2) continue;
			if (d < 0.01) [dx, dy, d] = [1, 0, 1];
			const by = (p.want - d) / 2 / d;
			a.x -= dx * by;
			a.y -= dy * by;
			b.x += dx * by;
			b.y += dy * by;
			most = Math.max(most, Math.abs(p.want - d));
		}
		if (most < 0.3) break;
	}
	return next;
}

/**
 * What an edge or a corner of a box asked for, only as far as its width may change: `f` times what it was.
 * Its height and its middle stop at the same part of the way.
 */
export function heldBack<P extends { x?: number; y?: number; w?: number; h?: number }>(cur: { x: number; y: number; w: number; h: number }, patch: P, f: number): P {
	if (patch.w === undefined || patch.w === cur.w || Math.abs(cur.w * f - patch.w) < 0.5) return patch;
	const part = (cur.w * f - cur.w) / (patch.w - cur.w);
	const at = (k: 'x' | 'y' | 'w' | 'h') => (patch[k] === undefined ? {} : { [k]: Math.round(cur[k] + (patch[k]! - cur[k]) * part) });
	return { ...patch, ...at('x'), ...at('y'), ...at('w'), ...at('h') };
}

/* ---- Where each meaning and word goes inside the circles ---- */

export interface Item {
	key: string;
	/** Circles whose common part holds this meaning. */
	uids: string[];
	w: number;
	h: number;
	/** Lines of text at this size; 2 when not given. */
	lines?: number;
	/** Narrower sizes, wrapped on more lines, to try when the region has no room for the first. */
	alt?: { w: number; h: number; lines: number }[];
	seed: string;
	/** Key of an item placed earlier: this one goes as close to it as it can, not where there is most room. */
	near?: string;
	/** Placed before the other items of its region: a bubble needs the room more than one meaning does. */
	first?: boolean;
	/** A circle (w = h = its diameter) rather than a box: its corners are free for other text. */
	round?: boolean;
}

export interface Placed extends Box {
	key: string;
	uids: string[];
	lines: number;
	/** True when no size fitted whole in its region, so the text may cross an edge. */
	tight?: boolean;
	/** True when it fitted its region only on top of other text. */
	crowded?: boolean;
	round?: boolean;
}

function inside(px: number, py: number, c: Circle, margin: number) {
	return Math.hypot(px - c.x, py - c.y) <= c.r - margin;
}

/** Whether a box (centred at x, y) lies inside every circle of `ins` and outside every circle of `outs`. */
export function fitsRegion(x: number, y: number, w: number, h: number, ins: Circle[], outs: Circle[]): boolean {
	return inRegion(x, y, w, h, ins, outs, 2);
}

/** Test points of a circle: its centre and eight points on its edge. */
/** How near a limit (as a share of it) a distance is worked out in full. */
const CLOSE = 1e-12;
/**
 * Whether the distance (dx, dy) is over a limit, and `nearer` whether it is under it. Only the closest calls
 * need Math.hypot, which is slow, so the answer is always the one it would give.
 */
export function farther(dx: number, dy: number, than: number): boolean {
	if (than < 0) return true;
	const q = dx * dx + dy * dy;
	const t = than * than;
	if (q > t * (1 + CLOSE)) return true;
	if (q < t * (1 - CLOSE)) return false;
	return Math.hypot(dx, dy) > than;
}
export function nearer(dx: number, dy: number, than: number): boolean {
	if (!(than > 0)) return false;
	const q = dx * dx + dy * dy;
	const t = than * than;
	if (q < t * (1 - CLOSE)) return true;
	if (q > t * (1 + CLOSE)) return false;
	return Math.hypot(dx, dy) < than;
}

/** The eight directions a round item's edge is tested in. */
const COS = Array.from({ length: 8 }, (_, i) => Math.cos((i * Math.PI) / 4));
const SIN = Array.from({ length: 8 }, (_, i) => Math.sin((i * Math.PI) / 4));

export function inRegion(x: number, y: number, w: number, h: number, ins: Circle[], outs: Circle[], margin = 6, round = false): boolean {
	if (round) {
		// A round item is tested on its centre and eight points on its edge. Most spots are
		// settled by the distance between centres alone; only the rest need the nine points.
		const rho = w / 2;
		for (const c of ins) {
			const d = Math.hypot(x - c.x, y - c.y);
			if (d + rho <= c.r - margin) continue;
			if (d > c.r - margin) return false;
			for (let i = 0; i < 8; i++) if (farther(x + rho * COS[i] - c.x, y + rho * SIN[i] - c.y, c.r - margin)) return false;
		}
		for (const c of outs) {
			const d = Math.hypot(x - c.x, y - c.y);
			if (d - rho >= c.r + margin) continue;
			if (d < c.r + margin) return false;
			for (let i = 0; i < 8; i++) if (nearer(x + rho * COS[i] - c.x, y + rho * SIN[i] - c.y, c.r + margin)) return false;
		}
		return true;
	}
	// The same test as on the box's nine points, without making them: a box is inside a circle
	// when its corner farthest from the centre is, and the other points lie between its corners.
	const hw = w / 2;
	const hh = h / 2;
	for (const c of ins) if (farther(Math.abs(x - c.x) + hw, Math.abs(y - c.y) + hh, c.r - margin)) return false;
	for (const c of outs) {
		const m = c.r + margin;
		for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (nearer(x + i * hw - c.x, y + j * hh - c.y, m)) return false;
	}
	return true;
}

function hits(a: Box & { round?: boolean }, b: Box & { round?: boolean }, pad = 6): boolean {
	if (a.round && b.round) return Math.hypot(a.x - b.x, a.y - b.y) < a.w / 2 + b.w / 2 + pad;
	if (a.round || b.round) {
		const [c, r] = a.round ? [a, b] : [b, a];
		// Distance from the circle's centre to the box.
		const dx = Math.max(Math.abs(c.x - r.x) - r.w / 2, 0);
		const dy = Math.max(Math.abs(c.y - r.y) - r.h / 2, 0);
		return Math.hypot(dx, dy) < c.w / 2 + pad;
	}
	return Math.abs(a.x - b.x) * 2 < a.w + b.w + pad * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + pad * 2;
}

/** Small seeded random numbers, so the same canvas always scatters the same way. */
export function rng(seed: string): () => number {
	let h = 1779033703 ^ seed.length;
	for (let i = 0; i < seed.length; i++) {
		h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
		h = (h << 13) | (h >>> 19);
	}
	return () => {
		h = Math.imul(h ^ (h >>> 16), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
}

/** The middle of the part of a circle no other circle covers, where its word is written. */
export function wordSpot(c: Circle, circles: Circle[]): { x: number; y: number } {
	const others = circles.filter((o) => o.uid !== c.uid && overlaps(c, o));
	if (!others.length) return { x: c.x, y: c.y };
	let sx = 0;
	let sy = 0;
	let n = 0;
	const step = Math.max(8, c.r / 24);
	for (let x = c.x - c.r; x <= c.x + c.r; x += step)
		for (let y = c.y - c.r; y <= c.y + c.r; y += step)
			if (inside(x, y, c, 0) && others.every((o) => !inside(x, y, o, 0))) {
				sx += x;
				sy += y;
				n++;
			}
	return n ? { x: sx / n, y: sy / n } : { x: c.x, y: c.y };
}

/**
 * Where a circle's word goes, and how much smaller it is drawn: the middle of the part only this circle
 * has, or as near to it as the whole word fits, never over an edge or on a part shared with another word.
 */
export function wordPlace(c: Circle, circles: Circle[], w: number, h: number): { x: number; y: number; s: number } {
	const outs = circles.filter((o) => o.uid !== c.uid && overlaps(c, o));
	const mid = wordSpot(c, circles);
	if (!outs.length) return { ...mid, s: 1 };
	const step = Math.max(8, c.r / 26);
	for (const s of [1, 0.85, 0.72, 0.6, 0.5]) {
		let best: { x: number; y: number } | null = null;
		let near = Infinity;
		for (let x = c.x - c.r; x <= c.x + c.r; x += step)
			for (let y = c.y - c.r; y <= c.y + c.r; y += step) {
				const d = Math.hypot(x - mid.x, y - mid.y);
				if (d < near && inRegion(x, y, w * s, h * s, [c], outs, 4)) {
					near = d;
					best = { x, y };
				}
			}
		if (best) return { ...best, s };
	}
	return { ...deepest([c], outs, c.x - c.r, c.x + c.r, c.y - c.r, c.y + c.r, step), s: 0.45 };
}

/**
 * Scatters meanings inside their regions: each one in the free spot farthest
 * from what is already there, with a little seeded randomness so they do not
 * line up. Fixed boxes (the big words, the heads) are kept clear.
 */
/** About how many spots are tried for each meaning. */
const GRID_POINTS = 900;

export function scatter(circles: Circle[], items: Item[], fixed: Box[]): Placed[] {
	const by = new Map(circles.map((c) => [c.uid, c]));
	const placed: Placed[] = [];
	// Small regions first: they have the least room.
	const order = [...items].sort((a, b) => b.uids.length - a.uids.length || Number(!!b.first) - Number(!!a.first) || (a.first && b.first ? b.w * b.h - a.w * a.h : 0));
	for (const it of order) {
		const ins = it.uids.map((u) => by.get(u)!).filter(Boolean);
		if (!ins.length) continue;
		const x0 = Math.max(...ins.map((c) => c.x - c.r));
		const x1 = Math.min(...ins.map((c) => c.x + c.r));
		const y0 = Math.max(...ins.map((c) => c.y - c.r));
		const y1 = Math.min(...ins.map((c) => c.y + c.r));
		// Only what is near this region can matter (a canvas can hold many words and trees):
		// circles that reach into its box, and boxes close enough to touch or to count as near.
		const big = Math.max(it.w, it.h, ...(it.alt ?? []).map((a) => Math.max(a.w, a.h)));
		const outs = circles.filter((c) => !it.uids.includes(c.uid) && c.x + c.r > x0 - big && c.x - c.r < x1 + big && c.y + c.r > y0 - big && c.y - c.r < y1 + big);
		const reach = (b: Box) => Math.max(200 + (b.w + big) / 4, (Math.max(b.w, b.h) + big) / 2 + 6) + 1;
		const boxes: Box[] = [...fixed, ...placed].filter((b) => {
			const m = reach(b);
			return b.x > x0 - m && b.x < x1 + m && b.y > y0 - m && b.y < y1 + m;
		});
		// A finer grid in small regions, a coarser one in big ones, so a word with many
		// meanings is still laid out in a moment.
		const step = Math.max(10, Math.sqrt(((x1 - x0) * (y1 - y0)) / GRID_POINTS));
		// The size it was given first, then narrower ones on more lines when its region is too thin.
		const sizes = [{ w: it.w, h: it.h, lines: it.lines ?? 2 }, ...(it.alt ?? [])];
		let done = false;
		const nearTo = it.near ? placed.find((p) => p.key === it.near) : undefined;
		for (const size of sizes) {
			const rand = rng(it.seed);
			let best: { x: number; y: number; s: number } | null = null;
			let fallback: { x: number; y: number; s: number } | null = null;
			for (let x = x0; x <= x1; x += step) {
				for (let y = y0; y <= y1; y += step) {
					if (!inRegion(x, y, size.w, size.h, ins, outs, 6, it.round)) continue;
					let near = 200;
					let free = true;
					const me = { x, y, w: size.w, h: size.h, round: it.round };
					for (const b of boxes) {
						if (free && (me.round || (b as { round?: boolean }).round ? hits(me, b) : Math.abs(b.x - x) * 2 < size.w + b.w + 12 && Math.abs(b.y - y) * 2 < size.h + b.h + 12)) free = false;
						// A box farther away than the nearest one so far along either axis can't be nearer.
						const q = (b.w + size.w) / 4;
						const dx = Math.abs(b.x - x);
						const dy = Math.abs(b.y - y);
						if (dx - q >= near || dy - q >= near) continue;
						near = Math.min(near, Math.hypot(dx, dy) - q);
					}
					const s = nearTo ? -Math.hypot(nearTo.x - x, nearTo.y - y) + rand() * 10 : near + rand() * 55;
					if (free && (!best || s > best.s)) best = { x, y, s };
					if (!free && (!fallback || s > fallback.s)) fallback = { x, y, s };
				}
			}
			const spot = best ?? fallback;
			if (spot) {
				placed.push({ key: it.key, uids: it.uids, x: spot.x, y: spot.y, ...size, ...(best ? {} : { crowded: true }), ...(it.round ? { round: true } : {}) });
				done = true;
				break;
			}
		}
		if (done) continue;
		// No size fits whole: keep the smallest one where its own region is deepest, so it never sits in another region.
		const size = sizes[sizes.length - 1];
		const spot = deepest(ins, outs, x0, x1, y0, y1, 4);
		placed.push({ key: it.key, uids: it.uids, x: spot.x, y: spot.y, ...size, tight: true });
	}
	return placed;
}

/** The point of a region farthest from its edges: inside every circle of `ins`, outside every one of `outs`. */
export function deepest(ins: Circle[], outs: Circle[], x0: number, x1: number, y0: number, y1: number, step: number): { x: number; y: number } {
	let best = { x: ins.reduce((a, c) => a + c.x, 0) / ins.length, y: ins.reduce((a, c) => a + c.y, 0) / ins.length };
	let depth = -Infinity;
	for (let x = x0; x <= x1; x += step) {
		for (let y = y0; y <= y1; y += step) {
			let d = Infinity;
			for (const c of ins) d = Math.min(d, c.r - Math.hypot(x - c.x, y - c.y));
			for (const c of outs) d = Math.min(d, Math.hypot(x - c.x, y - c.y) - c.r);
			if (d > depth) {
				depth = d;
				best = { x, y };
			}
		}
	}
	return best;
}

/** Size of a meaning's text box, from the length of its text. */
export function labelSize(
	text: string,
	rtl: boolean,
	/** The text's width in pixels on one line, when it can be measured; otherwise it is estimated. */
	measured?: number | null
): { w: number; h: number; lines: number; alt: { w: number; h: number; lines: number }[] } {
	const width = measured ?? [...text].length * 7.6;
	const line = rtl ? 28 : 23;
	// Room for the button's padding, and for a wrap that breaks less evenly than the arithmetic.
	const pad = 22;
	// Never narrower than its longest word: a word is not cut in the middle.
	const total = Math.max(1, [...text].length);
	const longest = Math.max(...text.split(/\s+/).map((x) => [...x].length));
	const least = Math.ceil((width * longest) / total + pad);
	const box = (lines: number) => ({ w: Math.max(64, lines === 1 ? 0 : least, Math.round(lines === 1 ? width + pad : (width / lines) * 1.25 + pad)), h: line * lines + 4, lines });
	const first = width + pad <= 172 ? box(1) : box(2).w <= 220 ? { ...box(2), w: Math.max(172, box(2).w) } : box(3);
	const alt = [2, 3].filter((n) => n > first.lines && (width / n) * 1.25 + pad >= Math.max(64, least)).map(box);
	return { ...first, alt };
}

/** Size of the big word in the middle of a circle. */
export function wordFont(r: number): number {
	return Math.round(Math.min(56, Math.max(30, r * 0.14)));
}
export function wordBox(text: string, r: number): { w: number; h: number } {
	const f = wordFont(r);
	return { w: Math.min(r * 1.3, [...text].length * f * 0.62 + 24), h: f * 1.5 + 22 };
}

/** Bounds of all circles, for fitting the view. */
export function circleBounds(circles: Circle[]) {
	if (!circles.length) return null;
	return {
		x0: Math.min(...circles.map((c) => c.x - c.r)),
		y0: Math.min(...circles.map((c) => c.y - c.r)) - 30,
		x1: Math.max(...circles.map((c) => c.x + c.r)),
		y1: Math.max(...circles.map((c) => c.y + c.r))
	};
}

/** Where a circle's head sits on its edge: at the top when alone, otherwise facing away from the circles it overlaps. */
export function headAngle(c: Circle, circles: Circle[]): number {
	const near = circles.filter((o) => o.uid !== c.uid && overlaps(o, c));
	if (!near.length) return -Math.PI / 2;
	const mx = near.reduce((a, o) => a + o.x, 0) / near.length;
	const my = near.reduce((a, o) => a + o.y, 0) / near.length;
	if (Math.hypot(c.x - mx, c.y - my) < 1) return -Math.PI / 2;
	return Math.atan2(c.y - my, c.x - mx);
}
export function onEdge(c: Circle, angle: number): { x: number; y: number } {
	return { x: c.x + c.r * Math.cos(angle), y: c.y + c.r * Math.sin(angle) };
}

/**
 * Size of a resize knob in canvas units: about 18 pixels on screen, a little smaller zoomed out, and never
 * more than a seventh of the thing it resizes, so it can be grabbed without hiding a small note.
 */
export function knobSize(k: number, itemSize: number): number {
	const screen = Math.min(20, Math.max(11, 18 * Math.sqrt(k)));
	return Math.round(Math.min(screen / k, itemSize / 7) * 10) / 10;
}
