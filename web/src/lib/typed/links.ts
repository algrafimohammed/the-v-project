import type { Lang } from '../i18n';
import { blocks, Numbers, text, words } from './pack.ts';

/**
 * Which word of a sentence became which word of its translation. Every word is taken apart (an Arabic "و"
 * or "ال" is its own piece) and folded to its dictionary word, then the pairs that go together best in real
 * translations, in the dictionary, in spelling and in place are linked. Learned outside the app; the
 * tables and how they are made: data/typed/README.md.
 */

const FOLD: Record<string, string> = { ى: 'ي', ی: 'ي', ک: 'ك', ة: 'ه', ٱ: 'ا' };
const W = '[\\p{L}\\p{N}_]';
const NOT_WORD = /[^\p{L}\p{N}_]/gu;
/** A word as the tables spell it: no marks, one letter for each that is written several ways, lower case. */
export function key(t: string): string {
	return t
		.replaceAll('’', "'")
		.normalize('NFKD')
		.replace(/[\p{Mn}\p{Lm}]/gu, '')
		.replace(/[ىیکةٱ]/g, (c) => FOLD[c])
		.toLowerCase();
}

/** The dictionary word of each form of a language. */
export interface Forms {
	of: Map<string, string>;
	/** Persian: forms of the verbs that only help a noun to be a verb ("کردن"). */
	light: Set<string>;
}
export function readForms(file: Uint8Array): Forms {
	const [list, rules, which, light] = blocks(file);
	const ks = words(list);
	const rs = text(rules)
		.split('\n')
		.map((r) => ({ cut: Number(r.slice(0, r.indexOf('|'))), add: r.slice(r.indexOf('|') + 1) }));
	const at = new Numbers(which);
	const of = new Map<string, string>();
	for (const k of ks) {
		const r = rs[at.next()];
		of.set(k, r.cut ? [...k].slice(0, -r.cut).join('') + r.add : k + r.add);
	}
	return { of, light: new Set(light ? text(light).split('\n') : []) };
}

/** How strongly the words of two languages go together. */
export interface Table {
	a: Map<string, number>;
	b: Map<string, number>;
	pairs: Map<number, number>;
}
const SPAN = 2 ** 20;
export function readTable(file: Uint8Array): Table {
	const [la, lb, idx, val] = blocks(file);
	const a = new Map(words(la).map((w, i) => [w, i]));
	const b = new Map(words(lb).map((w, i) => [w, i]));
	const pairs = new Map<number, number>();
	const at = new Numbers(idx);
	let v = 0;
	for (let i = 0; i < a.size; i++) {
		let j = 0;
		for (let n = at.next(); n > 0; n--) pairs.set(i * SPAN + (j += at.next()), val[v++]);
	}
	return { a, b, pairs };
}

/* ---- A sentence in pieces ---- */

export interface Piece {
	/** Its dictionary word, the piece as it is written, the word it is in, and whether it is only written onto one. */
	lemma: string;
	form: string;
	at: number;
	affix: boolean;
}
const SUFFIXES = ['هما', 'كما', 'ها', 'هم', 'هن', 'كم', 'كن', 'نا', 'ني', 'ه', 'ك', 'ي'];
const FA_AFFIX = new Set('ها هاي هايي مي نمي ام اي ايم ايد اند اش ات شان تان مان تر ترين ي'.split(' '));
const PRE = new RegExp(`^(ال)(${W}{2,})$`, 'u');
const LIL = new RegExp(`^(لل)(${W}{2,})$`, 'u');
const ONE = new RegExp(`^([وفبلكس])(${W}{2,})$`, 'u');

