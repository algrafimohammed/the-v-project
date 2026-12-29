/**
 * Packs the words into the files the app keeps on a device, about a tenth the size of the databases they
 * replace. How they are laid out: web/src/lib/db/store.js, which also reads them; everything is read back
 * here and compared with what went in before a file counts as written.
 *
 *   node pack.mjs <folder>
 *
 * publish.py writes the folder: job.json ({ langs, core: the most bytes a core pack may have }), <lang>.jsonl with a language's words, the most common first
 * ([id, how common, [[search key, weight]…], the packed entry, its turn to be in the core pack or -1]), and
 * meanings.jsonl ([id, the packed meaning, the text its search reads, its list of words or 0]).
 * The results are in done.json: each file's size and what it needs.
 *
 * Nothing needs installing: it is plain JavaScript, for Node 20 or later.
 */
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';
import { bitsFor, byLetter, formsText, gapBits, HOLE, lemmaFrom, lemmaPatch, MAGIC, marksOf, Meanings, NEAR, Pack, ROWS, SPLIT, STEP, TERMS, withMarks, Words, wordsIn } from '../../web/src/lib/db/store.js';

/* ---- Phrases that come up often ---- */

/** Joins the pair of phrases that stands side by side most often, again and again, starting from single letters. */
function phrases(texts, max, min) {
	let n = 1;
	for (const t of texts) n += t.length;
	const [names, ids] = [[], new Map()];
	const sym = new Int32Array(n);
	const [next, prev, on, op] = [0, 0, 0, 0].map(() => new Int32Array(n).fill(-1));
	let at = 0;
	for (const t of texts) {
		let last = -1;
		for (const c of t) {
			let id = ids.get(c);
			if (id === undefined) ids.set(c, (id = names.push(c) - 1));
			sym[at] = id;
			prev[at] = last;
			if (last >= 0) next[last] = at;
			last = at++;
		}
	}
	// The pairs, in an open table: the two phrases, how often they meet, and the first place where they do.
	let size = 1 << 16;
	while (size < Math.min(n * 2, 1 << 23)) size *= 2;
	const mask = size - 1;
	const A = new Int32Array(size).fill(-1);
	const [B, C] = [new Int32Array(size), new Int32Array(size)];
	const first = new Int32Array(size).fill(-1);
	let used = 0;
	const find = (a, b) => {
		let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b);
		h = (h ^ (h >>> 15)) & mask;
		while (A[h] !== -1 && (A[h] !== a || B[h] !== b)) h = (h + 1) & mask;
		if (A[h] === -1) {
			if (++used > size * 0.9) return -1;
			A[h] = a;
			B[h] = b;
		}
		return h;
	};
	const heap = [];
	const push = (s) => {
		const v = C[s] * size + s;
		let i = heap.push(v) - 1;
		for (; i; ) {
			const p = (i - 1) >> 1;
			if (heap[p] >= v) break;
			heap[i] = heap[p];
			i = p;
		}
		heap[i] = v;
	};
	const pop = () => {
		const top = heap[0];
		const v = heap.pop();
		const l = heap.length;
		if (l) {
			let i = 0;
			for (;;) {
				let c = 2 * i + 1;
				if (c >= l) break;
				if (c + 1 < l && heap[c + 1] > heap[c]) c++;
				if (heap[c] <= v) break;
				heap[i] = heap[c];
				i = c;
			}
			heap[i] = v;
		}
		return top;
	};
	const add = (p, s) => {
		on[p] = first[s];
		op[p] = -2 - s;
		if (first[s] >= 0) op[first[s]] = p;
		first[s] = p;
		C[s]++;
	};
	const take = (p, s) => {
		const [o, x] = [op[p], on[p]];
		if (o < -1) first[-2 - o] = x;
		else on[o] = x;
		if (x >= 0) op[x] = o;
		op[p] = -1;
		C[s]--;
	};
	for (let i = 0; i < at; i++) {
		if (next[i] < 0) continue;
		const s = find(sym[i], sym[next[i]]);
		if (s >= 0) add(i, s);
	}
	for (let s = 0; s < size; s++) if (C[s] >= min) push(s);
	while (heap.length && names.length < max) {
		const v = pop();
		const s = v % size;
		const count = (v - s) / size;
		if (C[s] !== count) {
			if (C[s] >= min && C[s] < count) push(s);
			continue;
		}
		const [a, b] = [A[s], B[s]];
		const z = names.push(names[a] + names[b]) - 1;
		const touched = new Set();
		for (let p = first[s], go; p >= 0; p = go) {
			go = on[p];
			const r = next[p];
			if (sym[p] !== a || r < 0 || sym[r] !== b) continue;
			const [l, q] = [prev[p], next[r]];
			if (l >= 0 && op[l] !== -1) take(l, find(sym[l], a));
			if (q >= 0 && op[r] !== -1) {
				if (go === r) go = on[r];
				take(r, find(b, sym[q]));
			}
			take(p, s);
			sym[p] = z;
			next[p] = q;
			if (q >= 0) prev[q] = p;
			sym[r] = -1;
			for (const [i, x, y] of [[l, l >= 0 ? sym[l] : 0, z], [q >= 0 ? p : -1, z, q >= 0 ? sym[q] : 0]]) {
				if (i < 0) continue;
				const t = find(x, y);
				if (t < 0) continue;
				add(i, t);
				touched.add(t);
			}
		}
		for (const t of touched) if (C[t] >= min) push(t);
	}
	return names;
}

