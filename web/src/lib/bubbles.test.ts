import { describe, expect, it } from 'vitest';
import { bubbleFor, flattenSized, groupMeanings, openZoom, opensAt, closedText, sizeBubble, type Member } from './bubbles';

const m = (key: string, heads: number[], isHead?: number): Member => ({ key, heads, isHead, w: 120, h: 50 });

describe('bubbles', () => {
	it('groups meanings under their headings, with the heading meaning as the bubble heading', () => {
		const got = groupMeanings('u', [m('top', [], 0), m('foam', [0]), m('cask', [0]), m('table1', [0, 1]), m('table2', [0, 1]), m('alone', [])]);
		expect(got.bubbles).toHaveLength(1);
		const b = got.bubbles[0];
		expect(b.headKey).toBe('top');
		expect(b.items).toEqual(['foam', 'cask']);
		expect(b.bubbles.map((x) => x.id)).toEqual(['u#1']);
		expect(b.count).toBe(4);
		// "alone" sits under no heading: it stays loose.
		expect(got.loose).toEqual(['alone']);
	});

	it('makes no bubble that would hold a single meaning (note P13), even under a heading that is a meaning', () => {
		expect(groupMeanings('u', [m('a', [3]), m('b', [])]).bubbles).toHaveLength(0);
		expect(groupMeanings('u', [m('a', [3]), m('b', [])]).loose).toEqual(['b', 'a']);
		expect(groupMeanings('u', [m('a', [3])]).bubbles).toHaveLength(0);
		const headed = groupMeanings('u', [m('head', [], 3), m('a', [3])]);
		expect(headed.bubbles).toHaveLength(0);
		expect(headed.loose.sort()).toEqual(['a', 'head']);
	});

	const nested = groupMeanings('u', [m('top', [], 0), m('a', [0]), m('b', [0]), m('c', [0, 1]), m('d', [0, 1])]).bubbles[0];
	const size = () => ({ w: 120, h: 50 });

	it('sizes a bubble once, for everything it holds', () => {
		const b = sizeBubble(nested, 0, size, () => 'The topmost part');
		expect(b.items.map((x) => x.key)).toEqual(['a', 'b']);
		expect(b.bubbles[0].items).toHaveLength(2);
		// Everything inside stays inside the bubble.
		for (const it of b.items) expect(Math.hypot(it.x, it.y)).toBeLessThan(b.r);
		for (const n of b.bubbles) expect(Math.hypot(n.x, n.y) + n.r).toBeLessThanOrEqual(b.r);
		const flat = flattenSized(b, 100, 50);
		expect(flat.bubbles.map((x) => [x.id, x.parent])).toEqual([
			['u#0', undefined],
			['u#1', 'u#0']
		]);
		expect(flat.items.map((it) => it.bubble)).toEqual(['u#0', 'u#0', 'u#1', 'u#1']);
	});

	it('shows what it holds once that can be read, and not before', () => {
		const b = sizeBubble(nested, 0, size, () => 'The topmost part').bubbles[0];
		expect(opensAt(b, 1)).toBe(true);
		expect(opensAt(b, 0.2)).toBe(false);
		expect(opensAt(b, openZoom(b))).toBe(true);
	});

	it('counts a nested heading that is a meaning too', () => {
		const t = groupMeanings('u', [m('a', [0]), m('h', [0], 1), m('c', [0, 1]), m('d', [0, 1])]).bubbles[0];
		expect(t.count).toBe(4);
	});

	it('says what a closed bubble is as large as it fits, and only how many when it does not', () => {
		expect(closedText('A leader or expert', 200, 0.5).heading).toBe(true);
		expect(closedText('A leader or expert', 200, 0.5).size).toBeGreaterThan(20);
		expect(closedText('A leader or expert', 40, 0.15).heading).toBe(false);
	});

	it('finds the innermost bubble shown for a meaning', () => {
		expect(bubbleFor('u', [0, 1], new Set(['u#0']))).toBe('u#0');
		expect(bubbleFor('u', [0, 1], new Set(['u#0', 'u#1']))).toBe('u#1');
		expect(bubbleFor('u', [2], new Set(['u#0']))).toBeUndefined();
	});
});