function ending(k: string, of: Map<string, string>): [string, string] | null {
	for (const e of SUFFIXES)
		if (k.endsWith(e) && k.length - e.length >= 2) {
			const b = k.slice(0, -e.length);
			for (const c of [b, b.endsWith('ت') ? b.slice(0, -1) + 'ه' : b]) if (of.has(c)) return [c, '+' + e];
		}
	return null;
}
function parts(w: string, l: Lang, of: Map<string, string>): [string, boolean][] {
	const clean = (x: string) => key(x).replace(NOT_WORD, '');
	if (l === 'fa') {
		const ps = w.split(/[\u200c\s]+/).filter(Boolean);
		const out: [string, boolean][] = [];
		for (const p of ps) {
			const k = clean(p);
			if (!k) continue;
			const m = k.length > 4 ? /^(نمي|مي)(..+)$/u.exec(k) : null;
			if (m && ps.length === 1 && !of.has(k)) out.push([m[1], true], [m[2], false]);
			else out.push([k, FA_AFFIX.has(k)]);
		}
		return out;
	}
	if (l === 'it' || l === 'en') {
		w = w.replace(/[’`]/g, "'");
		if (l === 'en')
			w = w
				.replace(/can't/gi, 'can not')
				.replace(/won't/gi, 'will not')
				.replace(/n't/gi, ' not')
				.replace(/'(s|re|ve|ll|d|m)\b/gi, " '$1");
		else w = w.replace(new RegExp(`(${W})'(?=${W})`, 'gu'), '$1 ');
		return w
			.replaceAll('-', ' ')
			.split(/\s+/)
			.map(clean)
			.filter(Boolean)
			.map((k) => [k, false]);
	}
	let k = clean(w);
	if (!k) return [];
	const pre: [string, boolean][] = [];
	for (;;) {
		if (of.has(k) && k.length > 1 && !k.startsWith('ال')) break;
		let m = PRE.exec(k);
		if (m) {
			pre.push(['ال', true]);
			k = m[2];
			break;
		}
		m = LIL.exec(k);
		if (m && k.length > 4) {
			pre.push(['ل', true], ['ال', true]);
			k = m[2];
			break;
		}
		m = ONE.exec(k);
		if (m && k.length > 3 && (of.has(m[2]) || m[2].startsWith('ال') || m[2].slice(1, 3) === 'ال' || ending(m[2], of))) {
			pre.push([m[1], true]);
			k = m[2];
			continue;
		}
		break;
	}
	const s = of.has(k) ? null : ending(k, of);
	return [...pre, ...(s ? ([[s[0], false], [s[1], true]] as [string, boolean][]) : ([[k, false]] as [string, boolean][]))];
}
export const wordsOf = (t: string) => t.split(/\s+/).filter(Boolean);
export function piecesOf(t: string, l: Lang, forms: Forms): Piece[] {
	return wordsOf(t).flatMap((w, at) => parts(w, l, forms.of).map(([k, affix]) => ({ lemma: affix ? k : (forms.of.get(k) ?? k), form: k, at, affix })));
}

/* ---- Linking ---- */

const ROM: Record<string, string> = Object.fromEntries([...'ابتثجحخدذرزسشصضطظعغفقكلمنهويپچژگء'].map((c, i) => [c, 'abttjhkdzrzssstzagfqklmnhuiptjg '[i]]));
const rom = (k: string) => [...k].map((c) => ROM[c] ?? c).join('');
const consonants = (z: string) =>
	z
		.replaceAll('ch', 't')
		.replaceAll('sh', 's')
		.replaceAll('ph', 'f')
		.replaceAll('c', 'k')
		.replaceAll('v', 'u')
		.replaceAll('w', 'u')
		.replaceAll('x', 'ks')
		.replaceAll('g', 'j')
		.replaceAll('q', 'k')
		.replace(/[aeiouy ]/g, '');
/** How much two spellings share, from 0 to 1: twice the letters in their longest common runs over all their letters. */
export function alike(a: string, b: string): number {
	const same = (al: number, ah: number, bl: number, bh: number): number => {
		let [bi, bj, n] = [al, bl, 0];
		for (let i = al; i < ah; i++)
			for (let j = bl; j < bh; j++) {
				let k = 0;
				while (i + k < ah && j + k < bh && a[i + k] === b[j + k]) k++;
				if (k > n) [bi, bj, n] = [i, j, k];
			}
		return n ? n + same(al, bi, bl, bj) + same(bi + n, ah, bj + n, bh) : 0;
	};
	return a.length + b.length ? (2 * same(0, a.length, 0, b.length)) / (a.length + b.length) : 1;
}
const ASCII = /^[\x00-\x7f]*$/;
function spelledAlike(x: string, y: string): number {
	if (x.length < 3 || y.length < 3) return 0;
	if (x === y) return 1;
	let [p, q] = [rom(x), rom(y)];
	if (!(ASCII.test(x) && ASCII.test(y))) [p, q] = [consonants(p), consonants(q)];
	const r = alike(p, q);
	return r > 0.74 && p.length > 1 && q.length > 1 ? r : 0;
}

/** Words that carry grammar more than meaning: they link to each other, and last. */
const SMALL: Record<Lang, Set<string>> = {
	en: new Set('a an the of to in on at by for with from is are was were be been am do does did have has had will would shall can could may i you he she it we they me him her us them my your his its our their this that these those and or if not no as than there who which what s re ve ll d m'.split(' ')),
	it: new Set('il lo la i gli le un uno una di a da in con su per tra fra del dello della dei degli delle al allo alla ai agli alle dal dalla nel nella nei sul sulla e o ed ad se non che chi cui ci si mi ti vi ne lo l un d ho hai ha abbiamo avete hanno e sono sei siamo siete era ero fossi avrei avrebbe sara saranno verranno stato essere avere io tu lui lei noi voi loro mio mia tuo tua suo sua mie tue sue'.split(' ')),
	ar: new Set('في من الي على علي عن مع ان انه هذا هذه ذلك التي الذي ما لا لم لن هل و او ام ثم قد كان يكون اذا لو هو هي هم انا انت نحن الا كل'.split(' ')),
	fa: new Set('در از به با براي را كه اين ان و يا اگر است بود شد شدن بودن كردن خواستن يك من تو او ما شما انها هم تا بر نه هر'.split(' '))
};
export const isSmall = (p: Piece, l: Lang) => p.affix || SMALL[l].has(p.lemma) || SMALL[l].has(p.form);

/** Settled on practice sentences that aren't in the test. */
const P = { dict: 2.37, spell: 3.11, pos: 2.33, near: 0.88, aff: 1.79, floor: -9.55, grow: -7.46, fix: 0.57 };
const DICT = [0, 0.25, 0.5, 0.8];

/** Persian says many verbs as a noun and a helper verb: a helper with no real link of its own takes its noun's. The same for "more" and "most" before an adjective. */
function helpers(out: Set<string>, U: Piece[], V: Piece[], a: Lang, b: Lang, light: Set<string>): Set<string> {
	for (const side of [0, 1] as const) {
		const [X, l, Y, k] = side ? [V, b, U, a] : [U, a, V, b];
		const g = new Map<number, number[]>();
		for (const q of out) {
			const e = q.split(' ').map(Number);
			g.set(e[side], [...(g.get(e[side]) ?? []), e[1 - side]]);
		}
		const real = (i: number) => (g.get(i) ?? []).filter((j) => !isSmall(Y[j], k));
		X.forEach((p, i) => {
			if (real(i).length) return;
			let at = -1;
			if (l === 'fa' && (light.has(p.lemma) || light.has(p.form))) {
				at = i - 1;
				while (at >= 0 && X[at].affix) at--;
			} else if ((l === 'en' && (p.lemma === 'more' || p.lemma === 'most')) || (l === 'it' && p.form === 'piu')) at = i + 1;
			if (at < 0 || at >= X.length) return;
			const mine = real(at);
			if (mine.length && !SMALL[l].has(X[at].lemma)) out = new Set([...[...out].filter((q) => Number(q.split(' ')[side]) !== i), ...mine.map((j) => (side ? `${j} ${i}` : `${i} ${j}`))]);
		});
	}
	return out;
}

/** A word of the first sentence and one of the second, by their places; `main`: both carry meaning. */
export interface WordLink {
	a: number;
	b: number;
	main: boolean;
}
/** The languages go in the order of the alphabet (ar, en, fa, it), as the tables do. */
export function link(ta: string, tb: string, a: Lang, b: Lang, table: Table, fa: Forms, fb: Forms): WordLink[] {
	const U = piecesOf(ta, a, fa);
	const V = piecesOf(tb, b, fb);
	const [n, m] = [U.length, V.length];
	if (!n || !m) return [];
	const pair = (x: string, y: string) => {
		const i = table.a.get(x);
		const j = table.b.get(y);
		return i === undefined || j === undefined ? undefined : table.pairs.get(i * SPAN + j);
	};
	const dict = (x: string, y: string) => DICT[((pair(x, y) ?? 0) >> 5) & 3];
	const L = U.map((u, i) =>
		V.map((v, j) => {
			const c = pair(u.lemma, v.lemma);
			let s = c !== undefined ? (-(c & 31) * 9) / 31 : !table.a.has(u.lemma) && !table.b.has(v.lemma) ? -8.1 : -9;
			if (!u.affix && !v.affix) {
				const k = dict(u.lemma, v.lemma) || dict(u.form, v.form) || dict(u.lemma, v.form) || dict(u.form, v.lemma);
				if (k) s += P.dict * (0.5 + k);
				if (!(c !== undefined && c >> 7)) {
					const z = spelledAlike(u.form, v.form);
					if (z) s = Math.max(s, -6) + P.spell * z;
				}
			}
			const [p, q] = [isSmall(u, a), isSmall(v, b)];
			if (p !== q) s -= P.aff;
			else if (p) s -= P.fix;
			return s - P.pos * Math.abs((i + 0.5) / n - (j + 0.5) / m);
		})
	);
	const base = L.map((r) => [...r]);
	for (let i = 0; i < n; i++)
		for (let j = 0; j < m; j++) {
			const near = [[i - 1, j - 1], [i + 1, j + 1], [i - 1, j + 1], [i + 1, j - 1]].filter(([x, y]) => x >= 0 && x < n && y >= 0 && y < m).map(([x, y]) => Math.exp(Math.max(base[x][y], -10) / 3));
			L[i][j] += P.near * (near.length ? Math.max(...near) : 0);
		}
	const all = L.flatMap((r, i) => r.map((s, j) => ({ s, i, j }))).sort((x, y) => y.s - x.s || y.i - x.i || y.j - x.j);
	const [I, J] = [new Set<number>(), new Set<number>()];
	let out = new Set<string>();
	for (const { s, i, j } of all) {
		if (s < P.floor) break;
		if (I.has(i) || J.has(j)) continue;
		I.add(i);
		J.add(j);
		out.add(`${i} ${j}`);
	}
	// A word still alone joins its neighbor's link when they plausibly belong to the same meaning.
	for (const side of [0, 1] as const) {
		const [N, M, X, done] = side ? [m, n, V, J] : [n, m, U, I];
		for (let i = 0; i < N; i++) {
			if (done.has(i) || X[i].affix) continue;
			const now = [...out].map((q) => q.split(' ').map(Number));
			let best: [number, number] | null = null;
			for (let j = 0; j < M; j++) {
				if (!now.some((q) => Math.abs(q[side] - i) <= 2 && q[1 - side] === j)) continue;
				const s = side ? L[j][i] : L[i][j];
				if (!best || s >= best[0]) best = [s, j];
			}
			if (best && best[0] > P.grow) out.add(side ? `${best[1]} ${i}` : `${i} ${best[1]}`);
		}
	}
	out = helpers(out, U, V, a, b, a === 'fa' ? fa.light : fb.light);
	const found = new Map<string, WordLink>();
	for (const q of out) {
		const [i, j] = q.split(' ').map(Number);
		const k = `${U[i].at} ${V[j].at}`;
		const main = !(U[i].affix || V[j].affix);
		const had = found.get(k);
		if (had) had.main ||= main;
		else found.set(k, { a: U[i].at, b: V[j].at, main });
	}
	return [...found.values()].sort((x, y) => x.a - y.a || x.b - y.b);
}
