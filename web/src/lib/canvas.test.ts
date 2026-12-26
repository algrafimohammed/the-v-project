import { describe, expect, it } from 'vitest';
import { adjacency, cliques, groupsOk, headAngle, heldBack, KEEP, labelSize, overlaps, placeNew, radiusRange, nearestOk, refit, scatter, sharedParts, swallows, tidyDrop, wordPlace, inRegion, type Circle } from './canvas';

const c = (uid: string, x: number, y: number, r = 100): Circle => ({ uid, x, y, r });

describe('diagrams on the compare canvas', () => {
	it('finds the groups of circles that all overlap', () => {
		const cs = [c('a', 0, 0), c('b', 120, 0), c('c', 60, 100), c('d', 600, 0)];
		const groups = cliques(
			cs.map((x) => x.uid),
			adjacency(cs)
		);
		expect(groups).toContainEqual(['a', 'b', 'c']);
		expect(groups).toContainEqual(['d']);
	});

	it('allows three circles in one diagram but not four', () => {
		expect(groupsOk([c('a', 0, 0), c('b', 120, 0), c('c', 60, 100)])).toBe(true);
		expect(groupsOk([c('a', 0, 0), c('b', 120, 0), c('c', 60, 100), c('d', 60, 30)])).toBe(false);
	});

	it('lets one circle sit in two diagrams at once', () => {
		// b overlaps a and c, but a and c do not touch: two diagrams of two, sharing b.
		const cs = [c('a', 0, 0), c('b', 150, 0), c('c', 300, 0)];
		expect(overlaps(cs[0], cs[2])).toBe(false);
		expect(groupsOk(cs)).toBe(true);
	});

	it('places a second word over the first, a third in the middle of both, a fourth apart', () => {
		const cs: Circle[] = [c('a', 0, 0)];
		const p2 = placeNew(cs, 100, 'a');
		cs.push(c('b', p2.x, p2.y));
		expect(overlaps(cs[0], cs[1])).toBe(true);
		const p3 = placeNew(cs, 100, 'b');
		cs.push(c('c', p3.x, p3.y));
		expect(overlaps(cs[2], cs[0]) && overlaps(cs[2], cs[1])).toBe(true);
		const p4 = placeNew(cs, 100, 'c');
		const d = c('d', p4.x, p4.y);
		expect(groupsOk([...cs, d])).toBe(true);
	});

	it('joins two circles whose edges barely cross, and parts two that were joined', () => {
		const cs = [c('a', 0, 0), c('b', 190, 10)];
		const joined = { ...cs[1], ...tidyDrop(cs, 'b', new Set()) };
		expect(Math.hypot(joined.x, joined.y)).toBeCloseTo(160);
		const parted = { ...cs[1], ...tidyDrop(cs, 'b', new Set(['a'])) };
		expect(overlaps(cs[0], parted)).toBe(false);
	});

	it('leaves a circle where it was dropped when it plainly overlaps or stands apart', () => {
		expect(tidyDrop([c('a', 0, 0), c('b', 120, 0)], 'b', new Set(['a']))).toEqual({ x: 120, y: 0 });
		expect(tidyDrop([c('a', 0, 0), c('b', 400, 0)], 'b', new Set(['a']))).toEqual({ x: 400, y: 0 });
	});

	it('finds the nearest allowed place to a drop', () => {
		expect(nearestOk(() => true, 100)).toEqual({ dx: 0, dy: 0 });
		const got = nearestOk((dx) => dx >= 30, 200, 5)!;
		expect(got.dx).toBeGreaterThanOrEqual(30);
		expect(Math.hypot(got.dx, got.dy)).toBeLessThan(45);
		expect(nearestOk(() => false, 100)).toBeNull();
	});

	it('keeps the picture when circles change size on their own', () => {
		const cs = [c('a', 0, 0, 300), c('b', 400, 0, 200), c('far', 2000, 0, 100)];
		const small = refit(cs, new Map([['a', 150]]));
		const d = Math.hypot(small[0].x - small[1].x, small[0].y - small[1].y);
		// They overlapped by a fifth of the way; for the smaller size they still do.
		expect(d / 350).toBeCloseTo(400 / 500, 2);
		expect(small[2]).toMatchObject({ x: 2000, y: 0 });
		const back = refit(small, new Map([['a', 300]]));
		expect(Math.hypot(back[0].x - back[1].x, back[0].y - back[1].y)).toBeCloseTo(400, 0);
	});

	it('leaves the smaller circle a part of its own when the other grows', () => {
		const cs = [c('a', 0, 0, 100), c('b', 60, 0, 100)];
		const grown = refit(cs, new Map([['a', 400]]));
		expect(swallows(cs[0], cs[1])).toBe(false);
		expect(swallows(grown[0], { ...grown[1], r: grown[1].r * 1.01 })).toBe(false);
		expect(overlaps(grown[0], grown[1])).toBe(true);
	});

	it('pushes a circle that grew off one it stood apart from', () => {
		const cs = [c('a', 0, 0, 100), c('b', 230, 0, 100)];
		const grown = refit(cs, new Map([['a', 200]]));
		expect(overlaps(grown[0], grown[1])).toBe(false);
	});

	it('puts a meaning three words share where they overlap, two by two when all three leave a gap', () => {
		// The gap: each pair overlaps, and no point is in all three.
		const gap = [c('a', 0, 0, 250), c('b', 450, 0, 250), c('d', 225, 390, 250)];
		expect(sharedParts(['a', 'b', 'd'], gap).sort()).toEqual([['a', 'b'], ['a', 'd'], ['b', 'd']]);
		expect(sharedParts(['a', 'd'], gap)).toEqual([['a', 'd']]);
		// Closer, they have a part in common, and the meaning is there once.
		expect(sharedParts(['a', 'b', 'd'], [c('a', 0, 0, 250), c('b', 300, 0, 250), c('d', 150, 260, 250)])).toEqual([['a', 'b', 'd']]);
		// One circle inside the overlap of the others, and two on the same spot.
		expect(sharedParts(['a', 'b', 'd'], [c('a', 0, 0, 250), c('b', 300, 0, 250), c('d', 150, 0, 40)])).toEqual([['a', 'b', 'd']]);
		expect(sharedParts(['a', 'b', 'd'], [c('a', 0, 0, 250), c('b', 0, 0, 250), c('d', 300, 0, 250)])).toEqual([['a', 'b', 'd']]);
		// A row: the middle one overlaps both, the ends do not meet; and a word alone.
		expect(sharedParts(['a', 'b', 'd'], [c('a', 0, 0, 250), c('b', 400, 0, 250), c('d', 800, 0, 250)])).toEqual([['a', 'b'], ['b', 'd']]);
		expect(sharedParts(['a'], gap)).toEqual([['a']]);
	});

	it('writes a word inside its own part, smaller when the part is thin', () => {
		const a = c('a', 0, 0, 300);
		const b = c('b', 200, 0, 300);
		const at = wordPlace(a, [a, b], 150, 80);
		expect(inRegion(at.x, at.y, 150 * at.s, 80 * at.s, [a], [b], 0)).toBe(true);
	});

	it('turns the head away from the circles a circle overlaps', () => {
		expect(headAngle(c('a', 0, 0), [c('a', 0, 0)])).toBeCloseTo(-Math.PI / 2);
		// b is to the right of a, so a's head points left.
		expect(Math.abs(headAngle(c('a', 0, 0), [c('a', 0, 0), c('b', 120, 0)]))).toBeCloseTo(Math.PI);
	});
});