/** Cuts a text into the phrases that cost least. */
class Cutter {
	constructor(names, cost) {
		let letters = 0;
		for (const s of names) letters += s.length;
		this.size = 1 << 12;
		while (this.size < letters * 3) this.size *= 2;
		this.key = new Float64Array(this.size).fill(-1);
		this.val = new Int32Array(this.size);
		this.n = 1;
		const sym = [-1];
		names.forEach((s, id) => {
			let at = 0;
			for (let i = 0; i < s.length; i++) {
				const was = this.n;
				at = this.step(at, s.charCodeAt(i), true);
				if (at === was) sym[at] = -1;
			}
			sym[at] = id;
		});
		this.sym = Int32Array.from(sym);
		this.cost = cost;
		this.room(1 << 12);
	}
	room(n) {
		this.best = new Float64Array(n);
		this.take = new Int32Array(n);
		this.to = new Int32Array(n);
	}
	step(at, c, make) {
		const k = at * 65536 + c;
		const mask = this.size - 1;
		let h = Math.imul(at, 0x9e3779b1) ^ Math.imul(c, 0x85ebca6b);
		h = (h ^ (h >>> 15)) & mask;
		while (this.key[h] !== k) {
			if (this.key[h] === -1) {
				if (!make) return -1;
				this.key[h] = k;
				this.val[h] = this.n;
				return this.n++;
			}
			h = (h + 1) & mask;
		}
		return this.val[h];
	}
	/** The phrases' numbers are put in `out`; returns how many. */
	cut(text, out) {
		const L = text.length;
		if (this.best.length <= L) this.room(L * 2);
		const { best, take, to, sym, cost } = this;
		best[L] = 0;
		for (let i = L - 1; i >= 0; i--) {
			let [b, s, f] = [Infinity, -1, 0];
			for (let k = i, at = 0; k < L; k++) {
				at = this.step(at, text.charCodeAt(k), false);
				if (at < 0) break;
				const id = sym[at];
				if (id < 0) continue;
				const c = cost[id] + best[k + 1];
				if (c < b) [b, s, f] = [c, id, k + 1];
			}
			best[i] = b;
			take[i] = s;
			to[i] = f;
		}
		let n = 0;
		for (let i = 0; i < L; i = to[i]) out[n++] = take[i];
		return n;
	}
}

/** The phrases for a set of texts, and the texts in them; 0 ends each. */
function cutAll(texts) {
	let letters = 0;
	for (const t of texts) letters += t.length;
	// Three texts in four show as well what comes up often, when there are millions.
	let names = phrases(letters > 9e6 ? texts.filter((_, i) => i % 4) : texts, Math.min(32768, Math.max(300, Math.round(letters / 180))), 4);
	const single = new Set();
	for (const t of texts) for (const c of t) single.add(c);
	const known = new Set(names);
	for (const c of single) if (!known.has(c)) names.push(c);
	let cost = new Float64Array(names.length).fill(11);
	const buf = [];
	const tally = (cutter) => {
		const f = new Float64Array(names.length);
		let all = texts.length;
		for (const t of texts) {
			const n = cutter.cut(t, buf);
			all += n;
			for (let i = 0; i < n; i++) f[buf[i]]++;
		}
		return [f, all];
	};
	for (let round = 0; round < 3; round++) {
		const [f, all] = tally(new Cutter(names, cost));
		const keep = [];
		// A phrase earns its place in the list by being used; a letter has one if it is used at all.
		names.forEach((s, i) => ([...s].length === 1 || f[i] >= 3 ? keep.push(i) : 0));
		names = keep.map((i) => names[i]);
		cost = Float64Array.from(keep, (i) => (f[i] ? -Math.log2(f[i] / all) : 22));
	}
	const order = names.map((_, i) => i).sort((a, b) => byLetter(names[a], names[b]));
	names = order.map((i) => names[i]);
	const cutter = new Cutter(names, Float64Array.from(order, (i) => cost[i]));
	const runs = texts.map((t) => {
		const n = cutter.cut(t, buf);
		const run = new Uint32Array(n + 1);
		for (let i = 0; i < n; i++) run[i] = buf[i] + 1;
		return run;
	});
	return { words: ['', ...names], runs };
}

/* ---- Codes ---- */

const entropy = (f) => {
	let all = 0;
	for (const v of f) all += v;
	let h = 0;
	for (const v of f) if (v) h -= v * Math.log2(v / all);
	return h;
};

/** How many bits each phrase's code has (Huffman), at most 24. */
function lengths(f) {
	const out = new Uint8Array(f.length);
	const used = [];
	f.forEach((v, i) => v && used.push(i));
	if (used.length === 1) out[used[0]] = 1;
	if (used.length < 2) return out;
	for (let floor = 0; ; floor = floor * 2 + 1) {
		const leaf = used.map((i) => ({ i, v: Math.max(f[i], floor), d: 0 })).sort((a, b) => a.v - b.v || a.i - b.i);
		const inner = [];
		let [a, b] = [0, 0];
		const least = () => (b >= inner.length || (a < leaf.length && leaf[a].v <= inner[b].v) ? leaf[a++] : inner[b++]);
		for (let k = 1; k < leaf.length; k++) {
			const [x, y] = [least(), least()];
			inner.push({ v: x.v + y.v, x, y, d: 0 });
		}
		let deep = 0;
		for (let k = inner.length - 1; k >= 0; k--) {
			const { x, y, d } = inner[k];
			x.d = y.d = d + 1;
			deep = Math.max(deep, d + 1);
		}
		if (deep > 24) continue;
		for (const l of leaf) out[l.i] = l.d;
		return out;
	}
}

