import type { Lang } from '../i18n';
import { blocks, text } from './pack.ts';
import { Pieces } from './pieces.ts';

/**
 * Asks Firefox's translation model how likely each order of a translation is. The model that translated the
 * sentence is on the device already; src/lib/fast/judge.c runs it. What it makes of each piece of an order
 * goes through a small network of ours, taught on orders that were judged one by one (data/typed/README.md).
 */
interface Fast {
	memory: WebAssembly.Memory;
	__heap_base: WebAssembly.Global;
	shape(dim: number, encoders: number, decoders: number, room: number): void;
	matrix(side: number, layer: number, k: number, w: number, q: number, b: number, inn: number, out: number): void;
	norm(side: number, layer: number, k: number, scale: number, bias: number): void;
	places(): number;
	read(ids: number, n: number): void;
	next(piece: number, place: number): number;
	says(): number;
}
/** The longest sentence it reads, in pieces. */
const LONGEST = 190;
const WIDE = 384;

/** What the model makes of one order: for each of its pieces the state it was guessed from and how likely it was. */
interface Seen {
	/** Each piece's state, after the first step of our network. */
	states: Float32Array[];
	chances: number[];
}
export interface Said {
	/** How good the order is, going by our network. */
	good: number;
	/** How likely the whole of it is beside the sentence's own order. */
	beside: number;
	/** That in six small numbers. */
	numbers: number[];
}

/** A few numbers in, one out: the middle of some networks of one layer. */
interface Small {
	mean: Float32Array;
	spread: Float32Array;
	nets: { a: Float32Array; A: Float32Array; b: Float32Array; B: Float32Array; c: number }[];
}
function weigh({ mean, spread, nets }: Small, facts: number[]): number {
	const x = facts.map((v, i) => (v - mean[i]) / spread[i]);
	const n = x.length;
	let out = 0;
	for (const { a, A, b, B, c } of nets) {
		out += c;
		for (let i = 0; i < n; i++) out += a[i] * x[i];
		for (let h = 0; h < b.length; h++) {
			let s = b[h];
			for (let i = 0; i < n; i++) s += A[h * n + i] * x[i];
			out += Math.tanh(s) * B[h];
		}
	}
	return out / nets.length;
}

/** Our small networks for one language, from judge-<language>.bin. */
export class Taught {
	readonly m: { wide: number; seen: number; hid: number; cut: number; common: number; nets: number; usual: number; facts: number; inner: number };
	readonly P: Float32Array;
	readonly p: Float32Array;
	readonly z: Float32Array;
	readonly zb: Float32Array;
	private A: Float32Array;
	private a: Float32Array;
	private B: Float32Array;
	private b: Float32Array;
	private W: Float32Array;
	private w: Float32Array;
	private shows: Small;
	private usual: Small;

