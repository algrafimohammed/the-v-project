/**
 * The search for places in rings.ts, done by WebAssembly where the browser has it: it takes most of the
 * time a word needs to open, and is about ten times as fast there from the first word on. What it does and
 * why is written in rings.ts, which goes on by itself without it; the two give the same places to the last digit
 * (rings.test.ts beside this file compares them).
 */
import type { Box, Placed } from '../canvas';
import type { Region, RingItem } from '../rings';
import { WASM } from './rings-wasm';

interface Fast {
	memory: WebAssembly.Memory;
	items(): number;
	sizes(): number;
	ins(): number;
	outs(): number;
	fixed(): number;
	turn(): number;
	best(): number;
	solve(items: number, ins: number, outs: number, fixed: number, cx: number, cy: number, step: number, most: number, pi: number): number;
	around(items: number, middle: number, pad: number, start: number): number;
}
/** What there is room for, as in rings.c. */
const MOST = { items: 600, sizes: 2400, circles: 64, boxes: 1200 };

let fast: Fast | null | undefined;
/** Writes the boxes to keep clear of in a circle of this size, and says how many there are. */
let fixedIn: (r: number) => number = () => 0;

function load(): Fast | null {
	if (fast !== undefined) return fast;
	try {
		const bytes = Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0));
		fast = new WebAssembly.Instance(new WebAssembly.Module(bytes), { js: { fixed: (r: number) => fixedIn(r) } }).exports as unknown as Fast;
		new Float64Array(fast.memory.buffer, fast.turn(), 16).set([...Array(16)].map((_, i) => (i < 8 ? Math.cos : Math.sin)(((i % 8) * Math.PI) / 4)));
	} catch {
		fast = null;
	}
	return fast;
}

const room = (f: Fast, at: number, n: number) => new Float64Array(f.memory.buffer, at, n);

function writeItems(f: Fast, items: RingItem[]) {
	const to = room(f, f.items(), items.length * 10);
	const alt = room(f, f.sizes(), MOST.sizes * 2);
	let a = 0;
	items.forEach((i, k) => {
		to.set([i.w, i.h, i.round ? 1 : 0, i.first ? 1 : 0, i.fixed ? 1 : 0, i.near ? 1 : 0, i.near?.x ?? 0, i.near?.y ?? 0, a, i.alt?.length ?? 0], k * 10);
		for (const s of i.alt ?? []) alt.set([s.w, s.h], 2 * a++);
	});
}
const boxes = (list: (Box & { round?: boolean })[]) => list.flatMap((b) => [b.x, b.y, b.w, b.h, b.round ? 1 : 0]);

function read(f: Fast, items: RingItem[], uids: string[]): Placed[] {
	const got = room(f, f.best(), items.length * 5);
	return items.map((it, k) => {
		const [x, y, w, h, size] = got.subarray(k * 5, k * 5 + 5);
		return { key: it.key, uids, x, y, w, h, lines: size ? it.alt![size - 1].lines : it.lines, ...(it.round ? { round: true } : {}) };
	});
}
const fits = (items: RingItem[], fixed: number) => items.length <= MOST.items && fixed <= MOST.boxes && items.reduce((a, i) => a + (i.alt?.length ?? 0), 0) <= MOST.sizes;

/** Where everything goes in a region and how large, null when nothing fits, and undefined when it has to be found without this. */
export function solveFast(r: Region, items: RingItem[], step: number, max: number): { placed: Placed[]; s: number } | null | undefined {
	const f = load();
	if (!f || !fits(items, r.fixed.length) || r.ins.length > MOST.circles || r.outs.length > MOST.circles) return undefined;
	writeItems(f, items);
	const circles = (at: number, list: Region['ins']) => room(f, at, list.length * 3).set(list.flatMap((c) => [c.x, c.y, c.r]));
	circles(f.ins(), r.ins);
	circles(f.outs(), r.outs);
	room(f, f.fixed(), r.fixed.length * 5).set(boxes(r.fixed));
	const s = f.solve(items.length, r.ins.length, r.outs.length, r.fixed.length, r.centre.x, r.centre.y, step, max, Math.PI);
	return s < 0 ? undefined : s ? { s, placed: read(f, items, r.uids) } : null;
}

/** The smallest circle from `start` on that holds everything, and the places in it; undefined when it has to be found without this. */
export function aroundFast(items: RingItem[], middle: Box | null, fixedAt: (r: number) => Box[], pad: number, start: number): { r: number; placed: Placed[] } | undefined {
	const f = load();
	if (!f || !fits(items, 0)) return undefined;
	writeItems(f, items);
	fixedIn = (r) => {
		const all = [...(middle ? [middle] : []), ...fixedAt(r)];
		room(f, f.fixed(), all.length * 5).set(boxes(all));
		return all.length;
	};
	const r = f.around(items.length, middle ? 1 : 0, pad, start);
	return r > 0 ? { r: Math.round(r), placed: read(f, items, ['r']) } : undefined;
}
