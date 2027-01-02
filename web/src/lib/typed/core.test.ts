import { describe, expect, it } from 'vitest';
import { said, saidText } from '../sentences';
import { allOrders } from './core';
import type { Cut, Knowledge, Unit } from './orders';
import { Scorer } from './scorer';
import { asOrders, parts } from './sentence';
import type { Read } from './reader';

/** "word/CLASS>head:role" for each word. */
const tree = (t: string): Read[] =>
	t.split(' ').map((x, at) => {
		const m = /^(.+)\/(\w+)>(\d+):(\w+)$/.exec(x)!;
		return { t: m[1], at, pos: m[2], head: +m[3], role: m[4], sure: 1, surePos: 1 };
	});
function all(t: string, l: 'it' | 'en' | 'fa' | 'ar', know: Knowledge = {}): string[] {
	const T = tree(t);
	const { plan: p, orders } = allOrders(T, l, know);
	if (!p || typeof orders === 'string') return [];
	const cut: Cut = { units: p.pieces.map((x) => ({ kind: x.k, at: x.at }) as Unit), root: p.root, nominal: p.nominal, question: p.asks, signs: p.signs, end: p.end };
	const w = parts(T.map((x) => x.t).join(' '), l, T);
	return orders.flatMap((o) => asOrders(w, T, l, cut, [o]).slice(1)).map((o) => saidText(said(w, o.o, l, '.')));
}

describe('every order a language allows', () => {
	it('moves each part of an Italian sentence', () => {
		const r = all('Marco/PROPN>3:nsubj ha/AUX>3:aux letto/VERB>0:root la/DET>5:det lettera/NOUN>3:obj ieri/ADV>3:advmod', 'it');
		for (const s of ['Ieri Marco ha letto la lettera.', 'Marco ha letto ieri la lettera.', 'Ha letto la lettera ieri, Marco.', 'La lettera l’ha letta Marco ieri.']) expect(r).toContain(s);
		// The helper stays in front of its verb, and a bare object behind it.
		expect(r.some((s) => /letto ha|lettera ha letto/i.test(s))).toBe(false);
	});
	it('keeps an English object behind its verb', () => {
		const r = all('She/PRON>2:nsubj reads/VERB>0:root books/NOUN>2:obj every/DET>5:det evening/NOUN>2:obl', 'en');
		expect(r).toEqual(['Every evening she reads books.']);
	});
	it('lets a phrase leave the noun it stands beside', () => {
		const r = all('There/PRON>2:expl is/VERB>0:root a/DET>4:det fence/NOUN>2:nsubj about/ADP>7:case the/DET>7:det house/NOUN>4:nmod', 'en');
		expect(r).toContain('About the house there is a fence.');
	});
	it('puts an Arabic subject before or after its verb only when it is definite', () => {
		expect(all('قرأ/VERB>0:root الولد/NOUN>1:nsubj الكتاب/NOUN>1:obj', 'ar')).toContain('الولد قرأ الكتاب.');
		expect(all('قرأ/VERB>0:root ولد/NOUN>1:nsubj الكتاب/NOUN>1:obj', 'ar')).not.toContain('ولد قرأ الكتاب.');
	});
	it('never parts a Persian object from its را', () => {
		const r = all('سارا/PROPN>5:nsubj دیروز/ADV>5:advmod کتاب/NOUN>5:obj را/ADP>3:case خرید/VERB>0:root', 'fa');
		expect(r).toContain('کتاب را سارا دیروز خرید.');
		expect(r.every((s) => s.includes('کتاب را'))).toBe(true);
	});
});

describe('the scorer', () => {
	it('adds up what it learned about the traits it knows', () => {
		const block = (b: Uint8Array) => [...new Uint8Array(new Uint32Array([b.length]).buffer), ...b];
		const text = (t: string) => new TextEncoder().encode(t);
		const f = (...n: number[]) => new Uint8Array(new Float32Array(n).buffer);
		const list = new Uint8Array([0, 1, 97, 0, 1, 98]);
		const file = new Uint8Array([...block(text('{"size":1,"more":1,"state":1,"seen":1,"hid":1,"shows":0,"common":1}')), ...block(list), ...block(f(0.5, 0.25, 1)), ...block(new Uint8Array(new Int8Array([2, -2, 4, 8, 1]).buffer)), ...block(f(3, 0, 1, 0, 0, 1, 0, 2, 1)), ...block(text('{"a":1}'))]);
		const s = new Scorer(file);
		// 1 to begin with, "a" adds 4 × 0.25, the number 3 × 2, and the one hidden cell 2 × tanh(2 × 0.5 + the largest state).
		expect(s.score(['a', 'unknown'], [2], [new Float32Array([0.5]), new Float32Array([-1])])).toBeCloseTo(1 + 1 + 6 + 2 * Math.tanh(1 + Math.tanh(0.5)), 4);
		expect(s.habits.a).toBe(1);
	});
});
