import { describe, expect, it } from 'vitest';
import { CHIP_W, CHIP_H, fitView, layoutOne, layoutTwo, zoomAt, MAX_ZOOM } from './layout';

const ids = (n: number, p = 'c') => Array.from({ length: n }, (_, i) => `${p}${i}`);

describe('layoutTwo', () => {
	it('puts word A on the reading-start side', () => {
		const ltr = layoutTwo(ids(2), ids(1, 'x'), ids(2, 'y'), 1);
		const rtl = layoutTwo(ids(2), ids(1, 'x'), ids(2, 'y'), -1);
		expect(ltr.circles[0].cx).toBeLessThan(ltr.circles[1].cx);
		expect(rtl.circles[0].cx).toBeGreaterThan(rtl.circles[1].cx);
	});

	it('keeps chips of one column from overlapping', () => {
		const l = layoutTwo(ids(7), [], [], 1);
		const ys = l.chips.map((c) => c.y).sort((p, q) => p - q);
		for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(CHIP_H);
	});

	it('grows the circles so a long column fits inside the bounds', () => {
		const small = layoutTwo(ids(2), [], [], 1);
		const big = layoutTwo(ids(9), [], [], 1);
		expect(big.circles[0].r).toBeGreaterThan(small.circles[0].r);
		for (const c of big.chips) {
			expect(c.y).toBeGreaterThanOrEqual(big.bounds.y0);
			expect(c.y + CHIP_H).toBeLessThanOrEqual(big.bounds.y1);
			expect(c.x).toBeGreaterThanOrEqual(big.bounds.x0);
			expect(c.x + CHIP_W).toBeLessThanOrEqual(big.bounds.x1);
		}
	});

	it('centres shared meanings in the overlap', () => {
		const l = layoutTwo([], ids(3), [], 1);
		for (const c of l.chips) expect(c.x + CHIP_W / 2).toBe(0);
	});
});

describe('layoutOne', () => {
	it('uses two columns for many meanings', () => {
		const l = layoutOne(ids(8));
		expect(new Set(l.chips.map((c) => c.x)).size).toBe(2);
	});
});

describe('view maths', () => {
	it('fits the bounds inside the viewport without zooming past 100%', () => {
		const v = fitView({ x0: -100, y0: -50, x1: 100, y1: 50 }, 1000, 800);
		expect(v.k).toBe(1);
		expect(v.x).toBe(500);
		expect(v.y).toBe(400);
		const tight = fitView({ x0: -1000, y0: -500, x1: 1000, y1: 500 }, 400, 300);
		expect(tight.k).toBeLessThan(1);
	});

	it('keeps the point under the cursor still while zooming', () => {
		const v = { x: 10, y: 20, k: 1 };
		const z = zoomAt(v, 2, 110, 70);
		// World point under the cursor before and after
		expect((110 - v.x) / v.k).toBeCloseTo((110 - z.x) / z.k);
		expect((70 - v.y) / v.k).toBeCloseTo((70 - z.y) / z.k);
		expect(zoomAt({ x: 0, y: 0, k: 3 }, 10, 0, 0).k).toBe(MAX_ZOOM);
	});
});

import { columnRadius, layoutAcross, layoutMeaning } from './layout';

describe('layoutAcross', () => {
	const L = layoutAcross(
		['m1', 'm2', 'm3'],
		[
			{ key: 'en', items: ['w1', 'w2'] },
			{ key: 'it', items: ['w3'] },
			{ key: 'fa', items: [] }
		],
		[
			['m1', 'w1'],
			['m2', 'w3'],
			['m9', 'w1']
		]
	);
	it('puts the other languages on the reading-end side, in a column that does not overlap', () => {
		const groups = L.circles.slice(1);
		for (const c of groups) expect(c.cx - c.r).toBeGreaterThan(L.circles[0].r);
		for (let i = 1; i < groups.length; i++)
			expect(groups[i].cy - groups[i].r).toBeGreaterThan(groups[i - 1].cy + groups[i - 1].r);
	});
	it('mirrors for right-to-left', () => {
		const R = layoutAcross(['m1'], [{ key: 'en', items: ['w1'] }], [], -1);
		expect(R.circles[1].cx).toBeLessThan(0);
	});
	it('draws a line only between chips that exist', () => {
		expect(L.lines.map((l) => l.from + l.to)).toEqual(['m1w1', 'm2w3']);
	});
	it('keeps every chip inside its circle', () => {
		for (const c of L.circles) {
			const inside = L.chips.filter((ch) => Math.hypot(ch.x + 100 - c.cx, ch.y + 32 - c.cy) < c.r);
			for (const ch of inside) {
				for (const [dx, dy] of [
					[0, 0],
					[200, 0],
					[0, 64],
					[200, 64]
				])
					expect(Math.hypot(ch.x + dx - c.cx, ch.y + dy - c.cy)).toBeLessThanOrEqual(c.r);
			}
		}
	});
});

describe('layoutMeaning', () => {
	it('overlaps each language circle with the middle and keeps neighbours apart', () => {
		const L = layoutMeaning([
			{ key: 'ar', items: ['a', 'b', 'c', 'd', 'e'] },
			{ key: 'en', items: ['f'] },
			{ key: 'it', items: ['g', 'h'] },
			{ key: 'fa', items: [] }
		]);
		const [mid, ...rest] = L.circles;
		for (const c of rest) expect(Math.hypot(c.cx, c.cy)).toBeLessThan(mid.r + c.r);
		for (let i = 0; i < rest.length; i++) {
			const a = rest[i];
			const b = rest[(i + 1) % rest.length];
			expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan(a.r + b.r);
		}
		expect(columnRadius(5)).toBeGreaterThan(columnRadius(1));
	});
});
