import type { Lang } from '../i18n';
import { said, saidText, type Order, type Part } from '../sentences.ts';
import { allOrders, type Rated } from './core.ts';
import type { Cut, Knowledge, Side, Unit } from './orders.ts';
import { tokens, type Fit, type Read, type Reader } from './reader.ts';
import type { Scorer } from './scorer.ts';
import { asOrders, ending, parts } from './sentence.ts';

/** From a sentence that was read to the orders that show: all its orders are made, each is read again and scored, and the sure ones stay. */

const SIGN = /^[^\p{L}\p{N}_]+$/u;
/** The most orders one sentence shows, and the most that are read again. */
const MOST = 12;
const FEW = 2;
const TRIES = 30;

/** The sentence's own tree, for its words in another order. None when the words can't be told apart any more. */
function treeOf(T: Read[], order: number[], text: string, l: Lang) {
	const k = tokens(text, l);
	const at = new Map<number, number>();
	const was: number[] = [];
	let n = 0;
	k.forEach((w, i) => {
		if (SIGN.test(w.t)) return void was.push(0);
		at.set(order[n], i + 1);
		was.push(order[n++] ?? 0);
	});
	if (n !== order.length) return null;
	const heads = was.map((o) => (!o ? -1 : !T[o - 1].head ? 0 : (at.get(T[o - 1].head) ?? -1)));
	return { k, was, heads, roles: was.map((o) => (o ? T[o - 1].role : '')) };
}
/** What the reader makes of an order beside the sentence's own: numbers between about -4 and 1. */
export function reread(r: Reader, T: Read[], order: number[], text: string, l: Lang, mine: Fit): { numbers: number[]; states: Float32Array[] } {
	const t = treeOf(T, order, text, l);
	if (!t) return { numbers: [0, 0, 0, 1, 0], states: [] };
	const f = r.fit(t.k, t.heads, t.roles, l);
	const d = f.all - mine.all;
	const states = t.was.flatMap((o, i) => {
		if (!o) return [];
		const [a, b] = [f.states[i], mine.states[o - 1]];
		const row = new Float32Array(a.length + b.length);
		row.set(a);
		row.set(b, a.length);
		return [row];
	});
	return { numbers: [Math.max(-4, d / 8), Math.max(-3, (f.worst - mine.worst) / 5), Math.max(-4, f.all / 15), 0, Math.max(-4, d / T.length)], states };
}
export const ownFit = (r: Reader, T: Read[], l: Lang) =>
	r.fit(
		T,
		T.map((w) => (w.pos === 'PUNCT' ? -1 : w.head)),
		T.map((w) => w.role),
		l
	);
/** How common an order is beside the sentence's own, as large texts have it, in the same small numbers. */
export function habit(traits: string[], habits: Record<string, number>): number {
	let s = 0;
	for (const t of traits) s += t[0] === '+' ? (habits[t.slice(1)] ?? 0) : t[0] === '-' ? -(habits[t.slice(1)] ?? 0) : 0;
	return Math.max(-3, Math.min(2, s / 3));
}

export interface Chosen {
	words: Part[];
	end: string;
	orders: Order[];
}
export function choose(text: string, l: Lang, T: Read[], r: Reader, know: Knowledge, scorer: Scorer, en?: Side, keep = (score: number) => score >= scorer.shows): Chosen & { scores: number[] } {
	const { said: text0, end } = ending(text);
	const words = parts(text0, l, T, en?.read);
	const plain = { words, end, orders: [{ o: words.map((_, i) => i), usual: 1 as const }], scores: [0] };
	const { plan: p, orders } = allOrders(T, l, know, en, scorer.habits);
	if (!p) return plain;
	const cut: Cut = { units: p.pieces.map((x) => ({ kind: x.k === 'B' ? 'K' : x.k === 'N' ? 'V' : x.k, at: x.at }) as Unit), root: p.root, nominal: p.nominal, question: p.asks, signs: p.signs, end: p.end };
	const [own] = asOrders(words, T, l, cut, []);
	if (typeof orders === 'string') return orders === 'nothing can move' ? { ...plain, orders: [own] } : plain;
	const first = (o: Rated) => scorer.score(o.traits, [0, 0, 0, 1, 0, habit(o.traits, scorer.habits)], []);
	const list = orders.length > TRIES ? orders.map((o) => [first(o), o] as const).sort((a, b) => b[0] - a[0]).slice(0, TRIES).map((x) => x[1]) : orders;
	const mine = ownFit(r, T, l);
	const seen = new Set<string>([saidText(said(words, own.o, l, end))]);
	const out: [number, Order][] = [];
	for (const o of list) {
		const q = asOrders(words, T, l, cut, [o])[1];
		if (!q) continue;
		const t = saidText(said(words, q.o, l, end));
		if (seen.has(t)) continue;
		seen.add(t);
		const order = o.at.flat().filter((i) => !SIGN.test(T[i - 1].t));
		const again = reread(r, T, order, t, l, mine);
		const s = scorer.score(o.traits, [...again.numbers, habit(o.traits, scorer.habits)], again.states);
		if (!keep(s)) continue;
		const { usual: _, ...rest } = q;
		out.push([s, s >= scorer.common || o.name === 'time first' ? { ...rest, usual: 1 } : rest]);
	}
	out.sort((a, b) => b[0] - a[0]);
	// Where the reader doubts a part or a word, one wrong reading would fill the list: only the two surest stay.
	const doubt = p.pieces.some((x) => x.sure < 0.6) || (p.T ?? T).some((w) => w.sure < 0.5 && w.pos !== 'PUNCT');
	const top = out.slice(0, doubt ? FEW : MOST);
	return { words, end, orders: [own, ...top.map((x) => x[1])], scores: [0, ...top.map((x) => x[0])] };
}
