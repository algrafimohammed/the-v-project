/**
 * Where things go on the diagram plane, in world units (CSS pixels at zoom 1).
 * Pure functions, so the geometry is unit-tested apart from the page.
 */
export const CHIP_W = 200;
export const CHIP_H = 64;
export const GAP = 12;
const BASE_R = 230;

export type RegionKey = 'a' | 'both' | 'b';

export interface Circle {
	key: 'a' | 'b';
	cx: number;
	cy: number;
	r: number;
}

export interface Chip {
	concept: string;
	region: RegionKey;
	/** Top-left corner. */
	x: number;
	y: number;
}

export interface WordLabel {
	key: 'a' | 'b';
	/** Centre of the label. */
	x: number;
	y: number;
}

export interface Bounds {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

export interface Layout {
	circles: Circle[];
	chips: Chip[];
	labels: WordLabel[];
	bounds: Bounds;
}

const stackHeight = (n: number) => (n > 0 ? n * CHIP_H + (n - 1) * GAP : 0);

function column(concepts: string[], region: RegionKey, cx: number): Chip[] {
	const top = -stackHeight(concepts.length) / 2;
	return concepts.map((concept, i) => ({
		concept,
		region,
		x: cx - CHIP_W / 2,
		y: top + i * (CHIP_H + GAP)
	}));
}

/**
 * Two overlapping circles. Word A sits on the reading-start side: `startSign`
 * is 1 for left-to-right pages and -1 for right-to-left ones. The circles grow
 * with the longest column, so every meaning fits on the plane.
 */
export function layoutTwo(onlyA: string[], both: string[], onlyB: string[], startSign: 1 | -1 = 1): Layout {
	const tallest = Math.max(onlyA.length, both.length, onlyB.length, 1);
	const r = Math.max(BASE_R, stackHeight(tallest) / 1.1);
	const d = r; // distance between centres: the shared lens and each side crescent are both r wide
	const ax = (-d / 2) * startSign;
	const bx = (d / 2) * startSign;
	const circles: Circle[] = [
		{ key: 'a', cx: ax, cy: 0, r },
		{ key: 'b', cx: bx, cy: 0, r }
	];
	const chips = [
		...column(onlyA, 'a', -r * startSign),
		...column(both, 'both', 0),
		...column(onlyB, 'b', r * startSign)
	];
	const labels: WordLabel[] = [
		{ key: 'a', x: ax, y: -r - 44 },
		{ key: 'b', x: bx, y: -r - 44 }
	];
	const half = d / 2 + r;
	return {
		circles,
		chips,
		labels,
		bounds: { x0: -half - 24, y0: -r - 84, x1: half + 24, y1: r + 24 }
	};
}

/** One circle holding all of one word's meanings, in one column or two. */
export function layoutOne(concepts: string[], startSign: 1 | -1 = 1): Layout {
	const cols = concepts.length > 5 ? 2 : 1;
	const rows = Math.ceil(concepts.length / cols);
	const r = Math.max(cols === 2 ? 270 : 190, stackHeight(rows) / 1.25);
	const chips: Chip[] = [];
	if (cols === 1) chips.push(...column(concepts, 'a', 0));
	else {
		// Fill the reading-start column first.
		chips.push(...column(concepts.slice(0, rows), 'a', -110 * startSign));
		chips.push(...column(concepts.slice(rows), 'a', 110 * startSign));
	}
	return {
		circles: [{ key: 'a', cx: 0, cy: 0, r }],
		chips,
		labels: [{ key: 'a', x: 0, y: -r - 44 }],
		bounds: { x0: -r - 24, y0: -r - 84, x1: r + 24, y1: r + 24 }
	};
}

export interface View {
	x: number;
	y: number;
	k: number;
}

export const MIN_ZOOM = 0.08;
export const MAX_ZOOM = 4;

export const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

/** The view that shows `b` whole and centred in a `w`×`h` viewport, never zoomed past 100%. */
export function fitView(b: Bounds, w: number, h: number, pad = 32, top = 0, bottom = 0): View {
	const bw = b.x1 - b.x0;
	const bh = b.y1 - b.y0;
	const ah = Math.max(1, h - top - bottom);
	const k = clampZoom(Math.min(1, (w - pad * 2) / bw, (ah - pad * 2) / bh));
	return {
		k,
		x: w / 2 - ((b.x0 + b.x1) / 2) * k,
		y: top + ah / 2 - ((b.y0 + b.y1) / 2) * k
	};
}

/** Zoom by `factor` keeping the screen point (px, py) still. */
export function zoomAt(v: View, factor: number, px: number, py: number): View {
	const k = clampZoom(v.k * factor);
	const f = k / v.k;
	return { k, x: px - (px - v.x) * f, y: py - (py - v.y) * f };
}

/* ---- Layouts for "one word in all languages" and "words for one meaning" ---- */

export interface GCircle {
	key: string;
	cx: number;
	cy: number;
	r: number;
}
export interface GChip {
	id: string;
	/** Top-left corner. */
	x: number;
	y: number;
}
export interface GLabel {
	key: string;
	x: number;
	y: number;
}
export interface GLine {
	from: string;
	to: string;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
}
export interface GLayout {
	circles: GCircle[];
	chips: GChip[];
	labels: GLabel[];
	lines: GLine[];
	bounds: Bounds;
}
export interface Group {
	key: string;
	/** Chip ids, in order. */
	items: string[];
}

/** Smallest circle that holds a single centred column of `n` chips. */
export function columnRadius(n: number): number {
	return Math.max(140, Math.hypot(CHIP_W / 2, stackHeight(Math.max(n, 1)) / 2) + 24);
}

function stackAt(ids: string[], cx: number, cy: number): GChip[] {
	const top = cy - stackHeight(ids.length) / 2;
	return ids.map((id, i) => ({
		id,
		x: cx - CHIP_W / 2,
		y: top + i * (CHIP_H + GAP)
	}));
}

function boundsOf(circles: GCircle[], labels: GLabel[]): Bounds {
	const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
	for (const c of circles) {
		b.x0 = Math.min(b.x0, c.cx - c.r);
		b.x1 = Math.max(b.x1, c.cx + c.r);
		b.y0 = Math.min(b.y0, c.cy - c.r);
		b.y1 = Math.max(b.y1, c.cy + c.r);
	}
	for (const l of labels) {
		b.x0 = Math.min(b.x0, l.x - 130);
		b.x1 = Math.max(b.x1, l.x + 130);
		b.y0 = Math.min(b.y0, l.y - 30);
	}
	return { x0: b.x0 - 24, y0: b.y0 - 24, x1: b.x1 + 24, y1: b.y1 + 24 };
}

/**
 * One word in the middle with its meanings; a circle for each other language on the
 * reading-end side holds the words that share a meaning, with a line for each shared meaning.
 * `links` lists [meaning chip id, word chip id] pairs.
 */
export function layoutAcross(
	meanings: string[],
	groups: Group[],
	links: [string, string][],
	startSign: 1 | -1 = 1
): GLayout {
	const r0 = columnRadius(meanings.length);
	const circles: GCircle[] = [{ key: 'center', cx: 0, cy: 0, r: r0 }];
	const chips: GChip[] = stackAt(meanings, 0, 0);
	const labels: GLabel[] = [{ key: 'center', x: 0, y: -r0 - 44 }];
	const radii = groups.map((g) => columnRadius(g.items.length));
	const rMax = Math.max(...radii, 0);
	const cx = startSign * (r0 + 180 + rMax);
	const LABEL_ROOM = 76;
	const total = radii.reduce((s, r) => s + 2 * r, 0) + Math.max(0, groups.length - 1) * LABEL_ROOM;
	let y = -total / 2 + LABEL_ROOM / 2;
	groups.forEach((g, i) => {
		const r = radii[i];
		const cy = y + r;
		circles.push({ key: g.key, cx, cy, r });
		labels.push({ key: g.key, x: cx, y: cy - r - 30 });
		chips.push(...stackAt(g.items, cx, cy));
		y += 2 * r + LABEL_ROOM;
	});
	const at = new Map(chips.map((c) => [c.id, c]));
	const lines: GLine[] = [];
	for (const [from, to] of links) {
		const a = at.get(from);
		const b = at.get(to);
		if (!a || !b) continue;
		const x1 = startSign > 0 ? a.x + CHIP_W : a.x;
		const x2 = startSign > 0 ? b.x : b.x + CHIP_W;
		lines.push({
			from,
			to,
			x1,
			y1: a.y + CHIP_H / 2,
			x2,
			y2: b.y + CHIP_H / 2
		});
	}
	return { circles, chips, labels, lines, bounds: boundsOf(circles, labels) };
}

/**
 * One meaning in a small middle circle; a circle for each language overlaps it and holds
 * that language's words for the meaning. Groups go round from the reading-start top corner.
 */
export function layoutMeaning(groups: Group[], startSign: 1 | -1 = 1): GLayout {
	const radii = groups.map((g) => columnRadius(g.items.length));
	// Neighbouring language circles keep clear of each other...
	let d = 0;
	const n = groups.length;
	for (let i = 0; i < n; i++) if (n > 1) d = Math.max(d, (radii[i] + radii[(i + 1) % n] + 70) / 2);
	// ...and the middle circle grows until it overlaps every one of them.
	const r0 = Math.max(130, ...radii.map((r) => Math.SQRT2 * d - r + 60));
	// Top-start, top-end, bottom-end, bottom-start.
	const corners: [number, number][] = [
		[-startSign, -1],
		[startSign, -1],
		[startSign, 1],
		[-startSign, 1]
	];
	const circles: GCircle[] = [{ key: 'center', cx: 0, cy: 0, r: r0 }];
	const chips: GChip[] = [];
	const labels: GLabel[] = [];
	groups.forEach((g, i) => {
		const [sx, sy] = corners[i % 4];
		const r = radii[i];
		const cx = sx * d;
		const cy = sy * d;
		circles.push({ key: g.key, cx, cy, r });
		labels.push({ key: g.key, x: cx, y: sy < 0 ? cy - r - 30 : cy + r + 30 });
		chips.push(...stackAt(g.items, cx, cy));
	});
	const b = boundsOf(circles, labels);
	return {
		circles,
		chips,
		labels,
		lines: [],
		bounds: { ...b, y1: Math.max(b.y1, ...labels.map((l) => l.y + 54)) }
	};
}

/**
 * One big circle with the word in its middle and a small "pocket" circle for each
 * meaning on a ring inside it. Pockets start at the top and go clockwise.
 */
export function layoutPockets(n: number, p: number): { R: number; pockets: { cx: number; cy: number }[]; bounds: Bounds } {
	const ring = n <= 1 ? p + 140 : Math.max((p + 12) / Math.sin(Math.PI / n), p + 140);
	const R = Math.round(ring + p + 36);
	const pockets = Array.from({ length: n }, (_, i) => {
		const a = n === 1 ? Math.PI / 2 : -Math.PI / 2 + (2 * Math.PI * i) / n;
		return { cx: ring * Math.cos(a), cy: ring * Math.sin(a) };
	});
	return { R, pockets, bounds: { x0: -R - 24, y0: -R - 60, x1: R + 24, y1: R + 24 } };
}
