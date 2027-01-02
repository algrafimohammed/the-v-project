import { blocks, text, words } from './pack.ts';

/**
 * Tells how surely an order of a sentence is one that people say. It learned from a large language model that
 * judged tens of thousands of orders outside the app (data/typed/README.md); here it only adds and multiplies.
 */
export class Scorer {
	private at: Map<string, number>;
	private m: { size: number; more: number; state: number; seen: number; hid: number; shows: number; common: number };
	/** How common each trait of an order is, learned from large texts: what the orders are sorted by at first. */
	readonly habits: Record<string, number>;
	private w: Record<'E' | 'L' | 'W' | 'P' | 'p' | 'A' | 'a' | 'B' | 'b', Float32Array>;

	constructor(file: Uint8Array) {
		const [meta, list, scales, rows, rest, habits] = blocks(file);
		const m = (this.m = JSON.parse(text(meta)) as typeof this.m);
		this.habits = JSON.parse(text(habits));
		this.at = new Map(words(list).map((w, i) => [w, i]));
		const n = this.at.size;
		const q = new Int8Array(rows.buffer, rows.byteOffset, rows.byteLength);
		const s = new Float32Array(scales.slice().buffer);
		let at = 0;
		const small = (k: number, scale: number) => Float32Array.from(q.subarray(at, (at += k)), (v) => v * s[scale]);
		const [E, L, P] = [small(n * m.size, 0), small(n, 1), small(m.seen * m.state, 2)];
		const r = new Float32Array(rest.slice().buffer);
		at = 0;
		const take = (k: number) => r.subarray(at, (at += k));
		this.w = { E, L, P, W: take(m.more), p: take(m.seen), A: take(m.hid * (m.size + m.more + 2 * m.seen)), a: take(m.hid), B: take(m.hid), b: take(1) };
	}
	/** From these scores on an order shows, and counts as common. */
	get shows() {
		return this.m.shows;
	}
	get common() {
		return this.m.common;
	}
	/**
	 * `traits`: what the order is like; `more`: numbers about it as a whole; `states`: for each word what the
	 * reader made of it in this order and then in the sentence's own, in one row.
	 */
	score(traits: string[], more: number[], states: Float32Array[]): number {
		const { E, L, W, P, p, A, a, B, b } = this.w;
		const { size, seen, state, hid } = this.m;
		const n = size + more.length + 2 * seen;
		const x = new Float32Array(n);
		let out = b[0];
		for (const t of traits) {
			const i = this.at.get(t);
			if (i === undefined) continue;
			out += L[i];
			for (let k = 0; k < size; k++) x[k] += E[i * size + k];
		}
		more.forEach((v, k) => {
			x[size + k] = v;
			out += v * W[k];
		});
		const at = size + more.length;
		for (let k = 0; k < seen; k++) {
			let [sum, top] = [0, -1];
			for (const h of states) {
				let s = p[k];
				for (let j = 0, c = k * state; j < state; j++) s += P[c + j] * h[j];
				s = Math.tanh(s);
				sum += s;
				if (s > top) top = s;
			}
			x[at + k] = sum / Math.max(1, states.length);
			x[at + seen + k] = top;
		}
		for (let h = 0; h < hid; h++) {
			let s = a[h];
			for (let k = 0; k < n; k++) s += A[h * n + k] * x[k];
			out += Math.tanh(s) * B[h];
		}
		return out;
	}
}
