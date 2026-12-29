/**
 * The words of the app in files a tenth the size of databases: how they are laid out, and their reading.
 *
 * pipeline/wordpipe/pack.mjs writes them, and the browser's worker (engine.ts) reads them; both use this
 * file, so it is plain JavaScript. A file stays packed in memory, and a word is unpacked when it is asked
 * for, in a few millionths of a second.
 *
 * - Writing is cut into phrases that come up often ("a small ", "of or relating to "), each written as a
 *   few bits: the more frequent, the fewer, and going by what came before (`Table`).
 * - What records have in common (which facts a word has, in which order) is a phrase too, with holes in
 *   it: a template. What fills a hole is read next: a text, a list, a meaning's id, or another template.
 * - A record comes back as the very JSON it was made from. The writer reads every one back to check.
 *
 * Three kinds of files: a language's words with the meanings only they have ("words"), meanings that words
 * of several languages have ("shared", in one file for each of those languages, but the largest), and a language's
 * most common words with all their meanings ("core"), which needs no other file.
 *
 * @typedef {{ n: number, c: number, s: [number, number], l: [number, number], k: [number, number] }} TableAt
 * @typedef {{ t: number, f: string }} Hole
 * @typedef {{ kind: 'words' | 'shared' | 'core', lang: string, version: string, tables: TableAt[], holes: Hole[], at: Record<string, [number, number]>, w?: WordsAt, m?: MeaningsAt, shared?: { file: string, size: number, n: number }[] }} Head
 * @typedef {{ n: number, rows: number, fold: [string, string][], odd: [string, number][], lemma: number, head: number, drop: number, tail: number, row: number }} WordsAt
 * @typedef {{ n: number, names: Record<string, string>, rec: number, eq: number, terms: number }} MeaningsAt
 */

export const MAGIC = 0x57_44_53_31; // "WDS1"
/** Records between two places that can be gone to at once. */
export const STEP = 16;
/** The same for words, whose records are longer. */
export const NEAR = 4;
/** Search keys between two places that can be gone to at once. */
export const ROWS = 64;
/** Words of the meanings' wordings between two places that can be gone to at once. */
export const TERMS = 8;
/** Letters with a meaning of their own here: from HOLE on, a hole in a template; from CUT on, how much of the word before is left out. */
export const HOLE = 0xe000;
export const CUT = 0xe100;
/** In a word's vowel marks: the next letter of the word itself. */
export const LETTER = '\ue0ff';
export const SPLIT = '\u0001';

/** How many bits hold a number up to `n` - 1. @param {number} n */
export const bitsFor = (n) => (n <= 1 ? 0 : 32 - Math.clz32(n - 1));

