import type { Bounds } from './layout';

/**
 * The layout of the canvases that hold circles, notes and arrows of the app itself: the settings, About and
 * its pages. Everything is measured in pixels as on a screen at 100%, and x and y are always the middle.
 */

/** Anything that takes room: a circle has a radius, a note or a heading a width and a height. */
export interface Body {
	key: string;
	x: number;
	y: number;
	r?: number;
	w?: number;
	h?: number;
}
export interface Disc extends Body {
	r: number;
}
export interface Head extends Body {
	text: string;
	w: number;
	h: number;
}
/** A note that is there from the start; its height is what its words take. */
export interface Sheet extends Body {
	w: number;
	h: number;
}
export interface Link {
	from: string;
	to: string;
	/** Its words, on the arrow, and the item whose note they open. */
	label?: string;
	open?: string;
	/** An arrow goes on to the next thing; a tie joins a note to what it is about. */
	kind: 'arrow' | 'tie';
	c?: string;
	unsure?: boolean;
}
export interface Laid {
	discs: Disc[];
	heads: Head[];
	sheets: Sheet[];
	links: Link[];
	/** What is in view at first: all of it, or the first screen of what goes on below. */
	bounds: Bounds;
}

const half = (b: Body): [number, number] => (b.r !== undefined ? [b.r, b.r] : [(b.w ?? 0) / 2, (b.h ?? 0) / 2]);

/** How far b has to go from a, and which way, for the two to stand `gap` apart; null when they do. */
export function push(a: Body, b: Body, gap: number): { x: number; y: number } | null {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	if (a.r !== undefined && b.r !== undefined) {
		const need = a.r + b.r + gap;
		const d = Math.hypot(dx, dy);
		if (d >= need) return null;
		if (!d) return { x: need, y: 0 };
		return { x: (dx / d) * (need - d), y: (dy / d) * (need - d) };
	}
	const [aw, ah] = half(a);
	const [bw, bh] = half(b);
	const ox = aw + bw + gap - Math.abs(dx);
	const oy = ah + bh + gap - Math.abs(dy);
	if (ox <= 0 || oy <= 0) return null;
	if (a.r !== undefined || b.r !== undefined) {
		// A circle by the corner of a box may be clear of it though their squares are not.
		const [c, box, s] = a.r !== undefined ? [a, b, 1] : [b, a, -1];
		const [w, h] = half(box);
		const nx = Math.max(box.x - w, Math.min(c.x, box.x + w));
		const ny = Math.max(box.y - h, Math.min(c.y, box.y + h));
		const d = Math.hypot(nx - c.x, ny - c.y);
		const need = c.r! + gap;
		if (d >= need) return null;
		if (d) return { x: (s * (nx - c.x) * (need - d)) / d, y: (s * (ny - c.y) * (need - d)) / d };
	}
	return ox < oy ? { x: dx < 0 ? -ox : ox, y: 0 } : { x: 0, y: dy < 0 ? -oy : oy };
}

/** Moves what overlaps apart, as little as it takes. Those in `fixed` stay; everything else makes room for them. */
export function relax<T extends Body>(bodies: T[], fixed: Set<string>, gap = 12): T[] {
	const out = bodies.map((b) => ({ ...b }));
	for (let turn = 0; turn < 240; turn++) {
		let moved = false;
		for (let i = 0; i < out.length; i++) {
			for (let j = i + 1; j < out.length; j++) {
				const a = out[i];
				const b = out[j];
				const fa = fixed.has(a.key);
				const fb = fixed.has(b.key);
				if (fa && fb) continue;
				const p = push(a, b, gap);
				if (!p || Math.abs(p.x) + Math.abs(p.y) < 0.05) continue;
				moved = true;
				const share = fa ? 0 : fb ? 1 : 0.5;
				a.x -= p.x * share;
				a.y -= p.y * share;
				b.x += p.x * (1 - share);
				b.y += p.y * (1 - share);
			}
		}
		if (!moved) break;
	}
	return out;
}

export function boundsOf(list: Body[], pad = 0): Bounds {
	const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
	for (const c of list) {
		const [w, h] = half(c);
		b.x0 = Math.min(b.x0, c.x - w - pad);
		b.x1 = Math.max(b.x1, c.x + w + pad);
		b.y0 = Math.min(b.y0, c.y - h - pad);
		b.y1 = Math.max(b.y1, c.y + h + pad);
	}
	return b;
}

/** What is in view at first of something W wide: all of it when it fits, or as much from its top as the screen holds. */
export function firstView(all: Bounds, W: number, H: number): Bounds {
	const w = Math.max(W, all.x1 - all.x0);
	const mid = (all.x0 + all.x1) / 2;
	// Only a little too high, it is shown whole, a little smaller.
	if ((all.y1 - all.y0) * 0.8 <= (H * w) / W) return all;
	return { x0: mid - w / 2, x1: mid + w / 2, y0: all.y0, y1: all.y0 + (H * w) / W };
}

