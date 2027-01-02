import type { Lang } from '../i18n';
import { said, saidText, type Order, type Part } from '../sentences.ts';
import { chunked, type Chunked } from './chunks.ts';
import { allOrders, opensWithAnd, type Rated } from './core.ts';
import type { Judge, Taught } from './judge.ts';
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
/** The same where the translation model judges them: of the parts' orders by the rules and past them, and of small chunks. */
const PARTS = 120;
const CHUNKS = 160;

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

/* ---- With the translation model as the judge ---- */

/** An order on its way to the judge. */
interface Tried {
	text: string;
	order: Order;
	/** The rules let it. */
	ruled: boolean;
	/** What the scorer of the parts made of it; none for one of chunks only. */
	score: number | null;
	parts: boolean;
	cost: Chunked['cost'] | null;
	name: string;
}
const bareText = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Like `choose`, but the rules only advise, and a sentence that was cut wrongly loses nothing: the orders of
 * its parts and of its small chunks all go to the model that translated it, and what that makes of them, the
 * scorer, the rules and the reading together tell which ones show. None when the model can't judge them.
 */
export async function weighed(text: string, l: Lang, T: Read[], r: Reader, know: Knowledge, scorer: Scorer, en: Side | undefined, source: string, judge: Judge, taught: Taught, cut = taught.m.cut): Promise<(Chosen & { scores: number[] }) | null> {
	const { said: text0, end } = ending(text);
	const words = parts(text0, l, T, en?.read);
	const say = (o: Order['o']) => saidText(said(words, o, l, end));
	let own: Order = { o: words.map((_, i) => i), usual: 1 };
	const mine = say(own.o);
	const all = new Map<string, Tried>();
	/** Its first word stays first, as the rules have it too. */
	const fixed = l === 'ar' && opensWithAnd(T[0], know.forms ?? null);
	const starts = (o: Order['o']) => (typeof o[0] === 'number' ? o[0] : o[0][0]);

	let doubt = false;
	let fit: Fit | null = null;
	for (const free of [false, true]) {
		const { plan: p, orders } = allOrders(T, l, know, en, scorer.habits, free);
		if (!p) break;
		const c: Cut = { units: p.pieces.map((x) => ({ kind: x.k === 'B' ? 'K' : x.k === 'N' ? 'V' : x.k, at: x.at }) as Unit), root: p.root, nominal: p.nominal, question: p.asks, signs: p.signs, end: p.end };
		[own] = asOrders(words, T, l, c, []);
		doubt = p.pieces.some((x) => x.sure < 0.6) || (p.T ?? T).some((w) => w.sure < 0.5 && w.pos !== 'PUNCT');
		if (typeof orders === 'string') continue;
		fit ??= ownFit(r, T, l);
		const list = orders.length > PARTS ? orders.map((o) => [scorer.score(o.traits, [0, 0, 0, 1, 0, habit(o.traits, scorer.habits)], []), o] as const).sort((a, b) => b[0] - a[0]).slice(0, PARTS).map((x) => x[1]) : orders;
		for (const o of list) {
			const q = asOrders(words, T, l, c, [o])[1];
			if (!q) continue;
			const t = say(q.o);
			if (t === mine || all.has(t) || (fixed && starts(q.o))) continue;
			const again = reread(r, T, o.at.flat().filter((i) => !SIGN.test(T[i - 1].t)), t, l, fit);
			const { usual: _, ...order } = q;
			all.set(t, { text: t, order, ruled: !free, score: scorer.score(o.traits, [...again.numbers, habit(o.traits, scorer.habits)], again.states), parts: o.traits.length > 0, cost: null, name: o.name });
		}
	}
	const { count, orders: loose } = chunked(words.map((w) => w.t), l, T, CHUNKS);
	for (const { o, cost } of loose) {
		const t = say(o);
		if (t === mine || (fixed && starts(o))) continue;
		const had = all.get(t);
		if (had) had.cost = cost;
		else all.set(t, { text: t, order: { o }, ruled: false, score: null, parts: false, cost, name: '' });
	}
	if (!all.size) return { words, end, orders: [own], scores: [0] };
	const list = [...all.values()];
	const verdicts = await judge.of(source, [mine, ...list.map((x) => x.text)], taught);
	if (!verdicts) return null;
	const beside = verdicts.slice(1).map((v) => v.beside);
	const best = Math.max(...beside);
	const seen = new Set([bareText(mine)]);
	const out: [number, Order][] = [];
	list.forEach((x, i) => {
		const k = bareText(x.text);
		if (seen.has(k)) return;
		seen.add(k);
		const v = verdicts[i + 1];
		const [all_, far, cross, seams] = x.cost ?? [3, 2, 1, 3];
		const [good, score, pulls, ruled] = [v.good / 3, x.score ?? 0, Math.min(all_, 12) / 4, x.ruled ? 1 : 0];
		const ahead = beside.reduce((n, b) => n + (b > v.beside ? 1 : 0), 0);
		const facts = [good, ruled * good, pulls * good, ...v.numbers, ruled, x.parts && !x.ruled ? 1 : 0, x.cost ? 1 : 0, score / 3, x.score === null ? 0 : 1, pulls, Math.min(far, 10) / 4, Math.min(cross, 4) / 2, seams / 3, count / 8, words.length / 10, (v.beside - best) / 10, list.length < 40 ? ahead / 10 : Math.min(4, ahead / 10), Math.log(list.length) / 4, doubt ? 1 : 0, (ruled * score) / 3];
		const s = taught.all(facts);
		if (s >= cut) out.push([s, x.name === 'time first' || taught.common(facts, s) ? { ...x.order, usual: 1 } : x.order]);
	});
	const top = out.sort((a, b) => b[0] - a[0]).slice(0, MOST);
	return { words, end, orders: [own, ...top.map((x) => x[1])], scores: [0, ...top.map((x) => x[0])] };
}