	constructor(file: Uint8Array) {
		const [meta, rows, rest] = blocks(file);
		const m = (this.m = JSON.parse(text(meta)) as typeof this.m & { scale: number });
		const { scale } = m as typeof this.m & { scale: number };
		this.P = Float32Array.from(new Int8Array(rows.buffer, rows.byteOffset, rows.byteLength), (v) => v * scale);
		const r = new Float32Array(rest.slice().buffer);
		let at = 0;
		const take = (n: number) => r.subarray(at, (at += n));
		[this.p, this.z, this.zb] = [take(m.seen), take(m.seen), take(m.seen)];
		[this.A, this.a, this.B, this.b] = [take(m.hid * (4 * m.seen + 6)), take(m.hid), take(m.hid), take(1)];
		[this.W, this.w] = [take(6), take(1)];
		const small = (facts: number, nets: number): Small => ({ mean: take(facts), spread: take(facts), nets: Array.from({ length: nets }, () => ({ a: take(facts), A: take(m.inner * facts), b: take(m.inner), B: take(m.inner), c: take(1)[0] })) });
		this.shows = small(m.facts, m.nets);
		this.usual = small(m.facts + 1, m.usual);
	}
	/** A state as the network first sees it. */
	first(x: Float32Array): Float32Array {
		const { seen, wide } = this.m;
		const out = this.p.slice();
		for (let k = 0, c = 0; k < seen; k++) for (let j = 0; j < wide; j++) out[k] += this.P[c++] * x[j];
		return out;
	}
	private pool({ states, chances }: Seen): [Float32Array, Float32Array] {
		const { seen } = this.m;
		const [mean, top] = [new Float32Array(seen), new Float32Array(seen).fill(-2)];
		states.forEach((s, i) => {
			const c = chances[i] / 4;
			for (let k = 0; k < seen; k++) {
				const v = Math.tanh(s[k] + this.z[k] * c + this.zb[k]);
				mean[k] += v / states.length;
				if (v > top[k]) top[k] = v;
			}
		});
		return [mean, top];
	}
	private mine: { of: Seen; a: Float32Array; b: Float32Array } | null = null;
	good(order: Seen, own: Seen, numbers: number[]): number {
		const { seen, hid } = this.m;
		if (this.mine?.of !== own) {
			const [a, b] = this.pool(own);
			this.mine = { of: own, a, b };
		}
		const [a, b] = this.pool(order);
		const x = new Float32Array(4 * seen + 6);
		for (let k = 0; k < seen; k++) {
			x[k] = a[k] - this.mine.a[k];
			x[seen + k] = b[k];
			x[2 * seen + k] = this.mine.b[k];
			x[3 * seen + k] = a[k];
		}
		x.set(numbers, 4 * seen);
		let out = this.b[0] + this.w[0];
		numbers.forEach((v, i) => (out += v * this.W[i]));
		for (let h = 0, c = 0; h < hid; h++) {
			let s = this.a[h];
			for (let k = 0; k < x.length; k++) s += this.A[c++] * x[k];
			out += Math.tanh(s) * this.B[h];
		}
		return out;
	}
	/** All that is known about an order, as one number: from `cut` on it shows. */
	all(facts: number[]): number {
		return weigh(this.shows, facts);
	}
	/** Whether people commonly say it. */
	common(facts: number[], score: number): boolean {
		return weigh(this.usual, [...facts, score / 3]) >= this.m.common;
	}
}

export class Judge {
	private f!: Fast;
	private pieces!: Pieces;
	private dim = 0;
	private heap = 0;
	private chance = 0;
	private made: Promise<void>;

	constructor(wasm: BufferSource, model: Uint8Array, vocab: Uint8Array) {
		this.pieces = new Pieces(vocab);
		this.made = this.start(wasm, model);
	}
	ready = () => this.made;

	private async start(wasm: BufferSource, model: Uint8Array) {
		const { instance } = (await WebAssembly.instantiate(wasm, {})) as unknown as WebAssembly.WebAssemblyInstantiatedSource;
		const f = (this.f = instance.exports as unknown as Fast);
		// The model's file goes in as it is, with room behind it for the sentence and the chances of the pieces.
		const at = (Number(f.__heap_base.value) + 63) & ~63;
		const end = (at + model.length + 63) & ~63;
		this.heap = end;
		this.chance = end + 4 * LONGEST + 64;
		const need = this.chance + 4 * 65_536;
		f.memory.grow(Math.max(0, Math.ceil((need - f.memory.buffer.byteLength) / 65_536)));
		new Uint8Array(f.memory.buffer).set(model, at);
		const view = new DataView(f.memory.buffer);
		const big = (p: number) => Number(view.getBigUint64(p, true));

		// Marian's file: how many matrices, four numbers about each, their names, their shapes, then all they hold.
		const count = big(at + 8);
		let p = at + 16;
		const heads = Array.from({ length: count }, (_, i) => [0, 8, 16, 24].map((k) => big(p + 32 * i + k)));
		p += 32 * count;
		const names = heads.map(([n]) => text(new Uint8Array(f.memory.buffer, (p += n) - n, n - 1)));
		const shapes = heads.map(([, , n]) => Array.from({ length: n }, () => view.getInt32((p += 4) - 4, true)));
		p += 8 + big(p);
		const M = new Map<string, { at: number; shape: number[] }>();
		heads.forEach(([, , , size], i) => {
			M.set(names[i], { at: p, shape: shapes[i] });
			p += size;
		});
		const layers = (side: string) => Math.max(...[...M.keys()].map((n) => +(new RegExp(`^${side}_l(\\d)_`).exec(n)?.[1] ?? 0)));
		const get = (n: string) => {
			const m = M.get(n);
			if (!m) throw new Error(`the model has no ${n}`);
			return m;
		};
		const [words, dim] = get('Wemb').shape;
		if (dim > WIDE || words > 65_536) throw new Error('a model of another kind');
		this.dim = dim;
		const [E, D] = [layers('encoder'), layers('decoder')];
		f.shape(dim, E, D, this.chance);
		const scale = (m: { at: number; shape: number[] }) => view.getFloat32(m.at + m.shape[0] * m.shape[1], true);
		const matrix = (side: number, l: number, k: number, w: string, b: string | null) => {
			const m = get(w);
			f.matrix(side, l, k, m.at, scale(m), b ? get(b).at : 0, m.shape[0], m.shape[1]);
		};
		const norm = (side: number, l: number, k: number, n: string) => f.norm(side, l, k, get(`${n}_ln_scale`).at, get(`${n}_ln_bias`).at);
		[E, D].forEach((n, side) => {
			for (let l = 0; l < n; l++) {
				const name = `${side ? 'decoder' : 'encoder'}_l${l + 1}`;
				const att = `${name}_${side ? 'context' : 'self'}`;
				['q', 'k', 'v', 'o'].forEach((k, i) => matrix(side, l, i, `${att}_W${k}`, `${att}_b${k}`));
				matrix(side, l, 4, `${name}_ffn_W1`, `${name}_ffn_b1`);
				matrix(side, l, 5, `${name}_ffn_W2`, `${name}_ffn_b2`);
				norm(side, l, 1, `${att}_Wo`);
				norm(side, l, 2, `${name}_ffn_ffn`);
				if (!side) continue;
				matrix(side, l, 6, `${name}_rnn_W`, null);
				matrix(side, l, 7, `${name}_rnn_Wf`, `${name}_rnn_bf`);
				norm(side, l, 0, `${name}_rnn_ffn`);
			}
		});
		// The pieces' own matrix has a row for each piece: it goes both ways.
		const W = get('Wemb');
		f.matrix(2, 0, 0, W.at, scale(W), get('decoder_ff_logit_out_b').at, dim, words);
		const places = new Float32Array(f.memory.buffer, f.places(), (LONGEST + 2) * WIDE);
		for (let t = 0; t < LONGEST + 2; t++)
			for (let i = 0; i < dim / 2; i++) {
				const a = t / 10000 ** ((2 * i) / dim);
				places[t * WIDE + i] = Math.sin(a);
				places[t * WIDE + dim / 2 + i] = Math.cos(a);
			}
	}

