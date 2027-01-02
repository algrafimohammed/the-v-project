import type { Lang } from '../i18n';
import type { Slot } from '../sentences.ts';
import { bare } from './orders.ts';
import type { Read } from './reader.ts';

/**
 * Orders that don't depend on how a sentence was cut into subject, object and the rest: it falls into small
 * chunks (a small word stays with its own), and any run of chunks can move. Most of these orders are wrong;
 * the judge tells.
 */
const SIGN = /^[^\p{L}\p{N}_]+$/u;
/** What hangs on its word so closely that nothing comes between them. */
const CLOSE = new Set(['case', 'det', 'aux', 'fixed', 'flat', 'compound', 'expl', 'clf', 'mark', 'cc', 'nummod', 'amod', 'punct', 'aux:pass', 'lvc']);
const SMALL = new Set(
	'di a da in con su per tra fra il lo la i gli le un uno una del della dello dei delle degli al alla allo ai alle dal dalla nel nella nei sul sulla of to on at for with by from the an my your his her their our من في على إلى عن مع أن إن از به در با برای تا که هر این آن یک'.split(' ')
);
const LEANS = /^(mi|ti|ci|vi|si|lo|la|li|le|gli|ne|me|te|ce|ve|se)$/i;
const NOT = /^(not|non|لا|لم|لن|ما|never|n't)$/i;

export interface Chunked {
	/** The places of the words, each with its text where that is another one now. */
	o: Slot[];
	/** The words as the reader numbers them, signs left out. */
	order: number[];
	/** How much it pulls apart: in all, how far, how many ties cross, how many seams there are. */
	cost: [number, number, number, number];
}

/** Which words stay together. */
function chunks(w: string[], l: Lang, T: Read[]): number[][] {
	const n = w.length;
	const tied = new Array<boolean>(n).fill(false);
	T.forEach((t, i) => {
		if (!t.head || t.at >= n) return;
		const h = T[t.head - 1];
		const [a, b] = [Math.min(t.at, h.at), Math.max(t.at, h.at)];
		if (b >= n || a === b || b - a > 4) return;
		const of = (l === 'ar' || l === 'fa') && t.role === 'nmod' && b - a === 1 && t.sure > 0.5 && !T.some((z) => z.head === i + 1 && z.role === 'case');
		const leans = l === 'it' && t.pos === 'PRON' && t.at < h.at && LEANS.test(t.t);
		const not = NOT.test(t.t) && t.at < h.at;
		const close = CLOSE.has(t.role) && t.sure > 0.5 && !(l === 'en' && t.role === 'compound' && t.at > h.at);
		if (!of && !leans && !not && !close) return;
		if (t.role === 'punct') return;
		// A helper can be far from its verb: only the word behind it stays.
		if (['aux', 'aux:pass', 'lvc'].includes(t.role)) tied[a] = true;
		else for (let k = a; k < b; k++) tied[k] = true;
	});
	w.forEach((t, i) => {
		if (l === 'fa' && i && /^(را|رو|رو؟|هم)$/.test(t)) tied[i - 1] = true;
		if (i + 1 < n && SMALL.has(bare(t.toLowerCase()))) tied[i] = true;
	});
	const out = [[0]];
	for (let i = 1; i < n; i++) {
		if (tied[i - 1]) out.at(-1)!.push(i);
		else out.push([i]);
	}
	return out;
}

function* every(left: number[], had: number[] = []): Generator<number[]> {
	if (!left.length) yield had;
	else for (let i = 0; i < left.length; i++) yield* every([...left.slice(0, i), ...left.slice(i + 1)], [...had, left[i]]);
}
/** A run of chunks that changes places with the one behind it. */
function moved(q: number[]): number[][] {
	const out: number[][] = [];
	for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) for (let k = j + 1; k <= q.length; k++) out.push([...q.slice(0, i), ...q.slice(j, k), ...q.slice(i, j), ...q.slice(k)]);
	return out;
}

/** `w`: the words as they are written. The orders come with the ones first that pull the least apart, `most` of them. */
export function chunked(w: string[], l: Lang, T: Read[], most: number): { count: number; orders: Chunked[] } {
	const C = chunks(w, l, T);
	const m = C.length;
	if (m < 2 || m > 14) return { count: m, orders: [] };
	const id = C.map((_, i) => i);
	let Q: number[][];
	if (m <= 4) Q = [...every(id)].slice(1);
	else {
		const once = new Map(moved(id).map((q) => [q.join(), q]));
		if (m <= 9) for (const q of [...once.values()]) for (const r of moved(q)) if (!once.has(r.join())) once.set(r.join(), r);
		once.delete(id.join());
		Q = [...once.values()];
	}
	const home = (i: number) => C.findIndex((c) => c.includes(i));
	const ties = T.flatMap((t) => {
		const h = t.head ? T[t.head - 1] : null;
		if (!h || t.at >= w.length || h.at >= w.length) return [];
		const [a, b] = [home(t.at), home(h.at)];
		return a === b ? [] : [{ a, b, sure: t.sure }];
	});
	const at = new Array<number>(m);
	const cost = (q: number[]): Chunked['cost'] => {
		q.forEach((c, i) => (at[c] = i));
		const spans = ties.map(({ a, b }) => (at[a] < at[b] ? [at[a], at[b]] : [at[b], at[a]]));
		let [far, cross, seams] = [0, 0, 0];
		ties.forEach(({ a, b, sure }, i) => {
			const [p, r] = spans[i];
			far += sure * Math.max(0, r - p - Math.abs(a - b));
			for (let j = 0; j < i; j++) {
				const [s, t] = spans[j];
				if ((p < s && s < r && r < t) || (s < p && p < t && t < r)) cross += sure * ties[j].sure;
			}
		});
		q.forEach((c, i) => {
			if ((i ? q[i - 1] : -1) !== c - 1) seams++;
		});
		return [far + 2 * cross + 0.3 * seams, far, cross, seams].map((v) => +v.toFixed(2)) as Chunked['cost'];
	};
	const orders = Q.map((q) => ({ q, cost: cost(q) }))
		.sort((a, b) => a.cost[0] - b.cost[0])
		.slice(0, most)
		.map(({ q, cost }) => {
			// Chunks that kept their places beside each other move as one.
			const runs: number[][] = [];
			q.forEach((c, i) => {
				if (i && q[i - 1] === c - 1) runs.at(-1)!.push(...C[c]);
				else runs.push([...C[c]]);
			});
			const o = runs.flatMap((r) =>
				r.map((i, k): Slot => {
					const t = k === r.length - 1 ? w[i].replace(/[,،]$/u, '') : w[i];
					return t === w[i] ? i : [i, t];
				})
			);
			const order = runs.flatMap((r) => T.flatMap((t, i) => (r.includes(t.at) && !SIGN.test(t.t) ? [i + 1] : [])));
			return { o, order, cost };
		});
	return { count: m, orders };
}