describe('meanings in their own part of a diagram', () => {
	it('wraps a meaning onto more lines when its part is too thin for one line', () => {
		const a = c('a', 0, 0, 300);
		const b = c('b', 200, 0, 200);
		const size = labelSize('ability to notice or judge', false, 190);
		const [p] = scatter([a, b], [{ key: 'k', uids: ['b'], ...size, seed: 'k' }], []);
		// Its middle is in b's own part, not in the overlap.
		expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(b.r);
		expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeGreaterThan(a.r);
		expect(p.lines).toBeGreaterThan(1);
	});

	it('never falls back to a spot in another part when nothing fits', () => {
		const a = c('a', 0, 0, 300);
		const b = c('b', 130, 0, 200);
		const [p] = scatter([a, b], [{ key: 'k', uids: ['b'], w: 400, h: 200, seed: 'k' }], []);
		expect(p.tight).toBe(true);
		expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(b.r);
		expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeGreaterThan(a.r);
	});

	it('never lets one circle cover another', () => {
		// A small circle near the middle of a big one has no part of its own.
		expect(swallows(c('a', 0, 0, 300), c('b', 50, 0, 100))).toBe(true);
		expect(swallows(c('b', 50, 0, 100), c('a', 0, 0, 300))).toBe(true);
		// Two circles of the same size overlapping deeply still each keep a part.
		expect(swallows(c('a', 0, 0, 100), c('b', 80, 0, 100))).toBe(false);
	});

	it('stops a growing circle before it covers its neighbour', () => {
		const a = c('a', 0, 0, 100);
		const b = c('b', 150, 0, 100);
		const [, hi] = radiusRange(a, [b]);
		expect(swallows({ ...a, r: hi - 1 }, b)).toBe(false);
		expect(swallows({ ...a, r: hi + 2 }, b)).toBe(true);
	});

	it('stops a shrinking circle before it disappears inside its neighbour', () => {
		const a = c('a', 0, 0, 250);
		const b = c('b', 150, 0, 300);
		const [lo] = radiusRange(a, [b]);
		expect(swallows({ ...a, r: lo + 1 }, b)).toBe(false);
		expect(swallows({ ...a, r: lo - 2 }, b)).toBe(true);
	});

	it('leaves alone a pair that already breaks the rule, so an old layout never jumps', () => {
		expect(radiusRange(c('a', 0, 0, 300), [c('b', 10, 0, 100)])).toEqual([0, Infinity]);
	});

	it('marks text placed on top of other text as crowded', () => {
		const one = [c('a', 0, 0, 60)];
		const items = [0, 1, 2, 3].map((i) => ({ key: `k${i}`, uids: ['a'], w: 70, h: 40, seed: `k${i}` }));
		const placed = scatter(one, items, []);
		expect(placed.some((p) => p.crowded || p.tight)).toBe(true);
		const roomy = scatter([c('a', 0, 0, 400)], items, []);
		expect(roomy.some((p) => p.crowded || p.tight)).toBe(false);
	});
});