	/** What it makes of each of `orders` (the sentence's own first) as the translation of `source`. None when they are too long for it. */
	async of(source: string, orders: string[], t: Taught): Promise<Said[] | null> {
		await this.made;
		if (t.m.wide !== this.dim) return null;
		const ids = (x: string) => [...this.pieces.of(x), 0];
		const [src, all] = [ids(source), orders.map(ids)];
		if (src.length > LONGEST || all.some((x) => x.length > LONGEST)) return null;
		const f = this.f;
		const heap = f.memory.buffer;
		new Int32Array(heap, this.heap, src.length).set(src);
		f.read(this.heap, src.length);
		const chances = new Float32Array(heap, this.chance, 65_536);
		const seen: Seen[] = all.map(() => ({ states: [], chances: [] }));
		// Orders that begin alike are read together up to where they part.
		const walk = (which: number[], place: number) => {
			const piece = place ? all[which[0]][place - 1] : -1;
			const x = f.next(piece, place);
			const state = t.first(new Float32Array(heap, x, this.dim));
			const least = f.says();
			const on = new Map<number, number[]>();
			for (const i of which) {
				const k = all[i][place];
				seen[i].states.push(state);
				seen[i].chances.push(chances[k] - least);
				if (place + 1 === all[i].length) continue;
				const g = on.get(k);
				if (g) g.push(i);
				else on.set(k, [i]);
			}
			for (const g of on.values()) walk(g, place + 1);
		};
		walk(
			all.map((_, i) => i),
			0
		);
		const facts = (s: Seen) => {
			const c = [...s.chances].sort((a, b) => a - b);
			const sum = c.reduce((a, b) => a + b, 0);
			return { sum, least: c[0], few: c.length > 2 ? (c[0] + c[1] + c[2]) / 3 : sum / c.length, mean: sum / c.length, n: c.length };
		};
		const own = facts(seen[0]);
		return seen.map((s) => {
			const o = facts(s);
			const d = o.sum - own.sum;
			const numbers = [d / 10, d / own.n, (o.least - own.least) / 5, o.few / 5, o.mean / 2, own.mean / 2];
			return { good: t.good(s, seen[0], numbers), beside: d, numbers };
		});
	}
}
/** Which model gives its orders to which languages' networks: the ones they were taught on. */
export const judged = (from: Lang, l: Lang) => !(l === 'en' && from === 'fa');
