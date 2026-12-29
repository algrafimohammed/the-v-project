import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ringLayout, ringsAround, solveAround, solveHere, startOf, type Region, type RingItem } from '../rings';
import { aroundFast, solveFast } from './rings';
import { FROM } from './rings-wasm';

/** The same numbers every time, so that a difference can be looked at again. */
function random(seed: number) {
	const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
	return { some: next, from: (a: number, b: number) => a + next() * (b - a), whole: (a: number, b: number) => Math.floor(a + next() * (b - a + 1)) };
}
type R = ReturnType<typeof random>;

function item(q: R, i: number, plain: boolean): RingItem {
	const round = q.some() < 0.25;
	const w = q.from(60, 260);
	const h = round ? w : q.from(20, 100);
	return {
		key: `k${i}`,
		w: q.some() < 0.5 ? Math.round(w) : w,
		h: round ? w : Math.round(h),
		lines: q.whole(1, 4),
		...(round ? { round } : {}),
		...(plain
			? {}
			: {
					...(q.some() < 0.3 && !round ? { alt: [{ w: w * 0.7, h: h * 1.6, lines: 3 }, { w: w * 0.5, h: h * 2.2, lines: 4 }] } : {}),
					...(q.some() < 0.12 ? { near: { x: q.from(-200, 200), y: q.from(-200, 200) } } : {}),
					...(round && q.some() < 0.7 ? { first: true } : {}),
					...(q.some() < 0.05 ? { fixed: true } : {})
				})
	};
}

// 120 diagrams each: more than the usual five seconds on a slow machine.
const LONG = 60_000;

describe('places found by WebAssembly', () => {
	it('is made from rings.c as it is now (npm run rings)', () => {
		const now = createHash('sha256').update(readFileSync(new URL('./rings.c', import.meta.url), 'utf8').replaceAll('\r\n', '\n')).digest('hex');
		expect(FROM).toBe(now);
	});

	it('are those the page finds without it, in a circle, an overlap or the rest of a circle', () => {
		const q = random(7);
		for (let n = 0; n < 120; n++) {
			const ins = Array.from({ length: q.whole(1, 3) }, (_, i) => ({ uid: `c${i}`, x: Math.round(q.from(-120, 120)), y: Math.round(q.from(-120, 120)), r: Math.round(q.from(220, 520)) }));
			const outs = Array.from({ length: q.whole(0, 2) }, (_, i) => ({ uid: `o${i}`, x: Math.round(q.from(-600, 600)), y: Math.round(q.from(-600, 600)), r: Math.round(q.from(150, 420)) }));
			const region: Region = { uids: ins.map((c) => c.uid), ins, outs, centre: { x: ins[0].x, y: ins[0].y }, fixed: [{ x: ins[0].x, y: ins[0].y, w: q.from(60, 260), h: 90 }, { x: ins[0].x, y: ins[0].y - ins[0].r, w: 150, h: 40, round: q.some() < 0.2 }] };
			const items = Array.from({ length: q.whole(1, 24) }, (_, i) => item(q, i, false));
			const step = Math.max(9, Math.min(...ins.map((c) => c.r)) / 24);
			const got = solveFast(region, items, step, 1.75);
			expect(got).not.toBeUndefined();
			const here = solveHere(region, items, 1.75);
			if (got) expect(got).toEqual(here);
			// Nothing fits: then things lie on one another, which only happens in the page's own search.
			else expect(here.placed.some((p) => p.tight) || here.s === 0.22).toBe(true);
			expect(ringLayout(region, items).placed).toHaveLength(items.length);
		}
	}, LONG);

	it('are those the page finds without it, in the smallest circle that holds them', () => {
		const q = random(11);
		for (let n = 0; n < 120; n++) {
			const items = Array.from({ length: q.whole(1, 20) }, (_, i) => item(q, i, true));
			const middle = q.some() < 0.5 ? { x: 0, y: 0, w: Math.round(q.from(80, 400)), h: 90 } : null;
			const wide = Math.round(q.from(90, 320));
			const head = (r: number) => [{ x: 0, y: -r + 12, w: wide, h: 24 }];
			const start = startOf(items, middle, 10, 60);
			const got = aroundFast(items, middle, head, 10, start);
			expect(got).toBeDefined();
			expect(got).toEqual(solveAround(items, middle, head, 10, start));
			expect(ringsAround(items, middle, head, 10, 60)).toEqual(got);
		}
	}, LONG);
});