/** Canonical codes for their lengths, as store.js's Table works them out. */
function codes(len) {
	const count = new Int32Array(26);
	for (const l of len) count[l]++;
	count[0] = 0;
	const at = new Float64Array(26);
	for (let l = 1, code = 0; l <= 24; l++) {
		at[l] = code;
		code = (code + count[l]) * 2;
	}
	return Float64Array.from(len, (l) => (l ? at[l]++ : 0));
}

/**
 * The situations a phrase can come in: phrases that are followed by much the same are put together, as long
 * as that saves more than the lists of codes cost. `runs`: numbers one after the other, each run from situation 0.
 */
function situations(words, runs) {
	const V = words.length;
	const START = V;
	const from = new Map();
	let all = 0;
	for (const run of runs) {
		let p = START;
		for (const x of run) {
			let l = from.get(p);
			if (!l) from.set(p, (l = new Map()));
			l.set(x, (l.get(x) ?? 0) + 1);
			p = x;
			all++;
		}
	}
	const after = [...from].map(([p, l]) => [p, Uint32Array.from(l.keys()), Float64Array.from(l.values())]);
	let best = null;
	for (const C of all < 400 ? [1] : [1, 2, 4, 8]) {
		const k = new Uint8Array(V + 1);
		const kind = (s) => (/[\s"]$/u.test(s) ? 0 : /\p{L}$/u.test(s) ? 1 : 2);
		if (C > 1) for (let i = 0; i < V; i++) k[i] = (kind(words[i]) + 3 * (i % 3)) % C;
		let F;
		const tally = () => {
			F = Array.from({ length: C }, () => new Float64Array(V));
			for (const [p, l, n] of after) for (let i = 0; i < l.length; i++) F[k[p]][l[i]] += n[i];
		};
		tally();
		for (let round = 0; C > 1 && round < 8; round++) {
			const cost = F.map((f) => {
				let t = 0;
				for (const v of f) t += v;
				return Float64Array.from(f, (v) => -Math.log2((v + 0.02) / (t + 0.02 * V)));
			});
			for (const [p, l, n] of after) {
				// Every run starts in situation 0.
				if (p === START) continue;
				let [b, at] = [Infinity, 0];
				for (let c = 0; c < C; c++) {
					let q = 0;
					for (let i = 0; i < l.length; i++) q += n[i] * cost[c][l[i]];
					if (q < b) [b, at] = [q, c];
				}
				k[p] = at;
			}
			tally();
		}
		let bits = 0;
		for (const f of F) {
			bits += entropy(f);
			let used = 0;
			for (const v of f) if (v) used++;
			bits += used * 4 + 200;
		}
		if (C > 1) bits += V * 1.5;
		if (!best || bits < best.bits) best = { bits, C, k: k.slice(0, V), F };
	}
	const len = best.F.map(lengths);
	return { contexts: best.C, next: best.k, len, code: len.map(codes) };
}

/** Bits, written one after the other. */
class Out {
	constructor() {
		this.b = new Uint8Array(1 << 16);
		this.at = 0;
	}
	put(v, n) {
		if ((this.at + n) / 8 + 8 > this.b.length) {
			const b = new Uint8Array(this.b.length * 2);
			b.set(this.b);
			this.b = b;
		}
		while (n > 0) {
			const room = 8 - (this.at & 7);
			const take = Math.min(room, n);
			const part = Math.floor(v / 2 ** (n - take)) & ((1 << take) - 1);
			this.b[this.at >>> 3] |= part << (room - take);
			this.at += take;
			n -= take;
		}
	}
	/** With four bytes to spare, which the reader may look at. */
	get bytes() {
		return this.b.slice(0, Math.ceil(this.at / 8) + 4);
	}
}

/* ---- Records ---- */

/** Collects what goes into each table, record by record, before the codes are known. */
class Sheet {
	constructor() {
		this.tables = [];
		this.byName = new Map();
		this.holes = [];
		this.holeOf = new Map();
	}
	/** `text`: phrases are cut from it; otherwise what goes in is a phrase as it is. */
	table(name, text) {
		let i = this.byName.get(name);
		if (i === undefined) {
			i = this.tables.push({ name, text, values: [], ids: new Map(), uses: [] }) - 1;
			this.byName.set(name, i);
		}
		return i;
	}
	hole(f, name, text = true) {
		const key = `${f} ${name}`;
		let i = this.holeOf.get(key);
		if (i === undefined) {
			i = this.holes.push({ t: f === 'again' ? 0 : this.table(name, text), f }) - 1;
			if (i >= 0xff) throw new Error('too many kinds of holes');
			this.holeOf.set(key, i);
		}
		return i;
	}
	/** The number of a value in a table. */
	value(t, v) {
		const { ids, values } = this.tables[t];
		let i = ids.get(v);
		if (i === undefined) ids.set(v, (i = values.push(v) - 1));
		return i;
	}
}

const inner = (s) => JSON.stringify(s).slice(1, -1);
const PRIVATE = /[\ue000-\uefff]/g;
/** Letters the packing has other uses for, written as JSON can write any. */
const plainly = (json) => json.replace(PRIVATE, (c) => `\\u${c.charCodeAt(0).toString(16)}`);

/** One record: a template and, in order, what its holes hold. */
class Record {
	constructor(sheet) {
		this.sheet = sheet;
		/** Pairs: table, value; or -1, bits and value for a plain number; or -2 to start a list. */
		this.parts = [];
		this.last = '';
		this.word = '';
		this.said = '';
	}
	hole(f, name, text) {
		return String.fromCharCode(HOLE + this.sheet.hole(f, name, text));
	}
	put(name, value, text = true) {
		const t = this.sheet.table(name, text);
		this.parts.push(t, this.sheet.value(t, value));
	}
	text(name, value) {
		this.put(name, value);
		return this.hole('text', name);
	}
	gloss(name, value) {
		this.last = value;
		this.put(name, value);
		return this.hole('gloss', name);
	}
	/** The word with its vowels. */
	marks(name, value) {
		const m = marksOf(value, this.word);
		if (m === null || withMarks(m, this.word) !== value) return this.text(`${name}-whole`, value);
		this.said = value;
		this.put(name, m);
		return this.hole('marks', name);
	}
	/** Something with holes of its own. */
	one(name, make) {
		const t = this.sheet.table(name, false);
		const at = this.parts.push(t, 0) - 1;
		this.parts[at] = this.sheet.value(t, make());
		return this.hole('one', name, false);
	}
	list(name, items, make) {
		const t = this.sheet.table(name, false);
		// The end sign is the table's first value.
		this.sheet.value(t, '');
		this.parts.push(-2, t);
		for (const x of items) {
			const at = this.parts.push(t, 0) - 1;
			this.parts[at] = this.sheet.value(t, make(x));
		}
		this.parts.push(t, 0);
		return this.hole('list', name, false);
	}
}

const TOP_ENTRY = { t: 'translit', i: 'ipa', o: 'root', y: 'story', pt: 'pattern' };

/** An entry's template (publish.py _app_entry). `use(concept)` puts the meaning's place in the record. */
function entryTemplate(r, e, lang, use) {
	const parts = [];
	for (const [k, v] of Object.entries(e)) {
		let x;
		if (k === 's') x = `[${r.list('sense', v, (s) => senseTemplate(r, s, lang, use))}]`;
		else if (k === 'v') x = `"${r.marks('marks', inner(v))}"`;
		else if (k === 'f') {
			const text = formsText(v.map(inner), r.said || r.word);
			r.put('forms', text);
			x = `[${r.hole('forms', 'forms')}]`;
		} else if (k === 'g' || k === 'fo') x = `[${r.text(k === 'g' ? 'en' : 'misc', JSON.stringify(v).slice(1, -1))}]`;
		else if (k === 'w') x = `"${r.text('misc', inner(v))}"`;
		else if (TOP_ENTRY[k]) x = `"${r.text(TOP_ENTRY[k], inner(v))}"`;
		else x = JSON.stringify(v);
		parts.push(`"${k}":${x}`);
	}
	return `{${parts.join(',')}}`;
}
function senseTemplate(r, s, lang, use) {
	const [concept, pos, flags, sure, extra] = s;
	let out = `["${concept ? use(concept) : ''}",${JSON.stringify(pos)},${JSON.stringify(flags)},${JSON.stringify(sure)}`;
	if (extra) {
		const parts = [];
		for (const [k, v] of Object.entries(extra)) {
			let x;
			if (k === 'g') x = `"${r.gloss(extra.gl ?? 'en', inner(v))}"`;
			else if (k === 't') x = r.one('tags', () => JSON.stringify(v));
			else if (k === 'm') x = `{${Object.entries(v).map(([l, t]) => `"${l}":"${r.text(`to-${l}`, inner(t))}"`).join(',')}}`;
			else if (k === 'v') x = `"${r.marks('marks', inner(v))}"`;
			else if (k === 'w' && inner(v) === `en:${r.last}`) x = `"en:${r.hole('again', 'en')}"`;
			else if (k === 'w' || k === 'y') x = `"${r.text('misc', inner(v))}"`;
			else if (k === 'src' || k === 'e' || k === 'h') x = r.text('misc', JSON.stringify(v));
			else x = JSON.stringify(v);
			parts.push(`"${k}":${x}`);
		}
		out += `,{${parts.join(',')}}`;
	}
	return `${out}]`;
}
/** A meaning's template (publish.py _app_concept). */
function meaningTemplate(r, c) {
	const [g, ...rest] = c;
	const said = typeof g === 'string' ? `"${r.gloss('en', inner(g))}"` : `{${Object.entries(g).map(([l, t]) => `"${l}":"${l.endsWith('~') ? r.text(`to-${l.slice(0, 2)}`, inner(t)) : r.gloss(l, inner(t))}"`).join(',')}}`;
	return `[${[said, ...rest.map((x, i) => (i === 0 && x ? `"${r.text('en', inner(x))}"` : JSON.stringify(x)))].join(',')}]`;
}
/** The words that have a meaning: [id, with vowels or 0, part of speech, source, with other vowels here]. */
function wordsTemplate(r, refs) {
	return `[${r.list('ref', refs, ([id, voc, pos, code, read]) => {
		const l = id.slice(0, 2);
		r.word = inner(id.slice(3));
		r.said = '';
		r.put(`word-${l}`, r.word);
		return `["${l}:${r.hole('word', `word-${l}`)}",${voc ? `"${r.marks(`marks-${l}`, inner(voc))}"` : JSON.stringify(voc)},${JSON.stringify(pos)},${JSON.stringify(code)}${read === undefined ? '' : `,"${r.marks(`marks-${l}`, inner(read))}"`}]`;
	})}]`;
}

/* ---- Files ---- */

const numbers = (list) => {
	const b = Buffer.alloc(list.length * 4);
	list.forEach((v, i) => b.writeUInt32LE(v, i * 4));
	return b;
};
/** Pairs of numbers in six bytes (store.js Stops). */
const stops = (list) => {
	const b = Buffer.alloc((list.length / 2) * 6);
	for (let i = 0; i < list.length; i += 2) {
		if (list[i] >= 2 ** 30 || list[i + 1] >= 2 ** 18) throw new Error('a file too large to find the way in');
		b.writeUIntBE(list[i] * 2 ** 18 + list[i + 1], i * 3, 6);
	}
	return b;
};
const gamma = (o, v) => {
	const n = 31 - Math.clz32(v);
	o.put(0, n);
	o.put(v, n + 1);
};
/** For each word of the meanings' wordings, which meanings have it and how often. */
function index(texts) {
	const lists = new Map();
	const size = Buffer.alloc(texts.length);
	texts.forEach((text, i) => {
		const times = new Map();
		const words = wordsIn(text);
		if (words.length > 255) throw new Error(`a wording of ${words.length} words`);
		size[i] = words.length;
		for (const w of words) times.set(w, (times.get(w) ?? 0) + 1);
		for (const [w, n] of times) {
			let l = lists.get(w);
			if (!l) lists.set(w, (l = []));
			l.push([i, n]);
		}
	});
	const terms = [...lists.keys()].sort(byLetter);
	const o = new Out();
	const at = [];
	terms.forEach((w, t) => {
		if (t % TERMS === 0) at.push(o.at);
		const l = lists.get(w);
		const low = gapBits(texts.length, l.length);
		const once = l.every((x) => x[1] === 1);
		gamma(o, l.length);
		o.put(once ? 1 : 0, 1);
		let last = -1;
		for (const [i, n] of l) {
			const gap = i - last - 1;
			last = i;
			for (let h = Math.floor(gap / 2 ** low); h > 0; h--) o.put(1, 1);
			o.put(0, 1);
			o.put(gap % 2 ** low, low);
			if (once) continue;
			o.put(n > 1 ? 1 : 0, 1);
			if (n > 1) gamma(o, n - 1);
		}
	});
	return { terms, size, post: o.bytes, postAt: numbers(at), lists };
}
const packed = (list, bits) => {
	const o = new Out();
	for (const v of list) o.put(v, bits);
	return o.bytes;
};

/** Writes one file: `words` (or null) and `meanings` as job.words and job.meanings hold them, and `shared`: the files of other meanings. */
function write({ kind, lang, version, words, meanings, shared = [] }) {
	const sheet = new Sheet();
	const at = {};
	const lists = {};
	const head = { kind, lang, version };

	// The meanings.
	const said = [];
	const lists_ = [];
	const names = {};
	const ids = Buffer.alloc(meanings.length * 6);
	meanings.forEach(({ id, j, q }, i) => {
		const m = /^wk_([0-9a-f]{12})$/.exec(id);
		if (m) ids.writeUIntBE(parseInt(m[1], 16), i * 6, 6);
		else names[i] = id;
		const r = new Record(sheet);
		const c = JSON.parse(plainly(j));
		r.one('meaning', () => meaningTemplate(r, c));
		said.push(r.parts);
		const w = new Record(sheet);
		w.one('words', () => (q ? wordsTemplate(w, JSON.parse(plainly(q))) : ''));
		lists_.push(w.parts);
	});

	// The words.
	const entries = [];
	const places = [new Map(meanings.map((m, i) => [m.id, i])), ...shared.map((s) => s.places)];
	const turns = new Map();
	const rows = [];
	const fold = new Map();
	const odd = [];
	if (words) {
		// What each letter of a word is in its key, as most words have it.
		const seen = new Map();
		for (const w of words) {
			const lemma = w.id.slice(3);
			const own = w.keys.filter(([, wt]) => wt === 3).map(([k]) => k);
			w.own = own.find((k) => k.length === lemma.length) ?? own[0] ?? w.keys[0]?.[0] ?? '';
			const [a, b] = [[...lemma], [...w.own]];
			a.forEach((c, i) => {
				// A key without its word's spaces and signs says nothing of the letters.
				if (a.length !== b.length && /[\p{L}\p{N}\p{M}]/u.test(c)) return;
				const to = a.length === b.length ? b[i] : '';
				let l = seen.get(c);
				if (!l) seen.set(c, (l = new Map()));
				l.set(to, (l.get(to) ?? 0) + 1);
			});
		}
		for (const [c, l] of [...seen].sort(([a], [b]) => byLetter(a, b))) {
			const to = [...l].sort((a, b) => b[1] - a[1] || byLetter(a[0], b[0]))[0][0];
			if (to !== c) fold.set(c, to);
		}
		words.forEach((w, n) => {
			const lemma = w.id.slice(3);
			let key = '';
			for (const c of lemma) key += fold.get(c) ?? c;
			if (w.keys.some(([k, wt]) => k === key && wt === 3)) w.own = key;
			if (key !== w.own || !w.keys.length) odd.push([lemma, n]);
			for (const [k, wt] of w.keys) rows.push({ k, n, w: wt, first: k === w.own });
			if (!w.keys.length) rows.push({ k: '', n, w: -1, first: true });
		});
		rows.sort((a, b) => byLetter(a.k, b.k) || a.n - b.n);
		const order = new Int32Array(words.length);
		const rank = [];
		for (const r of rows) if (r.first) (order[r.n] = rank.length), rank.push(r.n);
		if (rank.length !== words.length) throw new Error(`${lang}: ${rank.length} own keys for ${words.length} words`);

		words.forEach((w) => {
			const r = new Record(sheet);
			const lemma = w.id.slice(3);
			r.word = lemma;
			const patch = lemmaPatch(lemma, w.own);
			if (lemmaFrom(patch, w.own) !== lemma) throw new Error(`${w.id}: no way back from ${w.own}`);
			w.seen = turns.size;
			r.put('patch', patch);
			const e = JSON.parse(plainly(w.j));
			r.one('entry', () =>
				entryTemplate(r, e, lang, (concept) => {
					const t = sheet.table('turn', false);
					sheet.value(t, '');
					const had = turns.get(concept);
					if (had === undefined) {
						if (!places.some((p) => p.has(concept))) throw new Error(`${w.id}: no meaning ${concept}`);
						turns.set(concept, turns.size);
						r.parts.push(t, sheet.value(t, 'n'));
						// Numbered after the first, whichever comes first.
						sheet.value(t, 'o');
					} else {
						sheet.value(t, 'n');
						r.parts.push(t, sheet.value(t, 'o'), -1, () => had);
					}
					return r.hole('ref', 'turn', false);
				})
			);
			entries.push(r.parts);
		});
		const total = turns.size;
		const wide = bitsFor(total);
		for (const parts of entries) for (let i = 0; i < parts.length; i++) if (typeof parts[i] === 'function') parts[i] = [parts[i](), wide];

		// The rows of keys.
		const keyRows = [];
		let [last, i] = ['', -1];
		rows.forEach((r, x) => {
			if (x % ROWS === 0) last = '';
			let same = 0;
			while (same < last.length && same < r.k.length && last[same] === r.k[same]) same++;
			// A letter of an old script takes two places in a string: it is never cut in half.
			if (same && (r.k.charCodeAt(same - 1) & 0xfc00) === 0xd800) same--;
			const rec = new Record(sheet);
			rec.put('drop', String(last.length - same), false);
			rec.put('tail', r.k.slice(same));
			if (r.first) i++;
			const by = order[r.n] - i;
			const far = Math.abs(by) > 60;
			rec.put('row', r.w < 0 ? 'X' : r.first ? `P${r.w}` : `${r.w}:${far ? 'x' : by}`, false);
			if (far && !r.first) rec.parts.push(-1, [order[r.n], bitsFor(words.length)]);
			r.parts = rec.parts;
			r.i = i;
			last = r.k;
		});
		at.rank = packed(rank, bitsFor(words.length));
		const pop = [];
		words.reduce((v, w, x) => {
			let d = x ? v - w.pop : w.pop + 0x100000;
			if (d < 0) throw new Error(`${w.id} is out of order`);
			for (; d > 127; d = Math.floor(d / 128)) pop.push((d % 128) | 128);
			pop.push(d);
			return w.pop;
		}, 0);
		lists.pop = Buffer.from(pop);
		// Which of the shared meanings this language has, and when each comes up first.
		shared.forEach((s, k) => {
			const has = Buffer.alloc(Math.ceil(s.places.size / 8) + 4);
			const turn = [];
			for (const [id, x] of s.places) {
				const t = turns.get(id);
				if (t === undefined) continue;
				has[x >> 3] |= 1 << (x & 7);
				turn.push([x, t]);
			}
			turn.sort((a, b) => a[0] - b[0]);
			at[`has${k + 1}`] = has;
			at[`turn${k + 1}`] = packed(turn.map((x) => x[1]), wide);
			s.n = turn.length;
		});
		// The file's own meanings are in the order they come up in.
		let was = -1;
		for (const m of meanings) {
			const t = turns.get(m.id);
			if (t === undefined || t < was) throw new Error(`${m.id} is out of order`);
			was = t;
		}
		head.shared = shared.map((s) => ({ file: s.file, key: s.key, size: s.places.size, n: s.n }));
	}

	// The phrases of every table, and in which situations they come.
	const models = sheet.tables.map((t) => {
		if (t.text) {
			const { words: w, runs } = cutAll(t.values);
			t.runs = runs;
			return { words: w };
		}
		return { words: t.values };
	});
	// What follows what: texts by themselves; templates within a record, or a list.
	const streams = sheet.tables.map((t) => (t.text ? null : []));
	const walk = (records, whole) => {
		const cur = new Map();
		for (const parts of records) {
			if (!whole) cur.clear();
			for (let i = 0; i < parts.length; i += 2) {
				const t = parts[i];
				if (t === -2) cur.delete(parts[i + 1]);
				else if (t >= 0 && !sheet.tables[t].text) {
					let run = cur.get(t);
					if (!run) {
						cur.set(t, (run = []));
						streams[t].push(run);
					}
					run.push(parts[i + 1]);
				}
			}
		}
	};
	walk(said);
	walk(lists_);
	walk(entries);
	for (let x = 0; x < rows.length; x += ROWS) walk(rows.slice(x, x + ROWS).map((r) => r.parts), x >= 0);
	const uses = sheet.tables.map((t) => (t.text ? new Float64Array(t.values.length) : null));
	const count = (records) => {
		for (const parts of records) for (let i = 0; i < parts.length; i += 2) if (parts[i] >= 0 && uses[parts[i]]) uses[parts[i]][parts[i + 1]]++;
	};
	count(said);
	count(lists_);
	count(entries);
	count(rows.map((r) => r.parts));
	models.forEach((m, i) => {
		const t = sheet.tables[i];
		if (!t.text) return Object.assign(m, situations(m.words, streams[i]));
		const all = [];
		t.runs.forEach((run, v) => {
			for (let k = 0; k < uses[i][v]; k++) all.push(run);
		});
		Object.assign(m, situations(m.words, all));
	});

	// The records, in bits.
	const emit = (records, sampled, step, whole) => {
		const o = new Out();
		const marks = [];
		const state = new Uint8Array(models.length);
		records.forEach((parts, r) => {
			if (r % step === 0) marks.push(o.at, ...(sampled ? [sampled(r)] : []));
			if (!whole || r % step === 0) state.fill(0);
			for (let i = 0; i < parts.length; i += 2) {
				const [t, v] = [parts[i], parts[i + 1]];
				if (t === -2) state[v] = 0;
				else if (t === -1) o.put(v[0], v[1]);
				else {
					const m = models[t];
					if (sheet.tables[t].text) {
						let c = 0;
						for (const s of sheet.tables[t].runs[v]) {
							o.put(m.code[c][s], m.len[c][s]);
							c = m.next[s];
						}
					} else {
						const c = state[t];
						o.put(m.code[c][v], m.len[c][v]);
						state[t] = m.next[v];
					}
				}
			}
		});
		return [o.bytes, sampled ? stops(marks) : numbers(marks)];
	};
	const found = index(meanings.map((m) => m.text));
	lists.terms = Buffer.from(found.terms.join(SPLIT));
	lists.size = found.size;
	Object.assign(at, { post: found.post, postAt: found.postAt, ids });
	[at.said, at.saidAt] = emit(said, null, STEP);
	[at.eq, at.eqAt] = emit(lists_, null, STEP);
	head.m = { n: meanings.length, names, rec: sheet.table('meaning', false), eq: sheet.table('words', false), terms: found.terms.length };
	if (words) {
		[at.rec, at.recAt] = emit(entries, (r) => words[r].seen, NEAR);
		// The place of a stretch's first own key.
		[at.rows, at.rowAt] = emit(rows.map((r) => r.parts), (r) => rows[r].i + (rows[r].first ? 0 : 1), ROWS, true);
		const t = (name, text) => sheet.table(name, text);
		head.w = { n: words.length, rows: rows.length, fold: [...fold], odd, lemma: t('patch', true), head: t('entry', false), drop: t('drop', false), tail: t('tail', true), row: t('row', false) };
	}

	// The front, packed as a whole: what everything else is read with.
	const front = [];
	let n = 0;
	const add = (b) => {
		front.push(b);
		n += b.length;
		return [n - b.length, b.length];
	};
	head.holes = sheet.holes;
	head.tables = models.map((m) => ({ n: m.words.length, c: m.contexts, s: add(Buffer.from(m.words.join(SPLIT))), l: add(Buffer.concat(m.len)), k: add(Buffer.from(m.next)) }));
	head.at = {};
	for (const [name, b] of Object.entries(lists)) head.at[name] = add(b);
	let body = 0;
	for (const [name, b] of Object.entries(at)) {
		head.at[name] = [body, b.length];
		body += b.length;
	}
	const json = Buffer.from(JSON.stringify(head));
	const size = Buffer.alloc(4);
	size.writeUInt32BE(json.length);
	const zipped = gzipSync(Buffer.concat([size, json, ...front]), { level: 9 });
	const start = Buffer.alloc(16);
	start.writeUInt32BE(MAGIC, 0);
	start.writeUInt32BE(16 + zipped.length + body, 4);
	start.writeUInt32BE(zipped.length, 8);
	const file = Buffer.concat([start, zipped, ...Object.values(at)]);
	const parts = { front: zipped.length, ...Object.fromEntries(Object.entries(at).map(([k, b]) => [k, b.length])) };
	if (process.env.PACK_SIZES) {
		const bits = models.map(() => 0);
		for (const parts of [...said, ...lists_, ...entries, ...rows.map((r) => r.parts)]) {
			const state = new Uint8Array(models.length);
			for (let i = 0; i < parts.length; i += 2) {
				const [t, v] = [parts[i], parts[i + 1]];
				if (t < 0) continue;
				const m = models[t];
				if (sheet.tables[t].text) {
					let c = 0;
					for (const s of sheet.tables[t].runs[v]) (bits[t] += m.len[c][s]), (c = m.next[s]);
				} else (bits[t] += m.len[state[t]][v] || 9), (state[t] = m.next[v]);
			}
		}
		const kb = (n) => `${(n / 1e3).toFixed(0)}K`;
		console.error(sheet.tables.map((t, i) => [bits[i] / 8, `${t.name} n${models[i].words.length} c${models[i].contexts} ${kb(bits[i] / 8)} + words ${kb(gzipSync(models[i].words.join(SPLIT), { level: 9 }).length)} + codes ${kb(gzipSync(Buffer.concat(models[i].len), { level: 9 }).length)}`]).sort((a, b) => b[0] - a[0]).map((x) => x[1]).join('\n'), `\nterms ${kb(gzipSync(lists.terms, { level: 9 }).length)} size ${kb(gzipSync(lists.size, { level: 9 }).length)} pop ${kb(lists.pop ? gzipSync(lists.pop).length : 0)}`);
	}
	return { file, parts };
}


/* ---- The job ---- */

async function* lines(path) {
	for await (const l of createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity })) if (l) yield JSON.parse(l);
}

