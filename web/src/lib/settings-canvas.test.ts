import { describe, expect, it } from 'vitest';
import { boundsOf, clash, firstPlaces, layBubble, layPair, layPlain, layRing, layStack, OPT, TAB_KEYS, TOPIC, type Disc, type PlacedTab } from './settings-canvas';

const BUBBLES = [{ key: 'look', items: ['a', 'b', 'c', 'd'] }, { key: 'prefs', items: ['e', 'f', 'g', 'h'] }, { key: 'words', items: ['i', 'j', 'k'] }, { key: 'ety', items: ['l', 'm', 'n', 'o'] }];
const OWN = ['read', 'speak'];
const SHARED = ['font', 'colors', 'names'];
const SIDES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const inside = (t: PlacedTab): Disc[] => [...t.loose, ...t.bubbles];
const apart = (list: Disc[], room = 0) => {
	for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r + room - 0.5);
};
const holds = (t: Disc, list: Disc[]) => {
	for (const c of list) expect(Math.hypot(c.x - t.x, c.y - t.y) + c.r).toBeLessThanOrEqual(t.r + 0.5);
};
/** A tab's name, as tall as it is drawn, clear of what is in the circle and inside it. */
const nameClear = (t: PlacedTab, others: Disc[], w = t.title.w, h = 50) => {
	for (const c of others) expect(Math.hypot(Math.max(Math.abs(c.x - t.title.x) - w / 2, 0), Math.max(Math.abs(c.y - t.title.y) - h / 2, 0))).toBeGreaterThanOrEqual(c.r - 0.5);
	expect(Math.hypot(Math.abs(t.title.x) + w / 2, Math.abs(t.title.y) + h / 2)).toBeLessThanOrEqual(t.r);
};
const checkBubbles = (t: PlacedTab) => {
	for (const b of t.bubbles) {
		apart(b.items);
		holds({ x: 0, y: 0, r: b.r }, b.items);
		for (const i of b.items) expect(i.y - i.r).toBeGreaterThanOrEqual(b.head.y + b.head.h / 2);
		expect(b.head.h).toBeGreaterThan(24);
	}
};

describe('the settings canvas', () => {
	it('keeps every option inside its circle, evenly placed and none over another, with its name clear', () => {
		const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
		for (const t of [layRing(['a', 'b', 'c', 'd', 'e'], OPT, 330), layRing(eight, TOPIC, 200, 215), layRing(eight, TOPIC, 200, 350), layStack([{ key: 'x', items: ['a', 'b', 'c', 'd'] }, { key: 'y', items: ['e', 'f', 'g', 'h', 'i'] }], TOPIC, 330)]) {
			apart(inside(t));
			holds({ x: 0, y: 0, r: t.r }, inside(t));
			nameClear(t, inside(t));
			checkBubbles(t);
		}
		expect(layBubble('x', ['a', 'b', 'c'], OPT, 330).r).toBe(330);
	});

	it('puts what two circles share where they overlap, and the rest outside it, on every side', () => {
		for (const a of SIDES) {
			const p = layPair(BUBBLES, OWN, SHARED, a);
			const other = { x: Math.cos(a) * p.d, y: Math.sin(a) * p.d, r: p.b.r };
			holds({ x: 0, y: 0, r: p.a.r }, [...p.shared, ...inside(p.a)]);
			holds(other, p.shared);
			apart(p.shared);
			apart([...inside(p.a), other]);
			const first = { x: -other.x, y: -other.y, r: p.a.r };
			apart([...inside(p.b), first]);
			holds({ x: 0, y: 0, r: p.b.r }, inside(p.b));
			nameClear(p.a, [...inside(p.a), other], 420);
			nameClear(p.b, [...inside(p.b), first], 320);
			checkBubbles(p.a);
		}
	});

	it('gives each of the two all of its own when they are apart, at the same sizes', () => {
		const joined = layPair(BUBBLES, OWN, SHARED, 0);
		const p = layPair(BUBBLES, OWN, SHARED, null);
		expect([p.a.r, p.b.r]).toEqual([joined.a.r, joined.b.r]);
		expect(p.shared).toEqual([]);
		for (const t of [p.a, p.b]) {
			expect(t.loose.map((o) => o.key)).toEqual(expect.arrayContaining(SHARED));
			apart(inside(t));
			holds({ x: 0, y: 0, r: t.r }, inside(t));
			nameClear(t, inside(t), t === p.a ? 420 : 320);
		}
	});

	it('stands them all where nothing touches, in the shape of the screen', () => {
		for (const about of [layRing(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], TOPIC, 200, 215).r, 620]) {
			const p = layPair(BUBBLES, OWN, SHARED, 0);
			const r = { customization: p.a.r, accessibility: p.b.r, languages: layRing(['a', 'b', 'c', 'd', 'e'], OPT, 330).r, about, account: layPlain().r, licensing: layPlain().r };
			for (const tall of [false, true]) {
				const at = firstPlaces(r, p.d, tall);
				const all = TAB_KEYS.map((k) => ({ ...at[k], r: r[k] }));
				for (const [i, a] of all.entries()) for (const [j, b] of all.entries()) if (j > i && !(i === 0 && j === 1)) expect(clash(a, b, 30), `${TAB_KEYS[i]} ${TAB_KEYS[j]}`).toBe(false);
				const b = boundsOf(all);
				const shape = (b.x1 - b.x0) / (b.y1 - b.y0);
				if (tall) expect(shape).toBeLessThan(0.75);
				else expect(shape).toBeGreaterThan(1.4);
			}
		}
	});
});