describe('sizes that hold each other', () => {
	it('keeps a circle from covering its neighbour that shrinks as much as it grows', () => {
		const cs = [c('a', 0, 0, 302), c('b', 121, 0, 302)];
		expect(swallows(cs[0], cs[1])).toBe(false);
		const next = refit(cs, new Map([['a', 354], ['b', 250]]));
		expect(next.map((x) => x.r)).toEqual([354, 250]);
		// A hair of rounding aside, the smaller one keeps the part of its own it had to have.
		expect((Math.hypot(next[0].x - next[1].x, next[0].y - next[1].y) + 250 - 354) / 250).toBeGreaterThan(KEEP - 0.01);
		expect(overlaps(next[0], next[1])).toBe(true);
		// Nothing changed: nothing moves.
		expect(refit(cs, new Map())).toEqual(cs);
	});

	it('changes a box only as far as what is linked with it can follow', () => {
		const cur = { x: 0, y: 0, w: 200, h: 100 };
		// Its right edge pulled 100 out, and allowed half of that: the left edge stays at -100.
		expect(heldBack(cur, { w: 300, h: 100, x: 50, y: 0 }, 1.25)).toEqual({ w: 250, h: 100, x: 25, y: 0 });
		expect(heldBack(cur, { w: 300, h: 160, x: 50, y: 30 }, 1)).toEqual({ w: 200, h: 100, x: 0, y: 0 });
		// Nothing holds it back, or only its height changes.
		expect(heldBack(cur, { w: 300, h: 160, x: 50, y: 30 }, 1.5)).toEqual({ w: 300, h: 160, x: 50, y: 30 });
		expect(heldBack(cur, { w: 200, h: 160, x: 0, y: 30 }, 1)).toEqual({ w: 200, h: 160, x: 0, y: 30 });
	});
});