/** Bits, read one after the other. */
export class Bits {
	/** @param {Uint8Array} b */
	constructor(b) {
		this.b = b;
		this.at = 0;
	}
	/** The next 24 bits, without going on. */
	peek() {
		const { b, at } = this;
		const i = at >>> 3;
		return (((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) << (at & 7)) >>> 8;
	}
	/** @param {number} n up to 24 */
	take(n) {
		if (!n) return 0;
		const v = this.peek() >>> (24 - n);
		this.at += n;
		return v;
	}
}

const QUICK = 10;
/** Phrases and their codes: for each of a few situations (what the phrase before was like), how long each one's code is. */
export class Table {
	/** @param {string} text the phrases, one after the other with SPLIT between them @param {number} n how many @param {Uint8Array} lengths @param {Uint8Array} next the situation after each phrase @param {number} contexts */
	constructor(text, n, lengths, next, contexts) {
		this.all = text;
		this.n = n;
		/** Where each phrase begins, and one more. */
		this.at = new Int32Array(n + 1);
		let i = 0;
		for (let p = text.indexOf(SPLIT); p >= 0; p = text.indexOf(SPLIT, p + 1)) this.at[++i] = p + 1;
		this.at[++i] = text.length + 1;
		if (i !== n) throw new Error('unreadable word file');
		/** @type {string[]} */
		this.cut = [];
		this.next = next;
		this.lengths = lengths;
		/** @type {({ quick: Uint32Array, first: Int32Array, order: Int32Array } | null)[]} */
		this.codes = new Array(contexts).fill(null);
		/** @type {(Piece[] | null)[]} */
		this.pieces = [];
	}
	/** @param {number} s */
	word(s) {
		return (this.cut[s] ??= this.all.slice(this.at[s], this.at[s + 1] - 1));
	}
	/** The codes of a situation: as canonical Huffman codes, their lengths say it all. @param {number} c */
	ready(c) {
		const { n } = this;
		const len = this.lengths.subarray(c * n, (c + 1) * n);
		const count = new Int32Array(26);
		for (let i = 0; i < n; i++) count[len[i]]++;
		count[0] = 0;
		const start = new Int32Array(27);
		for (let l = 1; l <= 25; l++) start[l + 1] = start[l] + count[l];
		const order = new Int32Array(start[26]);
		const at = start.slice();
		for (let i = 0; i < n; i++) if (len[i]) order[at[len[i]]++] = i;
		// first[l]: the smallest 24 bits of a code longer than l; codes of length l start at `base[l]`.
		const quick = new Uint32Array(1 << QUICK);
		const first = new Int32Array(75);
		let code = 0;
		for (let l = 1; l <= 24; l++) {
			first[l] = code << (24 - l);
			first[25 + l] = start[l];
			if (l <= QUICK) for (let j = 0; j < count[l]; j++) quick.fill((order[start[l] + j] << 5) | l, (code + j) << (QUICK - l), (code + j + 1) << (QUICK - l));
			code = (code + count[l]) << 1;
			first[50 + l] = count[l];
		}
		return (this.codes[c] = { quick, first, order });
	}
	/** The next phrase's number. @param {Bits} bits @param {number} c the situation */
	read(bits, c) {
		const { quick, first, order } = this.codes[c] ?? this.ready(c);
		const v = bits.peek();
		const q = quick[v >>> (24 - QUICK)];
		if (q) {
			bits.at += q & 31;
			return q >>> 5;
		}
		for (let l = 1; l <= 24; l++) {
			if (!first[50 + l]) continue;
			const j = (v - first[l]) >>> (24 - l);
			if (v >= first[l] && j < first[50 + l]) {
				bits.at += l;
				return order[first[25 + l] + j];
			}
		}
		throw new Error('unreadable word file');
	}
	/** A text: phrases up to the end sign, which is number 0. @param {Bits} bits */
	text(bits) {
		const { next } = this;
		let out = '';
		for (let c = 0; ; ) {
			const s = this.read(bits, c);
			if (!s) return out;
			out += this.word(s);
			c = next[s];
		}
	}
	/** Passes over a text. @param {Bits} bits */
	skip(bits) {
		for (let c = 0, s = 0; (s = this.read(bits, c)); ) c = this.next[s];
	}
	/** A template in pieces: what stands between the holes, and which hole comes after each. @param {number} s */
	template(s) {
		const got = this.pieces[s];
		if (got) return got;
		/** @type {Piece[]} */
		const out = [];
		const text = this.word(s);
		let from = 0;
		for (let i = 0; i < text.length; i++) {
			const h = text.charCodeAt(i) - HOLE;
			if (h < 0 || h >= 0xff) continue;
			out.push({ text: text.slice(from, i), hole: h });
			from = i + 1;
		}
		out.push({ text: text.slice(from), hole: -1 });
		return (this.pieces[s] = out);
	}
}
/** @typedef {{ text: string, hole: number }} Piece */

/* ---- What a hole's text stands for ---- */

/** A word with its vowel marks, from the marks alone. @param {string} marks @param {string} word */
export function withMarks(marks, word) {
	let out = '';
	let i = 0;
	for (const c of marks) out += c === LETTER ? word[i++] : c;
	return out + word.slice(i);
}
/** The marks alone, where the rest is the word itself. @param {string} text @param {string} word */
export function marksOf(text, word) {
	let out = '';
	let i = 0;
	let end = 0;
	for (const c of text) {
		if (i < word.length && c === word[i]) {
			out += LETTER;
			i++;
		} else {
			out += c;
			end = out.length;
		}
	}
	return i === word.length ? out.slice(0, end) : null;
}

/** A list of forms, each from the one before (the first from the word): how many letters at its end go, and what comes instead. @param {string} text @param {string} word */
export function formsOf(text, word) {
	/** @type {string[]} */
	const out = [];
	let last = word;
	let i = 0;
	while (i < text.length) {
		const cut = text.charCodeAt(i) - CUT;
		let j = i + 1;
		while (j < text.length && !(text.charCodeAt(j) >= CUT && text.charCodeAt(j) < 0xf000)) j++;
		last = last.slice(0, Math.max(0, last.length - cut)) + text.slice(i + 1, j);
		out.push(last);
		i = j;
	}
	return out;
}
/** @param {string[]} forms @param {string} word */
export function formsText(forms, word) {
	let out = '';
	let last = word;
	for (const f of forms) {
		let same = 0;
		while (same < f.length && same < last.length && f[same] === last[same]) same++;
		// A pair of surrogates stays whole.
		if (same && (f.charCodeAt(same - 1) & 0xfc00) === 0xd800) same--;
		if (last.length - same > 0xeff) same = 0;
		out += String.fromCharCode(CUT + Math.min(0xeff, last.length - same)) + f.slice(same);
		last = f;
	}
	return out;
}

/**
 * The word from its search key. Where both are as long: letters put in place of the key's, each with where it
 * goes, counted from the end or the start. Otherwise from the start on: how many letters stay, and then a
 * space, another letter that comes in, or one in place of the key's. @param {string} patch @param {string} key
 */
export function lemmaFrom(patch, key) {
	if (!patch) return key;
	const kind = patch.charCodeAt(0) - CUT;
	if (kind === 0x500) return patch.slice(1);
	const p = [...patch];
	if (kind < 0x200) {
		const out = [...key];
		for (let i = 0; i < p.length; i += 2) {
			const at = p[i].charCodeAt(0) - CUT;
			out[at < 0x100 ? out.length - 1 - at : at - 0x100] = p[i + 1];
		}
		return out.join('');
	}
	const from = [...key];
	let out = '';
	let at = 0;
	for (let i = 0; i < p.length; i++) {
		const op = p[i].charCodeAt(0) - CUT;
		const to = at + (op & 0xff);
		out += from.slice(at, to).join('');
		at = to;
		if (op >= 0x400) at++;
		out += op >= 0x300 && op < 0x400 ? ' ' : p[++i];
	}
	return out + from.slice(at).join('');
}
/** @param {string} lemma @param {string} key */
export function lemmaPatch(lemma, key) {
	const a = [...lemma];
	const b = [...key];
	const code = (/** @type {number} */ n) => String.fromCharCode(CUT + n);
	const whole = code(0x500) + lemma;
	let out = '';
	if (a.length === b.length) {
		if (a.length > 0xff) return whole;
		a.forEach((c, i) => {
			if (c === b[i]) return;
			const end = a.length - 1 - i;
			out += code(end < i ? end : 0x100 + i) + c;
		});
		return out;
	}
	// What is no letter of a word comes in; the others are in the key's place.
	let [i, since] = [0, 0];
	for (const c of a) {
		if (c === b[i]) i++, since++;
		else if (since > 0xff) return whole;
		else if (/[\p{L}\p{N}]/u.test(c)) (out += code(0x400 + since) + c), i++, (since = 0);
		else (out += c === ' ' ? code(0x300 + since) : code(0x200 + since) + c), (since = 0);
	}
	return i === b.length && lemmaFrom(out, key) === lemma ? out : whole;
}

/** The order of the letters' numbers, as the word data is sorted. @param {string} a @param {string} b */
export function byLetter(a, b) {
	const n = Math.min(a.length, b.length);
	for (let i = 0; i < n; i++) {
		const [x, y] = [a.charCodeAt(i), b.charCodeAt(i)];
		if (x === y) continue;
		// Two halves of a letter beyond the first 65,536 stand for a larger number than any other.
		const [p, q] = [(x & 0xf800) === 0xd800, (y & 0xf800) === 0xd800];
		return p === q ? x - y : p ? 1 : -1;
	}
	return a.length - b.length;
}

/* ---- Wordings as the search compares them ---- */

/** The marks on a letter that the search leaves out, and letters it takes for another. */
const MARKS = '\\u0300-\\u0304\\u0306-\\u030c\\u030f\\u0311\\u031b\\u0323-\\u0328\\u032d\\u032e\\u0330\\u0331';
const OTHER_MARK = new RegExp(`(?![${MARKS}])[\\u0300-\\u036f]`);
const ALL_MARKS = new RegExp(`[${MARKS}]`, 'g');
/** @type {Map<string, string>} */
const folded = new Map([...'ςσϐβϑθϕφϖπϰκϱρϵεµμſsǡǡǣǣǯǯǽǽǿǿ'.matchAll(/(.)(.)/gu)].map((m) => [m[1], m[2]]));
/** @param {string} c */
function fold(c) {
	let f = folded.get(c);
	if (f === undefined) {
		if (c >= '\u0300' && c <= '\u036f') f = OTHER_MARK.test(c) ? ' ' : '';
		else if (/\p{Script=Latin}/u.test(c)) f = c.normalize('NFD').replace(ALL_MARKS, '');
		else f = /[\p{L}\p{N}\p{Co}]/u.test(c) ? c : ' ';
		folded.set(c, f);
	}
	return f;
}
/** The words of a text as the search compares them: in small letters without their marks. @param {string} text @returns {string[]} */
export const wordsIn = (text) =>
	text
		.toLowerCase()
		.replace(/[^\x00-\x7f]/gu, fold)
		.split(/[^a-z0-9\x80-\u{10ffff}]+/u)
		.filter(Boolean);

/** How many bits a gap between two of `n` places takes at least, when `k` of them are meant (Rice codes). @param {number} n @param {number} k */
export const gapBits = (n, k) => Math.max(0, Math.floor(Math.log2((0.69 * n) / k)));

/** @param {Uint8Array} zipped */
async function unzip(zipped) {
	const stream = new Response(/** @type {BodyInit} */ (/** @type {unknown} */ (zipped))).body;
	if (!stream) throw new Error('empty word file');
	return new Uint8Array(await new Response(stream.pipeThrough(/** @type {any} */ (new DecompressionStream('gzip')))).arrayBuffer());
}

/** Whether a file is a whole word file, by its first bytes and its size. @param {Uint8Array} b @param {number} [size] */
export function whole(b, size = b.length) {
	if (b.length < 16) return false;
	const v = new DataView(b.buffer, b.byteOffset, 16);
	return v.getUint32(0) === MAGIC && v.getUint32(4) === size;
}

/** An open word file. */
export class Pack {
	/** @param {Uint8Array} bytes @returns {Promise<Pack>} */
	static async open(bytes) {
		if (!whole(bytes)) throw new Error('not a whole word file');
		const v = new DataView(bytes.buffer, bytes.byteOffset, 16);
		const size = v.getUint32(8);
		return new Pack(bytes, await unzip(bytes.subarray(16, 16 + size)), 16 + size);
	}
	/** @param {Uint8Array} bytes @param {Uint8Array} dict @param {number} body */
	constructor(bytes, dict, body) {
		const view = new DataView(dict.buffer, dict.byteOffset, dict.length);
		const json = view.getUint32(0);
		/** @type {Head} */
		this.head = JSON.parse(new TextDecoder().decode(dict.subarray(4, 4 + json)));
		this.dict = dict.subarray(4 + json);
		this.bytes = bytes;
		this.body = body;
		/** @type {(Table | null)[]} */
		this.tables = this.head.tables.map(() => null);
	}
	/** @param {number} i */
	table(i) {
		const got = this.tables[i];
		if (got) return got;
		const { n, c, s, l, k } = this.head.tables[i];
		const text = new TextDecoder().decode(this.dict.subarray(s[0], s[0] + s[1]));
		return (this.tables[i] = new Table(text, n, this.dict.subarray(l[0], l[0] + l[1]), this.dict.subarray(k[0], k[0] + k[1]), c));
	}
	/** One of the file's parts. @param {string} name */
	part(name) {
		const [at, n] = this.head.at[name];
		return this.bytes.subarray(this.body + at, this.body + at + n);
	}
	/** A part kept in the packed front: small numbers in a row. @param {string} name */
	list(name) {
		const [at, n] = this.head.at[name];
		return this.dict.subarray(at, at + n);
	}
}

/** Whole numbers of four bytes, wherever they start. @param {Uint8Array} b */
export function numbers(b) {
	const v = new DataView(b.buffer, b.byteOffset, b.length);
	const out = new Uint32Array(b.length >>> 2);
	for (let i = 0; i < out.length; i++) out[i] = v.getUint32(i * 4, true);
	return out;
}

/** Pairs of numbers, one below 2^30 and one below 2^18, in six bytes. */
export class Stops {
	/** @param {Uint8Array} b */
	constructor(b) {
		this.b = b;
		this.n = (b.length / 6) | 0;
	}
	/** @param {number} i */
	at(i) {
		const { b } = this;
		i *= 6;
		return b[i] * 0x400000 + ((b[i + 1] << 14) | (b[i + 2] << 6) | (b[i + 3] >>> 2));
	}
	/** @param {number} i */
	and(i) {
		const { b } = this;
		i *= 6;
		return ((b[i + 3] & 3) << 16) | (b[i + 4] << 8) | b[i + 5];
	}
}

/** Fills templates: the text a record was made from. */
export class Filler {
	/** @param {Pack} pack @param {(bits: Bits, raw: number) => string} [ref] the id a meaning's place stands for */
	constructor(pack, ref) {
		this.pack = pack;
		this.holes = pack.head.holes;
		this.ref = ref;
		/** The word that marks are read by, and with its marks, for its forms. */
		this.word = '';
		this.said = '';
		/** The last wording of a meaning. */
		this.last = '';
		/** While a record is passed over, nothing is put together. */
		this.quiet = false;
		/** Situations of the lists, which go on from one item to the next. */
		this.state = new Uint8Array(pack.head.tables.length);
	}
	/** One template and all it holds. @param {Bits} bits @param {number} table @returns {string} */
	one(bits, table) {
		const t = this.pack.table(table);
		const s = t.read(bits, this.state[table]);
		this.state[table] = t.next[s];
		return this.fill(bits, t, s);
	}
	/** @param {Bits} bits @param {Table} t @param {number} s @returns {string} */
	fill(bits, t, s) {
		let out = '';
		for (const { text, hole } of t.template(s)) {
			out += text;
			if (hole >= 0) out += this.hole(bits, this.holes[hole]);
		}
		return out;
	}
	/** @param {Bits} bits @param {Hole} h @returns {string} */
	hole(bits, h) {
		switch (h.f) {
			case 'one':
				return this.one(bits, h.t);
			case 'list': {
				const t = this.pack.table(h.t);
				let out = '';
				this.state[h.t] = 0;
				for (let first = true; ; first = false) {
					const s = t.read(bits, this.state[h.t]);
					if (!s) return out;
					this.state[h.t] = t.next[s];
					if (!first) out += ',';
					out += this.fill(bits, t, s);
				}
			}
			case 'ref':
				return /** @type {NonNullable<Filler['ref']>} */ (this.ref)(bits, h.t);
			case 'again':
				return this.last;
			case 'word':
				this.said = '';
				return (this.word = this.pack.table(h.t).text(bits));
			case 'marks':
				return (this.said = withMarks(this.pack.table(h.t).text(bits), this.word));
			case 'forms':
				return `"${formsOf(this.pack.table(h.t).text(bits), this.said || this.word).join('","')}"`;
			case 'gloss':
				return (this.last = this.pack.table(h.t).text(bits));
			default:
				return this.pack.table(h.t).text(bits);
		}
	}
	/** Goes past one template and all it holds. @param {Bits} bits @param {number} table */
	pass(bits, table) {
		const t = this.pack.table(table);
		const s = t.read(bits, this.state[table]);
		this.state[table] = t.next[s];
		this.over(bits, t, s);
	}
	/** @param {Bits} bits @param {Table} t @param {number} s */
	over(bits, t, s) {
		for (const { hole } of t.template(s)) {
			if (hole < 0) return;
			const h = this.holes[hole];
			if (h.f === 'one') this.pass(bits, h.t);
			else if (h.f === 'list') {
				const l = this.pack.table(h.t);
				this.state[h.t] = 0;
				for (let x; (x = l.read(bits, this.state[h.t])); ) {
					this.state[h.t] = l.next[x];
					this.over(bits, l, x);
				}
			} else if (h.f === 'ref') {
				this.quiet = true;
				/** @type {NonNullable<Filler['ref']>} */ (this.ref)(bits, h.t);
				this.quiet = false;
			} else if (h.f !== 'again') this.pack.table(h.t).skip(bits);
		}
	}
}

/** Between a record's two halves. */
export const HALF = '\u0002';

/** Small numbers packed side by side. */
class Packed {
	/** @param {Uint8Array} b @param {number} bits */
	constructor(b, bits) {
		this.bits = new Bits(b);
		this.n = bits;
	}
	/** @param {number} i */
	at(i) {
		this.bits.at = i * this.n;
		return this.bits.take(this.n);
	}
}

/** Meanings in a file: the ones only a language's own words have, or the ones several languages share. */
export class Meanings {
	/** @param {Pack} pack */
	constructor(pack) {
		this.pack = pack;
		const m = /** @type {MeaningsAt} */ (pack.head.m);
		this.m = m;
		this.n = m.n;
		this.ids = pack.part('ids');
		this.filler = new Filler(pack);
		this.said = new Bits(pack.part('said'));
		this.saidAt = numbers(pack.part('saidAt'));
		this.eq = new Bits(pack.part('eq'));
		this.eqAt = numbers(pack.part('eqAt'));
		/** @type {Int32Array | null} */
		this.slots = null;
		/** @type {Map<string, number>} */
		this.named = new Map(Object.entries(m.names).map(([i, id]) => [id, +i]));
	}
	/** @param {number} i */
	number(i) {
		const { ids } = this;
		const at = i * 6;
		return ((ids[at] << 16) | (ids[at + 1] << 8) | ids[at + 2]) * 0x1000000 + ((ids[at + 3] << 16) | (ids[at + 4] << 8) | ids[at + 5]);
	}
	/** @param {number} i */
	id(i) {
		return this.m.names[i] ?? `wk_${this.number(i).toString(16).padStart(12, '0')}`;
	}
	/** Where a meaning is, or -1. @param {string} id */
	find(id) {
		if (!/^wk_[0-9a-f]{12}$/.test(id)) return this.named.get(id) ?? -1;
		let slots = this.slots;
		if (!slots) {
			slots = this.slots = new Int32Array(1 << (bitsFor(this.n + 1) + 1)).fill(-1);
			const mask = slots.length - 1;
			for (let i = 0; i < this.n; i++) {
				if (this.m.names[i] !== undefined) continue;
				let s = this.number(i) & mask;
				while (slots[s] >= 0) s = (s + 1) & mask;
				slots[s] = i;
			}
		}
		const n = parseInt(id.slice(3), 16);
		const mask = slots.length - 1;
		for (let s = n & mask; slots[s] >= 0; s = (s + 1) & mask) if (this.number(slots[s]) === n) return slots[s];
		return -1;
	}
	/** @param {Bits} bits @param {Uint32Array} at @param {number} i @param {number} table */
	goTo(bits, at, i, table) {
		bits.at = at[(i / STEP) | 0];
		for (let k = i % STEP; k; k--) {
			this.filler.state.fill(0);
			this.filler.pass(bits, table);
		}
		this.filler.state.fill(0);
	}
	/** What a meaning says, as it was packed. @param {number} i */
	json(i) {
		this.goTo(this.said, this.saidAt, i, this.m.rec);
		return this.filler.one(this.said, this.m.rec);
	}
	/** The words that have it, best first; empty where the list isn't kept. @param {number} i */
	words(i) {
		this.goTo(this.eq, this.eqAt, i, this.m.eq);
		return this.filler.one(this.eq, this.m.eq);
	}
	/** The words the meanings' wordings have, in the order of their letters. */
	get terms() {
		if (this._terms) return this._terms;
		const text = new TextDecoder().decode(this.pack.list('terms'));
		const at = new Int32Array(this.m.terms + 1);
		let i = 0;
		for (let p = text.indexOf(SPLIT); p >= 0; p = text.indexOf(SPLIT, p + 1)) at[++i] = p + 1;
		at[this.m.terms] = text.length + 1;
		return (this._terms = { text, at, post: new Bits(this.pack.part('post')), postAt: numbers(this.pack.part('postAt')), size: this.pack.list('size') });
	}
	/** @param {number} t */
	term(t) {
		const { text, at } = this.terms;
		return text.slice(at[t], at[t + 1] - 1);
	}
	/** Reads one list of meanings, and tells how often each has the word. @param {Bits} bits @param {((i: number, times: number) => void) | null} tell */
	postings(bits, tell) {
		const k = gamma(bits);
		const low = gapBits(this.n, k);
		const once = bits.take(1);
		for (let j = 0, i = -1; j < k; j++) {
			let high = 0;
			while (bits.take(1)) high++;
			i += (high << low) + bits.take(low) + 1;
			const times = once || !bits.take(1) ? 1 : gamma(bits) + 1;
			if (tell) tell(i, times);
		}
	}
	/** The meanings that have a word, or with `open` one that starts so. @param {string} word @param {boolean} open @param {(i: number, times: number) => void} tell */
	having(word, open, tell) {
		const { post, postAt } = this.terms;
		let [a, z] = [0, this.m.terms];
		while (a < z) {
			const m = (a + z) >> 1;
			if (byLetter(this.term(m), word) < 0) a = m + 1;
			else z = m;
		}
		for (let t = a, there = false; t < this.m.terms; t++) {
			const x = this.term(t);
			if (open ? !x.startsWith(word) : x !== word) return;
			if (!there) {
				post.at = postAt[(t / TERMS) | 0];
				for (let k = t % TERMS; k; k--) this.postings(post, null);
				there = true;
			}
			this.postings(post, tell);
			if (!open) return;
		}
	}
}
/** A whole number from 1 on, the smaller the shorter (Elias gamma). @param {Bits} bits */
function gamma(bits) {
	let n = 0;
	while (!bits.take(1)) if (++n > 24) throw new Error('unreadable word file');
	return (1 << n) | bits.take(n);
}

/** A language's words: in a file with the meanings only they have, beside the files of shared ones; or the common words' own file. */
export class Words {
	/** @param {Pack} pack @param {Meanings[]} [shared] */
	constructor(pack, shared = []) {
		this.pack = pack;
		const w = /** @type {WordsAt} */ (pack.head.w);
		this.w = w;
		this.n = w.n;
		this.lang = pack.head.lang;
		/** What a letter is in the search keys, and the words whose own key is another than that gives. */
		this.fold = new Map(w.fold);
		this.odd = new Map(w.odd);
		this.own = new Meanings(pack);
		this.places = [this.own, ...shared];
		this.rec = new Bits(pack.part('rec'));
		this.recAt = new Stops(pack.part('recAt'));
		this.rank = new Packed(pack.part('rank'), bitsFor(w.n));
		this.rows = new Bits(pack.part('rows'));
		this.rowAt = new Stops(pack.part('rowAt'));
		this.seen = 0;
		/** @type {Filler} */
		this.filler = new Filler(pack, (bits, table) => this.meaning(bits, table));
		/** @type {string[]} */
		this.heads = [];
		/** The key of the row that is being read. */
		this.letters = new Uint16Array(4096);
		this.size = 0;
	}
	/** How common each word is, the most common first. */
	get pops() {
		if (this._pops) return this._pops;
		const b = this.pack.list('pop');
		const out = new Int32Array(this.n);
		let v = 0;
		let at = 0;
		for (let i = 0; i < out.length; i++) {
			let d = 0;
			let shift = 0;
			let x;
			do {
				x = b[at++];
				d += (x & 127) * 2 ** shift;
				shift += 7;
			} while (x & 128);
			v = i ? v - d : d - 0x100000;
			out[i] = v;
		}
		return (this._pops = out);
	}
	/** The language's meanings in the order its words bring them up: which file each is in, and where there. */
	get uses() {
		if (this._uses) return this._uses;
		const total = this.places.reduce((a, _, i) => a + (i ? /** @type {NonNullable<Head['shared']>} */ (this.pack.head.shared)[i - 1].n : this.own.n), 0);
		const place = new Uint8Array(total);
		const at = new Int32Array(total);
		/** For each file, each meaning's turn, or -1 where the language has no word for it. */
		const turn = this.places.map((p) => new Int32Array(p.n).fill(-1));
		const bits = bitsFor(total);
		this.places.forEach((p, k) => {
			if (!k) return;
			const has = this.pack.part(`has${k}`);
			const nth = new Packed(this.pack.part(`turn${k}`), bits);
			for (let i = 0, j = 0; i < p.n; i++) {
				if (!((has[i >>> 3] >>> (i & 7)) & 1)) continue;
				const t = nth.at(j++);
				place[t] = k;
				at[t] = i;
				turn[k][i] = t;
			}
		});
		for (let t = 0, i = 0; t < total; t++) {
			if (place[t]) continue;
			at[t] = i;
			turn[0][i++] = t;
		}
		return (this._uses = { total, place, at, turn, bits });
	}
	/** The id in a meaning's place: of one that comes up for the first time, the next in turn. @param {Bits} bits @param {number} table @returns {string} */
	meaning(bits, table) {
		const { place, at, bits: size } = this.uses;
		const t = this.pack.table(table);
		const s = t.read(bits, this.filler.state[table]);
		this.filler.state[table] = t.next[s];
		const turn = s === 1 ? this.seen++ : bits.take(size);
		return this.filler.quiet ? '' : this.places[place[turn]].id(at[turn]);
	}
	/** Goes to a word's record. @param {number} n */
	goTo(n) {
		const { w, rec, filler } = this;
		const k = (n / NEAR) | 0;
		rec.at = this.recAt.at(k);
		this.seen = this.recAt.and(k);
		for (let i = n % NEAR; i; i--) {
			this.pack.table(w.lemma).skip(rec);
			filler.state.fill(0);
			filler.pass(rec, w.head);
		}
		filler.state.fill(0);
	}
	/** A word by its place in the order of how common words are. @param {number} n @param {string} [key] its own search key @returns {{ id: string, j: string }} */
	word(n, key = this.keyOf(n)) {
		this.goTo(n);
		const lemma = lemmaFrom(this.pack.table(this.w.lemma).text(this.rec), key);
		this.filler.word = lemma;
		this.filler.said = '';
		return { id: `${this.lang}:${lemma}`, j: this.filler.one(this.rec, this.w.head) };
	}
	/** Only the word itself. @param {number} n @param {string} key */
	lemma(n, key) {
		this.goTo(n);
		return lemmaFrom(this.pack.table(this.w.lemma).text(this.rec), key);
	}
	/** A word's place, or -1. @param {string} lemma */
	find(lemma) {
		const odd = this.odd.get(lemma);
		if (odd !== undefined) return odd;
		let key = '';
		for (const c of lemma) key += this.fold.get(c) ?? c;
		let found = -1;
		this.starting(key, (i, _w, first) => {
			if (this.size > key.length) return true;
			const n = first ? this.rank.at(i) : 0;
			if (!first || this.lemma(n, key) !== lemma) return false;
			found = n;
			return true;
		});
		return found;
	}
	/** What each kind of row says: whether the key is the word's own, its weight, and how far the word is from the last one whose own key came. */
	get kinds() {
		if (this._kinds) return this._kinds;
		const [cuts, rows] = [this.pack.table(this.w.drop), this.pack.table(this.w.row)];
		const drop = Int16Array.from({ length: cuts.n }, (_, i) => +cuts.word(i));
		const [first, weight, by] = [new Uint8Array(rows.n), new Int8Array(rows.n), new Int8Array(rows.n)];
		for (let i = 0; i < rows.n; i++) {
			const m = /^(P?)(\d+)(?::(-?\d+|x))?$/.exec(rows.word(i));
			first[i] = !m || m[1] ? 1 : 0;
			weight[i] = m ? +m[2] : -1;
			by[i] = m?.[3] === undefined ? 0 : m[3] === 'x' ? 127 : +m[3];
		}
		return (this._kinds = { drop, first, weight, by });
	}
	/** The key of the row that is being read. */
	get key() {
		return String.fromCharCode.apply(null, /** @type {number[]} */ (/** @type {unknown} */ (this.letters.subarray(0, this.size))));
	}
	/** How the key being read stands to `q`: 0 where it starts with it, otherwise before (-1) or after (1). @param {string} q */
	against(q) {
		const { letters, size } = this;
		for (let i = 0; i < q.length; i++) {
			if (i === size) return -1;
			const [x, y] = [letters[i], q.charCodeAt(i)];
			if (x === y) continue;
			// As byLetter has it.
			const [a, b] = [(x & 0xf800) === 0xd800, (y & 0xf800) === 0xd800];
			return a === b ? (x < y ? -1 : 1) : a ? 1 : -1;
		}
		return 0;
	}
	/**
	 * Reads rows from stretch `b` on, and tells those whose key starts with `q`, until one is past them or `tell` says true:
	 * the word's place in the order of the own keys, the key's weight, and whether it is the word's own key. The key itself is in `key`.
	 * @param {number} b @param {string} q @param {(i: number, w: number, first: boolean) => boolean | void} tell
	 */
	read(b, q, tell) {
		const { rows, rowAt, w } = this;
		const { drop, first, weight, by } = this.kinds;
		const [cuts, tails, kinds] = [this.pack.table(w.drop), this.pack.table(w.tail), this.pack.table(w.row)];
		const far = bitsFor(this.n);
		const { all, at: from, next } = tails;
		let { letters } = this;
		let inside = !q;
		for (; b < rowAt.n; b++) {
			let at = rowAt.at(b);
			let i = rowAt.and(b) - 1;
			let size = 0;
			let [c, k] = [0, 0];
			for (let r = Math.min(ROWS, w.rows - b * ROWS); r; r--) {
				rows.at = at;
				const x = cuts.read(rows, c);
				c = cuts.next[x];
				size -= drop[x];
				if (size < q.length) inside = !q;
				for (let t = 0, s = 0; (s = tails.read(rows, t)); t = next[s]) {
					const end = from[s + 1] - 1;
					if (size + end - from[s] > letters.length) {
						const more = new Uint16Array(letters.length * 2 + end - from[s]);
						more.set(letters);
						this.letters = letters = more;
					}
					for (let p = from[s]; p < end; p++) letters[size++] = all.charCodeAt(p);
				}
				this.size = size;
				const s = kinds.read(rows, k);
				k = kinds.next[s];
				let j = i;
				if (first[s]) j = ++i;
				else if (by[s] === 127) j = rows.take(far);
				else j += by[s];
				at = rows.at;
				if (!inside) {
					const is = this.against(q);
					if (is < 0) continue;
					if (is > 0) return;
					inside = true;
				}
				if (weight[s] >= 0 && tell(j, weight[s], first[s] === 1)) return;
			}
		}
	}
	/** The first key of a stretch of rows. @param {number} b */
	headKey(b) {
		if (this.heads[b] === undefined) this.read(b, '', () => ((this.heads[b] = this.key), true));
		return this.heads[b];
	}
	/** Every row whose key starts with `q`, in the order of the keys and then of how common the words are, until `tell` says true. @param {string} q @param {(i: number, w: number, first: boolean) => boolean | void} tell */
	starting(q, tell) {
		// The last stretch that starts before `q`: rows with that very key may begin in it.
		let [a, z] = [0, this.rowAt.n - 1];
		while (q && a < z) {
			const m = (a + z + 1) >> 1;
			if (byLetter(this.headKey(m), q) < 0) a = m;
			else z = m - 1;
		}
		this.read(a, q, tell);
	}
	/** A word's own search key. @param {number} n */
	keyOf(n) {
		if (!this._order) {
			const order = new Int32Array(this.n);
			for (let i = 0; i < this.n; i++) order[this.rank.at(i)] = i;
			this._order = order;
		}
		const i = this._order[n];
		let [a, z] = [0, this.rowAt.n - 1];
		while (a < z) {
			const m = (a + z + 1) >> 1;
			if (this.rowAt.and(m) <= i) a = m;
			else z = m - 1;
		}
		let key = '';
		this.read(a, '', (j, _w, first) => {
			if (!first || j < i) return false;
			if (j === i) key = this.key;
			return true;
		});
		return key;
	}
}
