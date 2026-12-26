import { describe, expect, it } from 'vitest';
import { spreadPointers, type Side4 } from './edges';

const at = (side: Side4, x: number, y: number, label = 'word') => ({ side, x, y, label });

describe('pointers to things out of view', () => {
	it('sit against their own edge, on all four sides', () => {
		const got = spreadPointers([at('left', 300, 200), at('right', 300, 200), at('top', 300, 200), at('bottom', 300, 200)], 1000, 600);
		expect(got.map((o) => [o.x, o.y])).toEqual([[8, 200], [992, 200], [300, 8], [300, 592]]);
	});
	it('on one side move apart, so that none covers another', () => {
		const ys = spreadPointers([1, 2, 3, 4].map(() => at('left', 0, 580)), 1000, 600).map((o) => o.y).sort((a, b) => a - b);
		for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(30);
		expect(ys.at(-1)).toBeLessThanOrEqual(514);
		const top = spreadPointers([at('top', 500, 0, 'a long name here'), at('top', 505, 0, 'another long name')], 1000, 600);
		expect(Math.abs(top[0].x - top[1].x)).toBeGreaterThan(130);
	});
	it('stay inside the window however many there are', () => {
		for (const o of spreadPointers(Array.from({ length: 40 }, (_, i) => at('right', 0, i * 9)), 400, 500)) {
			expect(o.y).toBeGreaterThanOrEqual(0);
			expect(o.y).toBeLessThanOrEqual(500);
		}
	});

	it('keeps the ones at the top off the controls there', () => {
		const bar = { x0: 600, y0: 10, x1: 990, y1: 56 };
		const [near] = spreadPointers([at('top', 900, 0)], 1000, 600, [bar]);
		expect(near.x).toBeLessThan(600);
		expect(near.y).toBe(8);
		// On a phone the controls take the whole row: the pointer sits under them.
		const [under] = spreadPointers([at('top', 200, 0)], 390, 800, [{ x0: 10, y0: 10, x1: 380, y1: 56 }]);
		expect(under.y).toBeGreaterThan(56);
	});
	it('get a row each on a narrow phone, however many are above and beside it', () => {
		const long = 'a name as wide as they come';
		const got = spreadPointers([...Array.from({ length: 11 }, (_, i) => at('top', 160, i, long)), at('left', 0, 300, long)], 320, 640);
		const rows = got.filter((o) => o.side === 'top').map((o) => o.y);
		expect(new Set(rows).size).toBe(11);
		// Not over the one at the side either (its middle is at its height, theirs are 34 high).
		const side = got.find((o) => o.side === 'left')!.y;
		for (const y of rows) expect(y + 34 <= side - 17 || y >= side + 17).toBe(true);
	});
});
