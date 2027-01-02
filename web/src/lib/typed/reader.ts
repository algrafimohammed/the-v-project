import type { Lang } from '../i18n';
import { blocks, Numbers, text, words } from './pack.ts';

/**
 * Reads the grammar of a sentence: for every word its class, the word it hangs on and its role there.
 * A small network taught outside the app on free collections of marked sentences (data/typed/README.md);
 * it runs here in plain code, a few milliseconds a sentence.
 */

/** A piece of a sentence and the word of the sentence it is in. */
export interface Token {
	t: string;
	at: number;
}
/** A piece as it was read. `head` counts the pieces from 1; 0 is the main word. */
export interface Read extends Token {
	pos: string;
	head: number;
	role: string;
	/** How sure its head and role are, and its class. */
	sure: number;
	surePos: number;
}

/** A sentence in the pieces the reader knows: signs on their own, Italian "l'" apart from its noun. */
export function tokens(sentence: string, l: Lang): Token[] {
	const out: Token[] = [];
	sentence
		.split(/\s+/)
		.filter(Boolean)
		.forEach((w, at) => {
			const ps = l === 'it' ? w.replace(/([’'])(?=[\p{L}\p{N}_])/gu, '$1 ').split(' ') : [w];
			for (const p of ps) {
				const m = l === 'it' && /[\p{L}\p{N}_][’']$/u.test(p) ? /^([^\p{L}\p{N}_]*)(.*)()$/su.exec(p)! : /^([^\p{L}\p{N}_]*)(.*?)([^\p{L}\p{N}_\u064b-\u0655\u0670]*)$/su.exec(p)!;
				for (const c of m[1]) out.push({ t: c, at });
				if (m[2]) out.push({ t: m[2], at });
				for (const c of m[3]) out.push({ t: c, at });
			}
		});
	return out;
}

const FOLD: Record<string, string> = { ى: 'ي', ی: 'ي', ک: 'ك', ة: 'ه', ٱ: 'ا', ـ: '', '’': "'", '‘': "'", '“': '"', '”': '"' };
export const readerKey = (t: string) =>
	t
		.normalize('NFKD')
		.replace(/\p{Mn}/gu, '')
		.replace(/[ىیکةٱـ’‘“”]/g, (c) => FOLD[c])
		.toLowerCase();

const DIM = 64;
/** What the words of a language are like: one row of numbers each, words used alike having rows alike. */
export interface Words {
	at: Map<string, number>;
	rows: Int8Array;
}
export function readWords(file: Uint8Array): Words {
	const [list, rows] = blocks(file);
	return { at: new Map(words(list).map((w, i) => [w, i])), rows: new Int8Array(rows.buffer, rows.byteOffset, rows.byteLength) };
}
/** What an Arabic form says by itself: verb or noun, masculine or feminine (`vm`, `vf` when it is a verb), with a pronoun written on, and so on. */
export const FORM = ['N', 'PN', 'J', 'V', 'VP', 'P', 'C', 'CS', 'R', 'D', 'RR', 'Q', 'A', 'NG', 'PV', 'O', 'm', 'f', 's', 'd', 'p', 'casn', 'casa', 'casg', 'al', 'def', 'ind', 'con', 'per1', 'per2', 'per3', 'perf', 'imp', 'cmd', 'prep', 'conj', 'fut', 'objpron', 'posspron', 'known', 'vm', 'vf', 'vs', 'vp'] as const;
export type FormSign = (typeof FORM)[number];
const SIGN = Object.fromEntries(FORM.map((f, i) => [f, i])) as Record<FormSign, number>;
export class ArabicForms {
	private list: Map<string, number>;
	private rows: Uint8Array;
	private which: number[];
	constructor(file: Uint8Array) {
		const [list, rows, which] = blocks(file);
		this.list = new Map(words(list).map((w, i) => [w, i]));
		this.rows = rows;
		const at = new Numbers(which);
		this.which = Array.from({ length: this.list.size }, () => at.next());
	}
	/** The form, or the one meant when a hamza or the dots of a last letter were left out. */
	private find(w: string): number | undefined {
		const tries = [w, w.replace(/[إأآٱ]/g, 'ا'), w.replace(/ى$/, 'ي'), w.replace(/ي$/, 'ى'), w.replace(/ه$/, 'ة')];
		if (w.startsWith('ا')) tries.push(...['أ', 'إ', 'آ'].map((q) => q + w.slice(1)));
		// Both spellings are in use: "قرأوا" and "قرؤوا".
		tries.push(w.replace(/أ(?=و[ان])/, 'ؤ'));
		for (const t of tries) if (this.list.has(t)) return this.list.get(t);
		// "كسروا" isn't in the list, "كسر" is: the list leaves out forms few texts have.
		const many = /^(.*..)(وا|ون)$/.exec(w);
		if (many && (many[2] === 'وا' || /^[يت]/.test(w)) && this.list.has(many[1])) {
			const i = this.list.get(many[1])!;
			const at = (this.which[i] * FORM.length) / 2 + (SIGN.V >> 1);
			if (((this.rows[at] >> (SIGN.V & 1 ? 0 : 4)) & 15) > 13) return this.list.get(many[2] === 'وا' ? 'كتبوا' : 'يكتبون');
		}
	}
	of(w: string): Float32Array {
		const out = new Float32Array(FORM.length);
		const i = this.find(w.replace(/[\u064b-\u0652\u0640\u0670]/g, ''));
		if (i === undefined) return out;
		const at = (this.which[i] * FORM.length) / 2;
		for (let k = 0; k < FORM.length; k++) out[k] = ((this.rows[at + (k >> 1)] >> (k & 1 ? 0 : 4)) & 15) / 15;
		return out;
	}
	has = (w: string, sign: FormSign) => this.of(w)[SIGN[sign]];
}

interface Meta {
	tensors: [string, number[], number][];
	chars: string;
	langs: Lang[];
	classes: string[];
	roles: string[];
	maxc: number;
}
type Row = Float32Array;
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
/** A table of weights times a row. */
function times(w: Float32Array, rows: number, x: Row, out: Row = new Float32Array(rows), from = 0): Row {
	const n = x.length;
	for (let i = 0; i < rows; i++) {
		let s = 0;
		for (let j = 0, k = i * n; j < n; j++) s += w[k + j] * x[j];
		out[i + from] += s;
	}
	return out;
}
const plus = (x: Row, b: Float32Array) => x.map((v, i) => v + b[i]);
const leaky = (x: Row) => x.map((v) => (v > 0 ? v : 0.1 * v));
function softmax(x: ArrayLike<number>): Float32Array {
	const top = Math.max(...Array.from(x));
	const e = Float32Array.from(x, (v) => Math.exp(v - top));
	const s = e.reduce((a, b) => a + b, 0);
	return e.map((v) => v / s);
}
const join = (...xs: Row[]) => {
	const out = new Float32Array(xs.reduce((n, x) => n + x.length, 0));
	let at = 0;
	for (const x of xs) (out.set(x, at), (at += x.length));
	return out;
};

export interface Fit {
	all: number;
	worst: number;
	states: Float32Array[];
}

/** Bytes for what goes in and comes out. */
const ROOM = 1 << 20;
/** What judge.c does for the reader, several times faster than here. */
interface Fast {
	memory: WebAssembly.Memory;
	__heap_base: WebAssembly.Global;
	add(w: number, rows: number, n: number, x: number, out: number): void;
	pass(wi: number, wh: number, b: number, cells: number, n: number, xs: number, words: number, back: number, out: number): void;
}

export class Reader {
	/** With its weights laid in memory, and room behind them for what goes in and comes out. */
	private fast: { f: Fast; at: Record<string, number>; room: number } | null = null;
	private w: Record<string, Float32Array> = {};
	private meta: Meta;
	private char: Map<string, number>;
	private vocab: Partial<Record<Lang, Words>> = {};
	forms: ArabicForms | null = null;

	constructor(file: Uint8Array) {
		const [meta, scales, weights] = blocks(file);
		this.meta = JSON.parse(text(meta)) as Meta;
		this.char = new Map([...this.meta.chars].map((c, i) => [c, i + 2]));
		const s = new Float32Array(scales.slice().buffer);
		const q = new Int8Array(weights.buffer, weights.byteOffset, weights.byteLength);
		let [a, b] = [0, 0];
		for (const [name, shape, rows] of this.meta.tensors) {
			const n = shape.reduce((x, y) => x * y, 1);
			const out = new Float32Array(n);
			const per = n / rows;
			for (let i = 0; i < n; i++) out[i] = q[b + i] * s[a + Math.floor(i / per)];
			this.w[name] = out;
			a += rows;
			b += n;
		}
	}
	/** From here on the long sums are done by src/lib/fast/judge.c. */
	async quicken(wasm: BufferSource) {
		const { instance } = (await WebAssembly.instantiate(wasm, {})) as unknown as WebAssembly.WebAssemblyInstantiatedSource;
		const f = instance.exports as unknown as Fast;
		const mine: Record<string, Float32Array> = { R: this.w.R };
		// Turned on its side, so that it too is a table times a row.
		const [A, turned] = [this.w.A, new Float32Array(this.w.A.length)];
		for (let i = 0; i < 161; i++) for (let j = 0; j < 160; j++) turned[j * 161 + i] = A[i * 160 + j];
		mine.A = turned;
		for (const [name, x] of Object.entries(this.w)) {
			if (/^(ad|ah|rd|rh)\.weight$/.test(name) || name.startsWith('rnn.weight')) mine[name] = x;
			if (name.startsWith('rnn.bias_ih')) mine[name] = plus(x, this.w[name.replace('bias_ih', 'bias_hh')]);
		}
		let p = (Number(f.__heap_base.value) + 15) & ~15;
		const at: Record<string, number> = {};
		for (const [name, x] of Object.entries(mine)) {
			at[name] = p;
			p += (4 * x.length + 15) & ~15;
		}
		f.memory.grow(Math.ceil((p + ROOM - f.memory.buffer.byteLength) / 65_536));
		for (const [name, x] of Object.entries(mine)) new Float32Array(f.memory.buffer, at[name], x.length).set(x);
		this.fast = { f, at, room: p };
	}
	/** One of its tables times a row. */
	private by(name: string, rows: number, x: Row): Row {
		if (!this.fast) return times(this.w[name], rows, x);
		const { f, at, room } = this.fast;
		const out = room + ((4 * x.length + 15) & ~15);
		new Float32Array(f.memory.buffer, room, x.length).set(x);
		const y = new Float32Array(f.memory.buffer, out, rows).fill(0);
		f.add(at[name], rows, x.length, room, out);
		return y.slice();
	}
	has = (l: Lang) => !!this.vocab[l] && (l !== 'ar' || !!this.forms);
	learn(l: Lang, file: Uint8Array) {
		this.vocab[l] = readWords(file);
	}

	/** The row of numbers of a word, or of the word it is made from. */
	private row(w: string, l: Lang): Row | null {
		const v = this.vocab[l]!;
		const k = readerKey(w);
		const k2 = k.replaceAll('\u200c', '');
		const tries = [k2];
		if (l === 'ar') {
			const b = k2.replace(/^(وال|فال|بال|كال|ولل|لل|ال|و|ف|ب|ل|ك|س)(?=...)/, '');
			tries.push(b, 'ال' + b, b.replace(/(هما|ها|هم|هن|كم|نا|ني|ه|ك|ي)$/, ''), b.replace(/(ها|هم|نا|ه|ك|ي)$/, '') + 'ه');
		}
		if (l === 'fa') tries.push(...k.split('\u200c').sort((a, b) => b.length - a.length));
		for (const t of tries) {
			const i = v.at.get(t);
			if (i !== undefined) return Float32Array.from(v.rows.subarray(i * DIM, (i + 1) * DIM), (x) => x / 127);
		}
		return null;
	}

	/** What goes in for a word: its row, its letters, whether it is known and starts with a capital, and its language. */
	private input(w: string, l: Lang): Row {
		const { w: W, meta } = this;
		const v = this.row(w, l);
		let k = [...readerKey(w)];
		if (k.length > meta.maxc) k = [...k.slice(0, 6), ...k.slice(-(meta.maxc - 6))];
		const E = 24;
		const letters = new Float32Array((meta.maxc + 2) * E);
		for (let i = 0; i < meta.maxc; i++) {
			const c = i < k.length ? (this.char.get(k[i]) ?? 1) : 0;
			for (let j = 0; j < E; j++) letters[(i + 1) * E + j] = (c ? W['ce.weight'][c * E + j] : 0) + W['pos.weight'][i * E + j];
		}
		const conv = new Float32Array(64);
		for (let o = 0; o < 64; o++) {
			let best = 0;
			for (let i = 0; i < k.length; i++) {
				let s = W['c3.bias'][o];
				for (let j = 0; j < E; j++) for (let d = 0; d < 3; d++) s += W['c3.weight'][(o * E + j) * 3 + d] * letters[(i + d) * E + j];
				if (s > best) best = s;
			}
			conv[o] = best;
		}
		const first = [...w][0] ?? '';
		const x = join(v ?? new Float32Array(DIM), conv, new Float32Array([v ? 0 : 1, first !== first.toLowerCase() && first === first.toUpperCase() ? 1 : 0]), W['le.weight'].subarray(meta.langs.indexOf(l) * 8, meta.langs.indexOf(l) * 8 + 8));
		const out = plus(times(W['inp.weight'], 160, x), W['inp.bias']);
		if (l === 'ar') times(W['mo.weight'], 160, this.forms!.of(w), out);
		return out.map((y) => Math.max(0, y));
	}

	/** One pass of the network over the sentence, forward or back. */
	private pass(xs: Row[], layer: number, back: boolean): Row[] {
		const H = this.w['rnn.bias_ih_l0'].length / 4;
		const n = `_l${layer}${back ? '_reverse' : ''}`;
		const wide = xs[0].length;
		if (this.fast && 4 * xs.length * (wide + H) < ROOM) {
			const { f, at, room } = this.fast;
			const v = new Float32Array(f.memory.buffer, room, xs.length * wide);
			xs.forEach((x, i) => v.set(x, i * wide));
			const out = room + 4 * v.length;
			f.pass(at[`rnn.weight_ih${n}`], at[`rnn.weight_hh${n}`], at[`rnn.bias_ih${n}`], H, wide, room, xs.length, back ? 1 : 0, out);
			return xs.map((_, i) => new Float32Array(f.memory.buffer, out + 4 * i * H, H).slice());
		}
		const [wi, wh, bi, bh] = ['weight_ih', 'weight_hh', 'bias_ih', 'bias_hh'].map((k) => this.w[`rnn.${k}${n}`]);
		let h: Row = new Float32Array(H);
		let c: Row = new Float32Array(H);
		const out: Row[] = new Array(xs.length);
		for (let s = 0; s < xs.length; s++) {
			const t = back ? xs.length - 1 - s : s;
			const g = times(wh, 4 * H, h, times(wi, 4 * H, xs[t]));
			const [h2, c2] = [new Float32Array(H), new Float32Array(H)];
			for (let i = 0; i < H; i++) {
				const at = (k: number) => g[k * H + i] + bi[k * H + i] + bh[k * H + i];
				c2[i] = sigmoid(at(1)) * c[i] + sigmoid(at(0)) * Math.tanh(at(2));
				h2[i] = sigmoid(at(3)) * Math.tanh(c2[i]);
			}
			[h, c] = [h2, c2];
			out[t] = h;
		}
		return out;
	}

	/** What the network makes of a sentence: each word's class, how likely it hangs on each other word, and in which role. */
	private see(sentence: Token[], l: Lang) {
		const { w: W, meta } = this;
		let xs = sentence.map((t) => this.input(t.t, l));
		for (const layer of [0, 1]) {
			const [f, b] = [this.pass(xs, layer, false), this.pass(xs, layer, true)];
			xs = f.map((x, i) => join(x, b[i]));
		}
		const states = xs;
		const classes = xs.map((x) => softmax(plus(times(W['up.weight'], meta.classes.length, x), W['up.bias'])));
		xs = xs.map((x, i) => join(x, plus(times(W['upe.weight'], 24, classes[i]), W['upe.bias'])));
		const heads = [W.root, ...xs];
		const proj = (name: string, size: number, x: Row, one: boolean) => {
			const y = leaky(plus(this.by(`${name}.weight`, size, x), W[`${name}.bias`]));
			return one ? join(y, new Float32Array([1])) : y;
		};
		const H = heads.map((x) => proj('ah', 160, x, false));
		const score = xs.map((x) => {
			const d = proj('ad', 160, x, true);
			let dA: Row;
			if (this.fast) dA = this.by('A', 160, d);
			else {
				dA = new Float32Array(160);
				for (let i = 0; i < 161; i++) for (let j = 0; j < 160; j++) dA[j] += d[i] * W.A[i * 160 + j];
			}
			const p = softmax(H.map((h) => h.reduce((s, v, j) => s + v * dA[j], 0)));
			return Float64Array.from(p, (v) => Math.log(Math.max(v, 1e-30)));
		});
		const RH = heads.map((x) => proj('rh', 64, x, true));
		const roles = (i: number, head: number) => {
			const d = proj('rd', 64, xs[i], true);
			const q = this.by('R', meta.roles.length * 65, RH[head]);
			return softmax(
				meta.roles.map((_, r) => {
					let s = 0;
					for (let a = 0; a < 65; a++) s += d[a] * q[r * 65 + a];
					return s;
				})
			);
		};
		return { classes, score, roles, states };
	}

	read(sentence: Token[], l: Lang): Read[] {
		if (!sentence.length) return [];
		const { meta } = this;
		const { classes, score, roles: rolesOf } = this.see(sentence, l);
		const tree = bestTree(score);
		return sentence.map((t, i) => {
			const roles = rolesOf(i, tree[i]);
			const top = (p: Float32Array) => p.reduce((b, v, k) => (v > p[b] ? k : b), 0);
			const [c, r] = [top(classes[i]), top(roles)];
			return { ...t, pos: meta.classes[c], head: tree[i], role: meta.roles[r], sure: Math.exp(score[i][tree[i]]) * roles[r], surePos: classes[i][c] };
		});
	}

	/**
	 * How well a sentence fits a tree that is known, as a logarithm: all its words together, and the worst of them.
	 * Words whose head is -1 don't count. And what the network made of each word, as a row of numbers.
	 */
	fit(sentence: Token[], heads: number[], roles: string[], l: Lang): Fit {
		const { score, roles: rolesOf, states } = this.see(sentence, l);
		let [all, worst] = [0, 0];
		heads.forEach((h, i) => {
			if (h < 0) return;
			const r = this.meta.roles.indexOf(roles[i]);
			const s = Math.max(-12, score[i][h]) + Math.max(-6, r < 0 ? 0 : Math.log(rolesOf(i, h)[r]));
			all += s;
			worst = Math.min(worst, s);
		});
		return { all, worst, states };
	}
}

/** The best tree with one main word. p[i][h]: how likely word i+1 hangs on word h, as a logarithm. */
export function bestTree(p: Float64Array[]): number[] {
	const top = p.map((r) => r.reduce((b, v, k) => (v > r[b] ? k : b), 0));
	if (top.filter((h) => !h).length === 1 && !loop(top)) return top;
	let best: { s: number; h: number[] } | null = null;
	const firsts = p.map((r, i) => i).sort((a, b) => p[b][0] - p[a][0]).slice(0, 3);
	for (const r of firsts) {
		const w = p.map((row, i) => row.map((v, h) => (i === r ? (h ? -1e9 : 0) : h === 0 || h === i + 1 ? -1e9 : v)));
		const h = arborescence(w);
		const s = h.reduce((t, x, i) => t + w[i][x], 0) + p[r][0];
		if (!best || s > best.s) best = { s, h };
	}
	return best!.h;
}
/** The words of a circle in the heads, if there is one. */
function loop(h: number[]): number[] | null {
	for (let i = 1; i <= h.length; i++) {
		const seen: number[] = [];
		let j = i;
		while (j && !seen.includes(j)) (seen.push(j), (j = h[j - 1]));
		if (j) return seen.slice(seen.indexOf(j));
	}
	return null;
}
/** Chu-Liu and Edmonds: take every word's best head, and while that makes a circle, treat the circle as one word. */
function arborescence(w: Float64Array[]): number[] {
	const n = w.length;
	const h = w.map((r, i) => r.reduce((b, v, k) => (k !== i + 1 && v > r[b] ? k : b), i === 0 && r.length > 1 ? 0 : 0));
	const c = loop(h);
	if (!c) return h;
	const inC = new Set(c);
	// The other words keep their order; the circle goes last.
	const rest = Array.from({ length: n }, (_, i) => i + 1).filter((i) => !inC.has(i));
	const ids = [0, ...rest];
	const into: { from: number; to: number }[] = [];
	const outof: number[] = [];
	const small = rest.map((i) => {
		const row = new Float64Array(ids.length + 1);
		ids.forEach((k, a) => (row[a] = k === i ? -1e9 : w[i - 1][k]));
		let b = c[0];
		for (const k of c) if (w[i - 1][k] > w[i - 1][b]) b = k;
		outof.push(b);
		row[ids.length] = w[i - 1][b];
		return row;
	});
	const last = new Float64Array(ids.length + 1).fill(-1e9);
	ids.forEach((k, a) => {
		let [s, to] = [-Infinity, c[0]];
		for (const i of c) {
			const v = w[i - 1][k] - w[i - 1][h[i - 1]];
			if (v > s) [s, to] = [v, i];
		}
		last[a] = s;
		into[a] = { from: k, to };
	});
	const r = arborescence([...small, last]);
	const out = [...h];
	rest.forEach((i, a) => (out[i - 1] = r[a] === ids.length ? outof[a] : ids[r[a]]));
	const enter = into[r[rest.length]];
	out[enter.to - 1] = enter.from;
	return out;
}
