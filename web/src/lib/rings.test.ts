import { describe, expect, it } from 'vitest';
import { inRegion, type Circle } from './canvas';
import { declutter, enlarge, freeSpot, pocketSize, pocketText, ringLayout, ringsAround, touches, zoomStep, zoomStepUp, type Region, type RingItem } from './rings';

const circle = (r: number, x = 0, y = 0, uid = 'a'): Circle => ({ uid, x, y, r });
const alone = (r: number, x = 0, y = 0): Region => ({ uids: ['a'], ins: [circle(r, x, y)], outs: [], centre: { x, y }, fixed: [{ x, y, w: 160, h: 70 }] });
const items = (n: number, w = 120, h = 27): RingItem[] => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, w, h, lines: 1 }));

function clear(placed: { x: number; y: number; w: number; h: number; round?: boolean }[]) {
	for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) if (touches(placed[i], placed[j])) return false;
	return true;
}

describe('text in rings around a word', () => {
	it('puts every meaning inside the circle, on nothing else', () => {
		for (const n of [1, 5, 20, 60]) {
			const { placed } = ringLayout(alone(500), items(n));
			expect(placed).toHaveLength(n);
			expect(clear(placed)).toBe(true);
			for (const p of placed) {
				expect(inRegion(p.x, p.y, p.w, p.h, [circle(500)], [], 0)).toBe(true);
				expect(touches(p, { x: 0, y: 0, w: 160, h: 70 })).toBe(false);
			}
		}
	});

	it('gives a word with few meanings larger text than one with many', () => {
		expect(ringLayout(alone(400), items(3)).s).toBeGreaterThan(ringLayout(alone(400), items(60)).s);
	});

	it('gives the same places every time, wherever on the canvas the circle is', () => {
		const a = ringLayout(alone(400), items(12)).placed;
		const b = ringLayout(alone(400, 5000, -300), items(12)).placed;
		a.forEach((p, i) => {
			expect(b[i].x - 5000).toBeCloseTo(p.x, 5);
			expect(b[i].y + 300).toBeCloseTo(p.y, 5);
		});
	});

	it('leaves text in a thin overlap inside it', () => {
		const ins = [circle(300), circle(300, 480, 0, 'b')];
		const { placed } = ringLayout({ uids: ['a', 'b'], ins, outs: [], centre: { x: 240, y: 0 }, fixed: [] }, items(3, 90, 40));
		for (const p of placed) expect(inRegion(p.x, p.y, p.w, p.h, ins, [], 0)).toBe(true);
		expect(clear(placed)).toBe(true);
	});
});

describe('the smallest circle around some items', () => {
	it('holds them all without one touching another', () => {
		const round = [100, 60, 60].map((r, i) => ({ key: `b${i}`, w: r * 2, h: r * 2, lines: 1, round: true }));
		const { r, placed } = ringsAround([...round, ...items(4)], null);
		expect(clear(placed)).toBe(true);
		for (const p of placed) expect(Math.hypot(p.x, p.y) + (p.round ? p.w / 2 : 0)).toBeLessThan(r);
	});

	it('packs two equal circles side by side, not one in the middle', () => {
		const two = [150, 150].map((r, i) => ({ key: `b${i}`, w: r * 2, h: r * 2, lines: 1, round: true }));
		expect(ringsAround(two, null).r).toBeLessThan(360);
	});
});

describe('what shows at a zoom', () => {
	it('draws text no smaller than it can be read, and never enlarges it zoomed in', () => {
		expect(enlarge(15, 0.25) * 15 * 0.25).toBeCloseTo(9);
		expect(enlarge(15, 1)).toBe(1);
	});

	it('leaves out what has no room, the last in the list first', () => {
		const at = [0, 60, 120].map((x, i) => ({ key: `k${i}`, x, y: 0, w: 50, h: 20, e: 2 }));
		expect([...declutter(at, [])]).toEqual(['k0', 'k2']);
		expect(declutter(at.map((x) => ({ ...x, e: 1 })), []).size).toBe(3);
	});

	it('steps the zoom, always at or below the real one', () => {
		for (const k of [0.1, 0.33, 0.5, 1, 2.7]) {
			expect(zoomStep(k)).toBeLessThanOrEqual(k * 1.0001);
			expect(zoomStep(k)).toBeGreaterThan(k / 1.13);
		}
	});
});

