import { describe, expect, it } from 'vitest';
import { between, boundsOf, firstView, push, relax, rows, type Body, type Group } from './circle-canvas';

const apart = (list: Body[], gap = 0) => {
	for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (push(list[i], list[j], gap)) return `${list[i].key}+${list[j].key}`;
	return '';
};
const groups: Group[] = [
	{ key: 'look', name: 'Look', items: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'] },
	{ key: 'words', name: 'Words', items: ['b1', 'b2', 'b3'] },
	{ key: 'ety', name: 'Etymologies', items: ['c1', 'c2', 'c3', 'c4'] },
	{ key: 'prefs', name: 'Preferences', items: ['d1', 'd2', 'd3', 'd4'] }
];

describe('rows', () => {
	for (const [name, W, H] of [['a computer', 1392, 650], ['a small one', 1232, 560], ['a phone', 342, 650], ['a very narrow phone', 280, 520]] as const) {
		it(`puts every circle once, clear of the others and of the headings, on ${name}`, () => {
			const got = rows(groups, W, H);
			expect(got.discs.map((d) => d.key).sort()).toEqual(groups.flatMap((g) => g.items).sort());
			expect(apart([...got.discs, ...got.heads])).toBe('');
			const b = boundsOf(got.discs);
			expect(b.x1 - b.x0).toBeLessThanOrEqual(W + 1);
		});
	}
	it('shows all on one screen where they fit, and keeps them large on a phone', () => {
		expect(rows(groups, 1392, 650).height).toBeLessThanOrEqual(650);
		expect(rows(groups, 342, 650).d).toBeGreaterThanOrEqual(116);
	});
	it('starts at the right for Arabic', () => {
		const [ltr, rtl] = [1, -1].map((order) => rows(groups, 1392, 650, { order: order as 1 | -1 }).discs);
		expect(rtl.map((d) => d.x)).toEqual(ltr.map((d) => -d.x));
	});
});

describe('relax', () => {
	const start = [...rows(groups, 1392, 650).discs, ...rows(groups, 1392, 650).heads];
	it('leaves what is apart as it is', () => {
		expect(relax(start, new Set(), 6)).toEqual(start);
	});
	it('makes room for a circle that grows, moves or both, and never moves that one', () => {
		for (const key of ['a1', 'a4', 'b2', 'c4', 'd3'])
			for (const [dx, dy, s] of [[0, 0, 1.8], [220, 90, 1], [-300, -160, 2.4]]) {
				const list = start.map((b) => (b.key === key ? { ...b, x: b.x + dx, y: b.y + dy, r: b.r! * s } : b));
				const got = relax(list, new Set([key]));
				expect(apart(got, 0)).toBe('');
				expect(got.find((b) => b.key === key)).toEqual(list.find((b) => b.key === key));
			}
	});
	it('parts two circles on the very same spot', () => {
		const got = relax([{ key: 'a', x: 0, y: 0, r: 50 }, { key: 'b', x: 0, y: 0, r: 50 }], new Set(['a']));
		expect(apart(got)).toBe('');
	});
});

it('draws a line from edge to edge, and none between things that touch', () => {
	expect(between({ key: 'a', x: 0, y: 0, r: 10 }, { key: 'b', x: 100, y: 0, w: 40, h: 20 }, 0)).toEqual({ x0: 10, y0: 0, x1: 80, y1: 0 });
	expect(between({ key: 'a', x: 0, y: 0, r: 50 }, { key: 'b', x: 100, y: 0, r: 50 })).toBeNull();
});

it('shows the top of what goes on below the screen at its own size', () => {
	expect(firstView({ x0: -150, x1: 150, y0: 0, y1: 2000 }, 340, 600)).toEqual({ x0: -170, x1: 170, y0: 0, y1: 600 });
	expect(firstView({ x0: -150, x1: 150, y0: 0, y1: 500 }, 340, 600).y1).toBe(500);
});