export interface Group {
	key: string;
	name?: string;
	items: string[];
}
export const HEAD = 30;
const GAP = 16;

/**
 * Groups of circles in even rows, each group under its name, as large as the room lets them be. Two short groups
 * share a row. Where they would be smaller than `least` they keep that size, and go on below the screen.
 */
export function rows(groups: Group[], W: number, H: number, { least = 116, most = 190, order = 1 }: { least?: number; most?: number; /** -1: from the right, as Arabic reads. */ order?: 1 | -1 } = {}): { discs: Disc[]; heads: Head[]; d: number; height: number } {
	type Row = { g: Group; n: number }[];
	const shelve = (cols: number): Row[] => {
		const out: Row[] = [];
		let left = 0;
		for (const g of groups) {
			const n = Math.min(cols, g.items.length);
			if (g.items.length <= cols && left >= n + 0.3) out[out.length - 1].push({ g, n });
			else {
				out.push([{ g, n }]);
				left = cols;
			}
			left -= n + 0.3;
			if (g.items.length > cols) left = 0;
		}
		return out;
	};
	const named = groups.some((g) => g.name);
	const widest = Math.max(...groups.map((g) => g.items.length));
	const total = groups.reduce((a, g) => a + g.items.length, 0) + groups.length;
	let best = { d: 0, cols: 1, score: -Infinity };
	for (let cols = 1; cols <= total; cols++) {
		const list = shelve(cols);
		const across = Math.max(...list.map((r) => r.reduce((a, x) => a + x.n, 0) + (r.length - 1) * 0.3));
		const lines = list.reduce((a, r) => a + Math.max(...r.map((x) => Math.ceil(x.g.items.length / x.n))), 0);
		const dw = Math.min(most, (W + GAP) / across - GAP);
		const dh = (H - (named ? list.length * (HEAD + GAP + 6) : 0) + GAP) / lines - GAP;
		// All on one screen, as large as can be; else as many across as keep their least size.
		const fits = Math.min(dw, dh);
		// Of two that come out as large, the one shaped more like the room.
		const shape = Math.abs(Math.log((across * H) / (lines * W)));
		const score = fits >= least ? 1000 + fits - shape / 100 : dw >= least ? cols : -1000 + dw;
		const d = fits >= least ? fits : dw;
		if (score > best.score) best = { d, cols, score };
		if (cols > widest * 2 + 2 && dw < least) break;
	}
	const { d, cols } = best;
	const discs: Disc[] = [];
	const heads: Head[] = [];
	let y = 0;
	for (const row of shelve(cols)) {
		const units = row.map((x) => x.n * (d + GAP) - GAP);
		const width = units.reduce((a, b) => a + b, 0) + (row.length - 1) * (GAP + 0.3 * d);
		let x = -width / 2;
		const top = y + (named ? HEAD + 6 : 0);
		let deep = 0;
		row.forEach(({ g, n }, i) => {
			if (g.name) heads.push({ key: `h:${g.key}`, text: g.name, x: order * (x + units[i] / 2), y: y + HEAD / 2, w: Math.min(units[i], [...g.name].length * 11 + 16), h: HEAD });
			g.items.forEach((key, j) => {
				const line = Math.floor(j / n);
				const inLine = Math.min(n, g.items.length - line * n);
				const off = ((n - inLine) * (d + GAP)) / 2;
				discs.push({ key, x: order * (x + off + (j % n) * (d + GAP) + d / 2), y: top + line * (d + GAP) + d / 2, r: d / 2 });
				deep = Math.max(deep, line + 1);
			});
			x += units[i] + GAP + 0.3 * d;
		});
		y = top + deep * (d + GAP);
	}
	return { discs, heads, d, height: y - GAP };
}

/** Where a line between two things begins and ends: on their edges, `gap` away. */
export function between(a: Body, b: Body, gap = 6): { x0: number; y0: number; x1: number; y1: number } | null {
	const d = Math.hypot(b.x - a.x, b.y - a.y);
	if (!d) return null;
	const ux = (b.x - a.x) / d;
	const uy = (b.y - a.y) / d;
	const edge = (c: Body) => {
		if (c.r !== undefined) return c.r;
		const [w, h] = half(c);
		return Math.min(ux ? w / Math.abs(ux) : Infinity, uy ? h / Math.abs(uy) : Infinity);
	};
	const s = edge(a) + gap;
	const e = d - edge(b) - gap;
	if (e - s < 4) return null;
	return { x0: a.x + ux * s, y0: a.y + uy * s, x1: a.x + ux * e, y1: a.y + uy * e };
}