describe('a meaning put down by hand', () => {
	it('stays where it was put when that is free, and goes to the nearest free spot when it is not', () => {
		const taken = [{ x: 0, y: 0, w: 100, h: 40 }];
		expect(freeSpot({ x: 150, y: 0 }, { w: 60, h: 20 }, [circle(300)], [], taken)).toEqual({ x: 150, y: 0 });
		const p = freeSpot({ x: 10, y: 5 }, { w: 60, h: 20 }, [circle(300)], [], taken)!;
		expect(touches({ ...p, w: 60, h: 20 }, taken[0])).toBe(false);
		expect(Math.hypot(p.x - 10, p.y - 5)).toBeLessThan(60);
		// The size of something already on the canvas comes with its old place: the new one counts.
		const kept = freeSpot({ x: 10, y: 5 }, { x: 500, y: 500, w: 60, h: 20 } as { w: number; h: number }, [circle(300)], [], taken)!;
		expect(touches({ ...kept, w: 60, h: 20 }, taken[0])).toBe(false);
	});
});

describe('pockets of a word across', () => {
	it('has room for the whole meaning, and shows words first zoomed out', () => {
		const long = pocketSize(900, 2);
		expect(long.p).toBeGreaterThan(pocketSize(80, 2).p);
		expect(pocketText(long.p, long.w, 900, [80, 60], 1)).toMatchObject({ gloss: 14.5, words: 2 });
		const far = pocketText(long.p, long.w, 900, [80, 60], 0.25);
		expect(far.gloss * 0.25).toBeCloseTo(9);
		expect(far.words).toBeGreaterThan(0);
	});

	it('leaves out a word wider than its pocket', () => {
		expect(pocketText(70, 104, 80, [400], 0.2).words).toBe(0);
	});
});

describe('the zoom steps', () => {
	it('has a step at or above any zoom, so what needs that zoom shows there', () => {
		for (const k of [0.13, 0.5, 0.77, 1, 1.12, 1.9]) {
			const up = zoomStepUp(k);
			expect(up).toBeGreaterThanOrEqual(k * 0.99999);
			expect(up).toBeLessThan(k * 1.13);
			expect(zoomStep(up * 1.005)).toBeCloseTo(up, 6);
		}
	});
});

/* ---- The same places as ever: these were written down with the first, slower version of the layout ---- */

/** Made-up meanings, the same ones every time. */
const sample = (n: number, seed: number): RingItem[] =>
	Array.from({ length: n }, (_, i) => {
		const v = (seed * 7919 + i * 104729) % 1009;
		const w = 90 + (v % 150);
		return v % 7 === 0
			? { key: `r${i}`, w, h: w, lines: 1, round: true, first: seed % 2 === 0 }
			: { key: `k${i}`, w, h: 27 + 23 * (v % 3), lines: 1 + (v % 3), ...(v % 5 === 0 ? { alt: [{ w: Math.round(w * 0.7), h: 96, lines: 4 }] } : {}) };
	});
/** Where everything is, as one short number: it changes when anything moves by a hundredth. */
const print = (placed: { x: number; y: number; w: number }[]) => placed.reduce((a, p) => (Math.imul(a, 31) + Math.round(p.x * 100) * 7 + Math.round(p.y * 100) * 3 + Math.round(p.w * 100)) | 0, 0);

describe('meanings keep their places', () => {
	const lens = [
		{ uid: 'a', x: 0, y: 0, r: 420 },
		{ uid: 'b', x: 330, y: 40, r: 380 }
	];
	const word = { x: -60, y: 0, w: 180, h: 90 };
	it.each([
		['overlap', 5, -13094233],
		['overlap', 14, 739754163],
		['beside', 9, 517282392],
		['beside', 22, -1457268497],
		['alone', 12, 1524208890],
		['alone', 41, -2042620664],
		['around', 8, -633032461],
		['around', 18, 1625346969],
		['bubble', 3, 19622457],
		['bubble', 11, -125591155]
	])('%s, %i meanings', (what, n, want) => {
		const items = sample(n, n);
		const got =
			what === 'overlap'
				? ringLayout({ uids: ['a', 'b'], ins: lens, outs: [], centre: { x: 180, y: 20 }, fixed: [] }, items)
				: what === 'beside'
					? ringLayout({ uids: ['a'], ins: [lens[0]], outs: [lens[1]], centre: { x: -60, y: 0 }, fixed: [word] }, items)
					: what === 'alone'
						? ringLayout({ uids: ['a'], ins: [{ ...lens[0], r: 500 }], outs: [], centre: { x: 0, y: 0 }, fixed: [{ ...word, x: 0 }] }, items)
						: ringsAround(items.map(({ first, alt, ...x }) => x), what === 'around' ? { ...word, x: 0 } : null, (r) => [{ x: 0, y: -r + 21, w: 160, h: 42 }], 10, 120);
		expect(print(got.placed)).toBe(want);
	});
});