/** Every meaning, and which file each goes in: that of the only language that has it, or of the language with the fewest meanings among those that do. */
async function meaningsOf(dir) {
	const all = [];
	const count = {};
	for await (const [id, j, text, q, langs] of lines(join(dir, 'meanings.jsonl'))) {
		all.push({ id, j, text, q, langs });
		for (const l of langs) count[l] = (count[l] ?? 0) + 1;
	}
	const order = Object.keys(count).sort((a, b) => count[a] - count[b] || (a < b ? -1 : 1));
	for (const m of all) m.in = m.langs.length > 1 ? order.find((l) => m.langs.includes(l)) : '';
	const shared = order.map((l) => {
		const list = all.filter((m) => m.in === l);
		const h = createHash('sha256');
		for (const m of list) h.update(JSON.stringify([m.id, m.j, m.text, m.q]));
		return { file: l, key: h.digest('hex').slice(0, 12), list };
	});
	return { all, shared: shared.filter((s) => s.list.length) };
}

const same = (what, a, b) => {
	if (a !== b) throw new Error(`${what} doesn't come back as it was:\n${a}\n${b}`);
};

async function make(dir, job) {
	const { kind, lang, version, out, most = Infinity } = job;
	const { all, shared } = await meaningsOf(dir);
	let [words, meanings] = [null, []];
	/** The files of meanings that this language needs beside its own. */
	let beside = [];
	if (kind === 'shared') meanings = shared.find((s) => s.file === lang).list;
	else {
		words = [];
		const byId = new Map(all.map((m) => [m.id, m]));
		const seen = new Set();
		for await (const [id, pop, keys, j, core] of lines(join(dir, `${lang}.jsonl`))) {
			if (kind === 'core' && !(core >= 0 && core < most)) continue;
			words.push({ id, pop, keys, j });
			for (const [c] of JSON.parse(j).s) {
				if (!c || seen.has(c)) continue;
				seen.add(c);
				const m = byId.get(c);
				if (!m) throw new Error(`${id}: no meaning ${c}`);
				if (kind === 'core' || !m.in) meanings.push(m);
			}
		}
		if (kind === 'words') beside = shared.filter((s) => s.list.some((m) => m.langs.includes(lang))).map((s) => ({ file: s.file, key: s.key, places: new Map(s.list.map((m, i) => [m.id, i])) }));
	}
	const { file, parts } = write({ kind, lang, version, words, meanings, shared: beside });
	// Too large: again with fewer of the common words.
	if (kind === 'core' && file.length > job.bytes && words.length > 500) return make(dir, { ...job, most: Math.max(500, Math.floor(((words.length * job.bytes) / file.length) * 0.96)) });

	// Everything back again.
	const pack = await Pack.open(new Uint8Array(file));
	if (words) {
		const others = beside.map((s) => {
			const ids = [...s.places.keys()];
			return { n: ids.length, id: (i) => ids[i] };
		});
		const w = new Words(pack, others);
		words.forEach((x, n) => {
			const got = w.word(n);
			same('word', got.id, x.id);
			same(x.id, got.j, plainly(x.j));
			same(`${x.id}, how common`, w.pops[n], x.pop);
			same(`${x.id}, its place`, w.find(x.id.slice(3)), n);
		});
		const keys = words.flatMap((x, n) => x.keys.map(([k, wt]) => [k, n, wt])).sort((a, b) => byLetter(a[0], b[0]) || a[1] - b[1]);
		let i = 0;
		w.starting('', (at, wt) => {
			same('search key', `${w.key} ${w.rank.at(at)} ${wt}`, keys[i++].join(' '));
		});
		same('search keys', i, keys.length);
	}
	const ms = new Meanings(pack);
	const lists = index(meanings.map((m) => m.text)).lists;
	same('words of the wordings', ms.m.terms, lists.size);
	for (const [w, l] of lists) {
		const got = [];
		ms.having(w, false, (i, n) => got.push([i, n]));
		same(w, JSON.stringify(got), JSON.stringify(l));
	}
	meanings.forEach((m, i) => {
		same('meaning', ms.id(i), m.id);
		same(`${m.id}, its place`, ms.find(m.id), i);
		same(m.id, ms.json(i), plainly(m.j));
		same(`${m.id}, its words`, ms.words(i), m.q ? plainly(m.q) : '');
	});
	writeFileSync(out, file);
	return { kind, lang, version, bytes: file.length, sha256: createHash('sha256').update(file).digest('hex'), entries: words?.length, meanings: meanings.length, needs: beside.map((s) => ({ file: s.file, key: s.key })), parts };
}

