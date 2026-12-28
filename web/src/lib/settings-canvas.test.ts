import { describe, expect, it } from 'vitest';
import { clash, layPair, layTab, OPT, placeAround, TOPIC, type Disc, type PlacedTab, type TabSpec } from './settings-canvas';

const opts = (...keys: string[]) => keys.map((k): [string, number] => [k, OPT]);
const custom: TabSpec = { loose: [], bubbles: [{ key: 'words', items: opts('a', 'b', 'c') }, { key: 'ety', items: opts('d', 'e', 'f', 'g') }, { key: 'prefs', items: opts('h', 'i', 'j', 'k') }, { key: 'look', items: opts('l', 'm', 'n', 'o') }], title: { w: 430, h: 76 }, least: 400 };
const access: TabSpec = { loose: opts('read', 'speak'), bubbles: [], title: { w: 330, h: 76 }, least: 300 };
const shared = opts('font', 'colors', 'names');

/** Every circle in a tab, from its middle: loose options, bubbles, and what the bubbles hold. */
const inside = (t: PlacedTab) => [...t.loose, ...t.bubbles];
const apart = (list: Disc[], room = 0) => {
	for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r + room - 0.5);
};
const holds = (t: Disc, list: Disc[]) => {
	for (const c of list) expect(Math.hypot(c.x - t.x, c.y - t.y) + c.r).toBeLessThanOrEqual(t.r + 0.5);
};

describe('the settings canvas', () => {
	it('keeps every option inside its circle, and none over another', () => {
		for (const spec of [custom, access, { loose: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((k): [string, number] => [k, TOPIC]), bubbles: [], title: { w: 260, h: 76 }, middle: { w: 430, h: 430, round: true }, least: 300 }]) {
			const t = layTab(spec);
			apart(inside(t));
			holds({ x: 0, y: 0, r: t.r }, inside(t));
			for (const b of t.bubbles) {
				apart(b.items);
				holds({ x: 0, y: 0, r: b.r }, b.items);
				for (const i of b.items) expect(i.y - i.r).toBeGreaterThan(b.head.y - b.r * 0.2);
			}
		}
	});

	it('puts what two circles share where they overlap, and the rest outside it, at any angle', () => {
		for (let a = -Math.PI; a < Math.PI; a += Math.PI / 6) {
			const p = layPair(custom, access, shared, a);
			const at = { x: Math.cos(a) * p.d, y: Math.sin(a) * p.d, r: p.b.r };
			const mine = { x: 0, y: 0, r: p.a.r };
			holds(mine, p.shared);
			holds(at, p.shared);
			apart(p.shared);
			apart([...inside(p.a), at]);
			apart([...inside(p.b), { x: -at.x, y: -at.y, r: p.a.r }]);
		}
	});

	it('finds the others a place where nothing touches, on a wide screen and on a phone', () => {
		const p = layPair(custom, access, shared, Math.PI / 6);
		const pair = [{ x: 0, y: 0, r: p.a.r }, { x: Math.cos(Math.PI / 6) * p.d, y: Math.sin(Math.PI / 6) * p.d, r: p.b.r }];
		const rest = [480, 500, 170, 170].map((r, i) => ({ r, ...(i > 1 ? { note: { x: 0, y: r + 130, w: 380, h: 190 } } : {}) }));
		for (const aspect of [1.9, 1, 0.5]) {
			const at = placeAround(pair, rest, aspect).map((q, i) => ({ ...q, ...rest[i] }));
			for (const [i, o] of at.entries()) for (const c of [...pair, ...at.slice(i + 1)]) expect(clash(o, c, 40)).toBe(false);
		}
	});
});