// (By its name: the same folder can be written in more than one way, as on Windows or through a link.)
if (isMainThread && basename(process.argv[1] ?? '') === 'pack.mjs') {
	const dir = process.argv[2];
	const job = JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8'));
	const { shared } = await meaningsOf(dir);
	const jobs = [
		...job.langs.flatMap(({ lang, version }) => [
			{ kind: 'words', lang, version, out: join(dir, `${lang}-words.pack`) },
			{ kind: 'core', lang, version, bytes: job.core, out: join(dir, `${lang}-core.pack`) }
		]),
		...shared.map((s) => ({ kind: 'shared', lang: s.file, version: s.key, out: join(dir, `${s.file}-shared.pack`) }))
	];
	// The largest first, side by side: as many as the computer has room for.
	const at = [...jobs].sort((a, b) => (a.kind === 'words' ? 0 : a.kind === 'shared' ? 1 : 2) - (b.kind === 'words' ? 0 : b.kind === 'shared' ? 1 : 2));
	const side = Math.max(1, Math.min(availableParallelism(), Math.floor(totalmem() / 3e9)));
	const done = [];
	// A few words are packed before a helper would have started.
	if (statSync(join(dir, 'meanings.jsonl')).size < 1e6) while (at.length) done.push(await make(dir, at.shift()));
	await Promise.all(
		Array.from({ length: side }, async () => {
			for (let j; (j = at.shift()); )
				done.push(
					await new Promise((ok, no) => {
						const w = new Worker(new URL(import.meta.url), { workerData: { dir, job: j }, resourceLimits: { maxOldGenerationSizeMb: 6000 } });
						w.once('message', ok);
						w.once('error', no);
						w.once('exit', (c) => c && no(new Error(`packing stopped (${c})`)));
					})
				);
		})
	);
	writeFileSync(join(dir, 'done.json'), JSON.stringify(done.sort((a, b) => jobs.findIndex((j) => j.kind === a.kind && j.lang === a.lang) - jobs.findIndex((j) => j.kind === b.kind && j.lang === b.lang)), null, 1));
} else if (!isMainThread) parentPort.postMessage(await make(workerData.dir, workerData.job));
