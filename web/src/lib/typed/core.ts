import type { Lang } from '../i18n';
import { ASKS, BESIDE, FA_CAN, NEEDS_PLACE, HALVES, ONLY_AFTER, POLITE, STAYS, WHEN, AR_WAS, bare, below, bridge, carried, borrowed, clear, pronounFor, written, definite, phrase, said, set, type Knowledge, type NewOrder, type Side, type Unit } from './orders.ts';
import type { ArabicForms, Read } from './reader.ts';

/**
 * From a sentence whose grammar was read to every other order it can be said in: it is cut into the parts
 * that can move, all their orders are made, and those that a language forbids are taken out. What is not
 * known well only keeps back the orders that depend on it.
 */

/**
 * S subject, O object, V verb with what is written beside it, K a helper that stands apart ("was" in Arabic,
 * "must" in Persian), B "is" apart from N what someone or something is, L the noun of a Persian verb said in two
 * words, R what something is made or called, T time or adverb, P phrase, A clause of when, if or why, C clause
 * the verb needs, X second sentence, J and Q words that open the sentence, W the word that asks, E a call or "please".
 */
export type Kind = 'S' | 'O' | 'V' | 'K' | 'B' | 'N' | 'L' | 'R' | 'T' | 'P' | 'A' | 'C' | 'X' | 'J' | 'Q' | 'W' | 'E';
export interface Piece {
	k: Kind;
	at: number[];
	/** The word it hangs on the verb with. */
	h: number;
	sure: number;
	about: 'time' | 'place' | 'adverb' | 'other';
	/** Cut in a way the English doesn't bear out: it keeps its neighbors. */
	held?: boolean;
	/** It may belong to the noun it was taken from: the piece it came out of. */
	loose?: Kind;
}
export interface Plan {
	pieces: Piece[];
	root: number;
	nominal: boolean;
	asks: boolean;
	/** Subject and object may be taken one for the other: they and the verb keep their order. */
	mixed: boolean;
	/** Mixed, but who it is about is sure: that part alone may change sides with the verb. */
	firm?: boolean;
	end: number[];
	/** Commas and the like that belong to no part, by the piece they stand in front of. */
	signs: number[];
}

const COMMA = /^[,،]$/;
const SIGN = /^[^\p{L}\p{N}_]+$/u;
const sorted = (at: number[]) => [...at].sort((a, b) => a - b);
const runs = (at: number[], free: Set<number>) => at.every((x, i) => !i || x === at[i - 1] + 1 || Array.from({ length: x - at[i - 1] - 1 }, (_, d) => at[i - 1] + 1 + d).every((p) => free.has(p)));
const ROLE: Record<string, Kind> = { nsubj: 'S', csubj: 'C', obj: 'O', iobj: 'P', obl: 'P', advmod: 'T', ccomp: 'C', xcomp: 'C', acl: 'C', advcl: 'A', conj: 'X', parataxis: 'X', discourse: 'E', vocative: 'E', dislocated: 'E' };
const INSIDE = new Set(['case', 'det', 'nmod', 'amod', 'nummod', 'flat', 'fixed', 'appos', 'compound', 'acl']);

/** Persian "can do", "wants to do": the parts of what is done are parts of the sentence. */
function lifted(T: Read[], root: number, l: Lang): { T: Read[]; root: number; can: number | null } {
	if (l !== 'fa' || !FA_CAN.test(T[root - 1].t)) return { T, root, can: null };
	const h = T.findIndex((w) => w.head === root && ['ccomp', 'xcomp', 'csubj'].includes(w.role) && w.pos === 'VERB') + 1;
	if (!h || T.some((w) => w.t === 'که' && (w.head === h || w.head === root))) return { T, root, can: null };
	return { T: T.map((w, i) => (i + 1 === h ? { ...w, head: T[root - 1].head, role: T[root - 1].role } : i + 1 === root ? { ...w, head: h, role: 'aux' } : w.head === root ? { ...w, head: h } : w)), root: h, can: root };
}

/** Cuts the words `own` (those of one clause) into the parts that hang on its main word. */
function pieces(T0: Read[], main: number, own: number[], l: Lang, know: Knowledge, loose = false): { T: Read[]; root: number; list: Piece[]; nominal: boolean; signs: number[] } | null {
	const { T, root, can } = lifted(T0, main, l);
	const low = T.map((w) => w.t.toLowerCase());
	const kids = below(T);
	const mine = new Set(own);
	const under = (i: number): number[] => [i, ...kids[i].flatMap(under)];
	const signs = own.filter((p) => T[p - 1].pos === 'PUNCT' || SIGN.test(T[p - 1].t));
	const free = new Set(signs.filter((p) => COMMA.test(T[p - 1].t) || T[p - 1].head === root));
	const clean = (at: number[]) => {
		const q = sorted(at.filter((p) => mine.has(p)));
		while (q.length && free.has(q[0])) q.shift();
		while (q.length && free.has(q.at(-1)!)) q.pop();
		return q;
	};
	const nominal = !['VERB', 'AUX'].includes(T[root - 1].pos) || kids[root].some((c) => T[c - 1].role === 'cop');
	const verb = [root];
	/** "Non è stato": what goes with "is". */
	const is = nominal && (l === 'it' || l === 'en') ? kids[root].filter((c) => mine.has(c) && T[c - 1].role === 'cop') : [];
	const withIs = (c: number) => is.length > 0 && c < Math.max(...is) && (T[c - 1].role === 'aux' || T[c - 1].role === 'expl' || STAYS[l].has(low[c - 1]) || BESIDE.has(low[c - 1]));
	const list: Piece[] = [];
	const put = (k: Kind, c: number, at = clean(under(c))) => {
		if (!at.length) return;
		const u = { kind: k === 'T' ? 'T' : 'P', at } as Unit;
		list.push({ k, at, h: c, sure: T[c - 1].sure, about: 'TP'.includes(k) ? phrase(u, T, l) : 'other' });
	};
	for (const c of kids[root]) {
		if (!mine.has(c)) continue;
		const { role, pos } = T[c - 1];
		const w = low[c - 1];
		if (role === 'punct' || free.has(c)) continue;
		if (l === 'ar' && c === own[0] && /^(الذي|التي|الذين|اللذان|اللتان|اللواتي|اللاتي)$/.test(w)) {
			// "التي يقطن فيها زيري": "فيها" hangs on "التي", but has its own place.
			put('J', c, [c]);
			for (const x of kids[c].filter((x) => mine.has(x))) put('P', x);
			continue;
		}
		if (c === own[0] && kids[c].length === 0 && ((l === 'ar' && w === 'هل') || (l === 'fa' && w === 'آیا'))) put('Q', c);
		else if (role === 'cc' || (role === 'mark' && c < root)) put('J', c);
		else if (is.length && (role === 'cop' || withIs(c))) {
			if (c === is[0]) put('B', c, clean([...is, ...kids[root].filter((x) => mine.has(x) && withIs(x))]));
		} else if (l === 'en' && role === 'iobj') verb.push(...clean(under(c)));
		else if (l === 'ar' && (role === 'cop' || role === 'aux') && AR_WAS.test(bare(w)) && !['هو', 'هي', 'هم'].includes(w)) put('K', c, kids[c].length || kids[root].some((x) => x === c - 1 && STAYS.ar.has(bare(low[x - 1]))) ? clean([...under(c), ...(STAYS.ar.has(bare(low[c - 2] ?? '')) ? [c - 1] : [])]) : undefined);
		else if (l === 'ar' && role === 'advmod' && STAYS.ar.has(bare(w)) && kids[root].includes(c + 1) && AR_WAS.test(bare(low[c]))) continue;
		else if (l === 'fa' && role === 'aux' && (c === can || /^ن?(باید|بایست|می\u200c?بایست|شاید|می\u200c?توان|می\u200c?خواه)/.test(w))) put('K', c);
		else if (l === 'fa' && role === 'lvc') put('L', c);
		else if (l === 'en' && role === 'compound' && /^(up|down|off|out|away|back|over|on|in)$/.test(w) && kids[root].some((x) => T[x - 1].role === 'obj')) put('L', c);
		else if (['aux', 'cop', 'expl', 'lvc', 'compound', 'fixed', 'flat', 'case'].includes(role) || (role === 'advmod' && STAYS[l].has(l === 'ar' ? bare(w) : w)) || (l === 'it' && !kids[c].length && BESIDE.has(w))) verb.push(...clean(under(c)));
		else if (nominal && role === 'nmod' && c > root && phrase({ kind: 'P', at: clean(under(c)) } as Unit, T, l) === 'time') put('P', c);
		else if (nominal && INSIDE.has(role)) verb.push(...clean(under(c)));
		else if (role === 'conj' && nominal && !kids[c].some((x) => ['nsubj', 'cop'].includes(T[x - 1].role)) && pos !== 'VERB') verb.push(...clean(under(c)));
		else if (role === 'xcomp' && !['VERB', 'AUX'].includes(pos)) put('R', c);
		else if (role === 'advmod' && c < root && nominal && !['time', 'place', 'adverb'].includes(phrase({ kind: 'T', at: [c] } as Unit, T, l)) && c === root - 1) verb.push(...clean(under(c)));
		else {
			// "I miei amici ci visiteranno": who it is about, also where the reader takes it for set apart.
			let k: Kind = role === 'dislocated' && ['NOUN', 'PROPN'].includes(pos) && !kids[root].some((x) => T[x - 1].role === 'nsubj') ? 'S' : (ROLE[role] ?? 'E');
			const at = clean(under(c));
			if (!at.length) continue;
			if (l === 'ar' && k === 'O' && /^(بال|لل)../.test(T[at[0] - 1].t)) k = 'P';
			const first = at.find((p) => !free.has(p))!;
			const opens = WHEN[l].has(bare(low[first - 1])) && at.some((p) => ['VERB', 'AUX'].includes(T[p - 1].pos));
			if (k === 'X' && c < root) k = 'E';
			if ((k === 'P' || k === 'T') && opens) k = 'A';
			if (k === 'A' && !opens && !adjunct(at, T, l)) k = 'C';
			if (k === 'P' && (T[c - 1].pos === 'ADV' || (role === 'obl' && !kids[c].some((x) => T[x - 1].role === 'case') && !(l === 'ar' && /^(ل|ب|ك|ول|وب)/.test(T[c - 1].t))))) k = 'T';
			if (at.length <= 3 && 'TPSO'.includes(k) && at.some((p) => ASKS[l].has(l === 'ar' ? bare(low[p - 1]) : low[p - 1])) && (l === 'fa' || at[0] === own.find((p) => !free.has(p) && !list.some((x) => x.k === 'J' && x.at.includes(p))))) k = 'W';
			if (POLITE[l].has(at.map((p) => low[p - 1]).join(' '))) k = 'E';
			put(k, c, at);
		}
	}
	list.push({ k: nominal && list.some((x) => x.k === 'B') ? 'N' : 'V', at: clean(verb), h: root, sure: 1, about: 'other' });
	list.sort((a, b) => a.at[0] - b.at[0]);
	if (l === 'ar' && nominal && !list.some((x) => x.k === 'K')) list.find((x) => x.k === 'V')!.k = 'N';
	if (l === 'ar') {
		// "كانت هناك", "هناك": together they say that something is there.
		const t = list.findIndex((x) => x.k === 'T' && x.at.length === 1 && /^(هناك|ثمة|هنالك)$/.test(bare(low[x.at[0] - 1])));
		if (t >= 0 && !list.some((x) => x.k === 'V' && T[x.h - 1].pos === 'VERB' && !AR_WAS.test(bare(low[x.h - 1])))) {
			const w = list[t - 1];
			const was = w && (w.k === 'K' || (w.k === 'V' && AR_WAS.test(bare(low[w.h - 1]))));
			if (was) list.splice(t - 1, 2, { ...w, k: 'K', at: [...w.at, ...list[t].at], about: 'place' });
			else list[t] = { ...list[t], k: 'K', about: 'place' };
		}
	}
	// "Do you have a brother, Ana?": the name called at the end.
	const z = own.filter((p) => !signs.includes(p)).at(-1)!;
	const y = list.at(-1)!;
	if (T[z - 1].pos === 'PROPN' && y.at.length > 1 && y.at.at(-1) === z && z > 1 && COMMA.test(T[z - 2].t) && own.filter((p) => COMMA.test(T[p - 1].t)).length === 1 && !list.some((x) => x.h === z)) {
		y.at = clean(y.at.filter((p) => p < z - 1));
		free.add(z - 1);
		list.push({ k: 'E', at: [z], h: z, sure: T[z - 1].sure, about: 'other' });
	}
	if (l === 'fa') {
		// "چترش را گم می‌کند": what follows "را" belongs to the verb.
		const o = list.findIndex((x, i) => x.k === 'O' && list[i + 1]?.k === 'V' && x.at.some((p) => low[p - 1] === 'را' || low[p - 1] === 'رو'));
		if (o >= 0) {
			const ra = list[o].at.findLastIndex((p) => low[p - 1] === 'را' || low[p - 1] === 'رو');
			const rest = list[o].at.slice(ra + 1);
			if (rest.length && rest.length <= 2) {
				list[o + 1] = { ...list[o + 1], at: [...rest, ...list[o + 1].at] };
				list[o] = { ...list[o], at: list[o].at.slice(0, ra + 1), h: list[o].at.slice(0, ra + 1).includes(list[o].h) ? list[o].h : list[o].at[ra - 1] ?? list[o].h };
			}
		}
	}
	join(list, T, l, free, know);
	if (loose) loosen(list, T, root, nominal, l, free);
	const all = list.flatMap((x) => x.at);
	if (new Set(all).size !== all.length || own.some((p) => !free.has(p) && !signs.includes(p) && !all.includes(p))) return null;
	return { T, root, list, nominal, signs: own.filter((p) => !all.includes(p)) };
}
/** "Tore two pages from his notebook", "there is a war in Libya": the last phrase of a noun can often stand alone. */
const STICKS: Record<Lang, RegExp> = {
	it: /^(di|del|dello|della|dell['’]|dei|degli|delle|d['’]|a|ad|da|che)$/,
	en: /^(of|than|that|as|to|'s)$/,
	fa: /^(که|ی|و|مورد)$/,
	ar: /^(ل|لل.*|ل.*|ك|أن|إن|الذي|التي|و|مثل|غير|دون|بين|من)$/
};
function loosen(list: Piece[], T: Read[], root: number, nominal: boolean, l: Lang, free: Set<number>) {
	if (list.length > 5) return;
	const kids = below(T);
	const under = (i: number): number[] => [i, ...kids[i].flatMap(under)];
	for (let i = list.length - 1; i >= 0; i--) {
		const x = list[i];
		if (x.loose || x.sure < (T[root - 1].t === 'هناك' ? 0.3 : 0.5) || x.at.length < 3) continue;
		const main = 'VN'.includes(x.k);
		if (!'SO'.includes(x.k) && !(main && nominal) && !(l === 'fa' && (main || x.k === 'P'))) {
			if (l !== 'en' || !main) continue;
		}
		let c = 0;
		const head = main ? root : x.h;
		const inside = main && x.at.some((p) => p < head && T[p - 1].role === 'cop');
		void inside;
		for (const q of x.at) {
			const w = T[q - 1];
			const opens = kids[q].filter((y) => T[y - 1].role === 'case').sort((a, b) => a - b)[0];
			const up = w.head === head || (l === 'fa' && main && x.at.includes(w.head) && !kids[head].includes(q) && w.pos === 'NOUN');
			if (up && ['nmod', 'obl'].includes(w.role) && (opens || (l === 'ar' && /^ب../.test(w.t))) && !STICKS[l].test(l === 'ar' ? bare(T[(opens ?? q) - 1].t) : T[(opens ?? q) - 1].t.toLowerCase())) c = q;
			// "Is now living", "واقعا بزرگ است".
			if (!c && main && w.head === root && w.role === 'advmod' && !kids[q].length && ((l === 'en' && !/^only$/i.test(w.t) && (/..ly$/.test(w.t) || /^(now|still|often|also|usually|always)$/.test(w.t.toLowerCase()))) || (l === 'fa' && nominal && /^(واقعا|واقعاً|همیشه|هنوز|هرگز|الان|اکنون|حالا|امروز|معمولا|معمولاً|شاید|حتما|حتماً)$/.test(w.t)))) c = q;
		}
		if (!c) continue;
		const at = sorted(under(c).filter((p) => x.at.includes(p)));
		const rest = x.at.filter((p) => !at.includes(p));
		if (!rest.length || !runs(at, free) || !rest.includes(x.h)) continue;
		if (l === 'fa' && /^(به (مراتب|اندازه|شدت|حد|قدر|طور)|در (حال|معرض|صدد|شرف))( |$)/.test(at.map((p) => T[p - 1].t).join(' '))) continue;
		// Only the last phrase of a noun, or what stands inside what is said of someone.
		if (!main && at.at(-1) !== x.at.at(-1)) continue;
		if (l === 'en' && main && FULL_OF.test(T[root - 1].t) && T[c - 1].role !== 'advmod') continue;
		if (l === 'ar' && x.k === 'O' && rest.length === 1 && WANTS.test(bare(T[root - 1].t))) continue;
		const k: Kind = T[c - 1].role === 'advmod' ? 'T' : 'P';
		const out: Piece = { k, at, h: c, sure: T[c - 1].sure, about: phrase({ kind: k, at } as Unit, T, l), loose: x.k };
		if (at[0] > rest.at(-1)!) list.splice(i, 1, { ...x, at: rest }, out);
		else if (at.at(-1)! < rest[0]) list.splice(i, 1, out, { ...x, at: rest });
		else if (main) list.splice(i, 1, { ...x, at: rest }, out);
		else continue;
		return;
	}
}
/** "To do it", "by doing it", "without doing it": a clause that can stand at either end. */
function adjunct(at: number[], T: Read[], l: Lang): boolean {
	const w = at.map((p) => T[p - 1].t.toLowerCase()).filter((x) => !COMMA.test(x));
	if (l === 'en') return w[0] === 'to' || /ing$/.test(w[0]) || ['without', 'by', 'as', 'because', 'in'].includes(w[0]);
	// "Per lui adottare …": it is he who does it.
	if (l === 'it' && w[0] === 'per' && /^(me|te|lui|lei|noi|voi|loro)$/.test(w[1] ?? '')) return false;
	if (l === 'it') return ['per', 'senza', 'dopo', 'prima'].includes(w[0]) || /(ando|endo|andos[ei]|endol[oaie])$/.test(w[0]);
	if (l === 'ar') return /^(كي|لكي|لأن|لأنه|لأنك|لأنها|لأني|لأنني|بدون|دون|حتى|بينما|رغم|بسبب)/.test(bare(w[0])) || (/^(من|على)$/.test(w[0]) && /^(أجل|الرغم)$/.test(w[1] ?? ''));
	return ['تا', 'چون', 'زیرا', 'برای', 'بدون', 'به'].includes(w[0]);
}

const nounish = (x: Piece, T: Read[]) => ['NOUN', 'PROPN', 'NUM'].includes(T[x.at.at(-1)! - 1].pos) || ['NOUN', 'PROPN'].includes(T[x.h - 1].pos);
/** Joins pieces that were cut apart wrongly or that can't be told apart: they move as one. */
function join(list: Piece[], T: Read[], l: Lang, free: Set<number>, know: Knowledge) {
	const merge = (i: number, j: number, keep = i) => {
		const [a, b] = [list[i], list[j]];
		const k = list[keep];
		list.splice(j, 1);
		list[i] = { ...k, at: sorted([...a.at, ...b.at]), sure: Math.min(a.sure, b.sure) };
	};
	const low = (p: number) => T[p - 1].t.toLowerCase();
	// Parts that lie inside each other.
	for (let again = true; again; ) {
		again = false;
		for (let i = 0; i < list.length && !again; i++) {
			if (runs(list[i].at, free)) continue;
			const j = list.findIndex((x, n) => n !== i && x.at.some((p) => p > list[i].at[0] && p < list[i].at.at(-1)!));
			if (j < 0) break;
			const [a, b] = i < j ? [i, j] : [j, i];
			const main = list.findIndex((x, n) => (n === i || n === j) && (x.k === 'V' || x.k === 'N'));
			merge(a, b, main >= 0 ? main : i);
			again = true;
		}
	}
	list.sort((a, b) => a.at[0] - b.at[0]);
	for (let i = 0; i + 1 < list.length; i++) {
		const [a, b] = [list[i], list[i + 1]];
		const [x, y] = [low(a.at.at(-1)!), low(b.at[0])];
		const both = 'PT'.includes(a.k) && 'PT'.includes(b.k);
		let one = false;
		if (l === 'it') one = (both && ((HALVES.has(x) && /^(a|ad|al|allo|alla|ai|agli|alle|all['’]|da|dal|dalla|di|del|della|con)$/.test(y)) || (/^(più|meno|prima|dopo)$/.test(x) && /^(di|del|della|dell['’]|che)$/.test(y)) || (/^volt[ae]$/.test(x) && /^(a|al|all['’]|ogni)$/.test(y)) || (/^(ieri|domani|oggi|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)$/.test(x) && /^(sera|mattina|notte|pomeriggio|alle|all['’]|verso)$/.test(y)))) || (/^(qui|qua|lì|là)$/.test(x) && /^(dentro|fuori|vicino|sopra|sotto|dietro|intorno)$/.test(y)) || ('SO'.includes(a.k) && /^a (lungo|breve|medio) termine$/.test(b.at.map(low).join(' '))) || (a.k === 'N' && a.at.some((p) => /^(più|meno)$/.test(low(p))) && /^(di|del|dello|della|dell['’]|dei|degli|delle|che)$/.test(y)) || (/^(solo|soltanto|anche|quasi|circa|molto|troppo|proprio|nemmeno|neanche)$/.test(x) && a.at.length === 1 && !'VB'.includes(b.k));
		if (l === 'en') one = (both && ((/^(shortly|soon|just|right|long|immediately|only|ago|minutes|hours|days|weeks|years)$/.test(x) && /^(before|after|until)$/.test(y)) || (/^(times|once|twice)$/.test(x) && /^(a|an|each|every|per)$/.test(y)) || (/^(away|apart|together|along|instead|because|due|close|next|back|up|down|out|off|over)$/.test(x) && b.k === 'P'))) || (/^(only|just|even|almost|very|quite|too|so|as|about|especially)$/.test(x) && a.at.length === 1 && !'VB'.includes(b.k));
		if (l === 'fa') one = (/(تر|تری|بیشتر|کمتر|بهتر)$/.test(x) && y === 'از') || (/^(خیلی|فقط|بسیار|حتی|کاملا|کاملاً|تقریبا|تقریباً|نسبتا|نسبتاً|تنها|دیگر)$/.test(x) && a.at.length === 1) || (x === 'زیاد' && a.at.length === 1 && b.at.length === 1 && T[b.h - 1].pos !== 'VERB') || !!know.tied?.(T[a.at.at(-1)! - 1].t, T[b.at[0] - 1].t) || /^هم$/.test(y) || (a.k === 'L' && b.k === 'V') || ('RC'.includes(a.k) && b.k === 'V' && a.at.length <= 3 && !a.at.some((p) => ['VERB', 'AUX'].includes(T[p - 1].pos)));
		if (l === 'fa') one ||= /^(روز|دیروز|امروز|فردا|شب|دیشب|پریروز|(یک|دو|سه|چهار|پنج)?‌?شنبه|جمعه)$/.test(x) && /^(صبح|شب|عصر|ظهر|بعدازظهر|غروب)$/.test(y);
		if (l === 'fa' && ((/^مورد /.test(a.at.map(low).join(' ')) && 'VL'.includes(b.k) && /^(قرار|است|هست|بود)/.test(y)) || (b.k === 'O' && a.k === 'T' && /^((یه|یک) کم|(یه|یک) کمی|کمی|مقداری)$/.test(a.at.map(low).join(' '))))) one = true;
		if (l === 'fa' && y === 'از' && /^(تقویم|میلاد)$/.test(low(b.at[1] ?? b.at[0])) && 'PT'.includes(a.k)) one = true;
		if (l === 'fa' && /^(چه|کدام|چند)$/.test(x) && a.at.length === 1) one = true;
		if (l === 'fa' && !one) {
			const beside = b.at[0] === a.at.at(-1)! + 1;
			const aw = a.at.map(low).join(' ');
			one =
				beside &&
				// "نسخهٔ": the sign that ties a word to the next.
				(/(ٔ|ه\u200cی|\u0650)$/.test(x) ||
					/^در (معرض|صدد|شرف|مورد|حین|اثر|نتیجه|کنار|میان)$/.test(aw) ||
					// "داده شد", "گرفته شده است": one verb. "در حال … است".
					(b.k === 'V' && /ه$/.test(x) && /^ن?(می\u200c?)?(شد|شو)/.test(low(b.h))) ||
					(b.k === 'V' && /^در حال /.test(aw)) ||
					// "به مراتب بهتری", "به اندازه کافی".
					(/^به (مراتب|اندازه|شدت|حد|قدر)$/.test(aw) && T[b.at[0] - 1].pos !== 'PRON') ||
					// "به مسافرت رفتن", "در آوردن".
					(b.at.length === 1 && b.k !== 'V' && /..(دن|تن)$/.test(y)) ||
					(/^(در|بر|فرا|باز|وا)$/.test(y) && b.at.length > 1 && /...(دن|تن)$/.test(low(b.at[1]))));
		}
		// "سنة بعد سنة", "giorno dopo giorno": the same word on both sides.
		const again = /^(بعد|تلو|dopo|per|after|by|به|بعد|پس)$/;
		const twice = again.test(y) && b.at.length === 2 && low(b.at[1]) === x;
		if (l === 'ar') one = (both && /^(بالقرب|بالرغم|رغما|بعيدا|بعيدًا|قريبا|بدلا|بدلًا|فضلا|خوفا|بحثا|بناء)$/.test(bare(x)) && /^(من|عن|على)$/.test(y)) || (/^(فقط|حتى|تقريبا|جدا|أيضا|للغاية)$/.test(bare(y)) && b.at.length === 1) || (/^(حوالي|نحو|زهاء)$/.test(bare(x)) && a.at.length === 1) || (b.at.length === 1 && /^أ/.test(bare(x)) && T[a.at.at(-1)! - 1].pos === 'ADJ' && T[b.h - 1].pos === 'NOUN' && /..ا$/.test(bare(y)));
		// "وقد | وثقت": one with its verb.
		if (l === 'ar' && a.at.length === 1 && /^[وف]?(قد|لقد|سوف)$/.test(bare(x)) && 'VK'.includes(b.k)) one = true;
		// "بعضهم البعض", "هو الشهر الرابع | من السنة", "أستطيع الكشف | عن مصادري": one thing.
		if (l === 'ar' && /^(أكثر|أقل|أشد|أكبر)$/.test(bare(x)) && T[b.at[0] - 1].pos === 'NOUN' && /(ا|ة)$/.test(bare(y)) && !/^ال/.test(y)) one = true;
		if (l === 'ar' && /^بعض(هم|هما|نا|كم|هن|ها|ه)$/.test(bare(x)) && bare(y) === 'البعض') one = true;
		if (l === 'ar' && a.k === 'N' && T[a.h - 1].pos === 'NOUN' && bare(y) === 'من') one = true;
		if (l === 'ar' && a.k === 'O' && a.at.length === 1 && 'PT'.includes(b.k) && b.about !== 'time' && i > 0 && WANTS.test(bare(low(list[i - 1].h)))) one = true;
		// "اليوم كله": said of the word before it.
		if (l === 'ar' && /^(كل|جميع|بأكمل|بنفس)(ه|ها|هم|هن|نا)$/.test(bare(y)) && !'VK'.includes(a.k)) one = true;
		if (twice) one = true;
		if (l === 'ar' && a.at.length === 1 && /^(من|في|على|إلى|عن|مع)$/.test(bare(x)) && 'PT'.includes(a.k) && !'VK'.includes(b.k)) one = true;
		if (l === 'en') {
			const aw = a.at.map(low).join(' ');
			const bw = b.at.map(low).join(' ');
			if (/^(not|either|except)$/.test(aw)) one = true;
			if (/^(tomorrow|yesterday|today|tonight)$/.test(x) && /^(morning|afternoon|evening|night|at)$/.test(y)) one = true;
			if (/^days?$/.test(x) && y === 'off') one = true;
			if (x === 'far' && y === 'from') one = true;
			if (a.k === 'V' && (/^(in love|for granted|into account|by surprise|in touch|in mind)$/.test(bw) || (/^(bring|brings|brought)$/.test(x) && y === 'about'))) one = true;
			if (/^a (little|bit)$/.test(aw) && T[b.h - 1].pos === 'ADJ') one = true;
		}
		// "جريمة ضد البشرية", "crime against …".
		if (l === 'ar' && 'SON'.includes(a.k) && /^ضد$/.test(bare(y)) && nounish(a, T)) one = true;
		if (l === 'en' && /^worth$/i.test(x) && 'OPCA'.includes(b.k)) one = true;
		// "Eighty years old", "a little too late", "go see it".
		if (l === 'en' && ((/^(years?|months?|weeks?|days?|hours?|minutes?|feet|foot|inches|meters?|metres?|miles?|kilometers?|kilometres?)$/.test(x) && /^(old|tall|long|high|wide|deep|away|late|early|older|younger|taller|longer|later|earlier)$/.test(y)) || (/^a (little|bit|lot)$/.test(a.at.map(low).join(' ')) && b.k === 'N') || (a.k === 'V' && b.k === 'C' && /^(go|come)$/.test(x) && T[b.at[0] - 1].pos === 'VERB'))) one = true;
		if (l === 'en' && a.k === 'N' && T[a.h - 1].pos === 'ADJ' && FULL_OF.test(x) && b.k === 'P' && b.about !== 'time') one = true;
		if (l === 'fa' && /^بدون$/.test(y) && b.k === 'P' && 'SO'.includes(a.k)) one = true;
		if (l === 'it' && a.k === 'V' && a.at.length > 1 && /^(più|meno)$/.test(x) && /^(di|del|della|dell['’]|che)$/.test(y)) one = true;
		// A phrase that may belong to the noun before it stays beside it.
		if (!one && (b.k === 'P' || b.k === 'T') && b.sure < 0.5 && b.about !== 'time' && 'SOPRNT'.includes(a.k) && nounish(a, T)) one = true;
		// A noun whose place in the sentence nobody knows holds on to what it stands beside.
		if (!one && b.k === 'E' && b.sure < 0.4) one = true;
		if (!one) continue;
		merge(i, i + 1, 'VN'.includes(b.k) ? i + 1 : 'VN'.includes(a.k) ? i : a.at.length === 1 && a.k === 'T' ? i + 1 : i);
		i--;
	}
}

/** What the English says against the reading: pieces that belong together, a subject that is really the object. */
function checked(p: { T: Read[]; root: number; list: Piece[]; nominal: boolean }, l: Lang, know: Knowledge, en: Side, doubt: { firm: boolean }): boolean {
	const { T, root, list } = p;
	const E = en.read;
	const er = E.findIndex((w) => !w.head);
	if (er < 0) return true;
	const Y = carried(E, T, en.pairs, l);
	const { e1, tl } = bridge(E, T, en.pairs, l);
	let mixed = Y[root - 1].head > 0 && !['xcomp', 'ccomp', 'aux'].includes(Y[root - 1].role);
	// A phrase that hangs on a noun in English hangs on it here too.
	for (let i = 1; i < list.length; i++) {
		const [a, b] = [list[i - 1], list[i]];
		if (!'PT'.includes(b.k) || !'SOPNR'.includes(a.k)) continue;
		const h = Y[b.h - 1];
		// "Shot the tires": what Arabic says with a verb and its object.
		if (l === 'ar' && a.k === 'O' && en.pairs.some(([i, j]) => e1.get(i) === er && tl.get(j)! + 1 === h.head)) continue;
		if (h.head > 0 && h.head !== root && a.at.includes(h.head) && (b.sure < 0.97 || a.k !== 'S')) {
			list.splice(i - 1, 2, { ...a, at: [...a.at, ...b.at] });
			i--;
		}
	}
	const branch = (k: number) => {
		while (E[k].head && E[k].head - 1 !== er) k = E[k].head - 1;
		return k;
	};
	const noun = (w: Read) => ['NOUN', 'PROPN'].includes(w.pos);
	const of = (b: number) => E[b].head - 1 === er;
	for (const u of list) {
		if (!'SOPTNL'.includes(u.k)) continue;
		const from = new Set(en.pairs.flatMap(([i, j]) => (e1.has(i) && tl.has(j) && u.at.includes(tl.get(j)! + 1) && noun(E[e1.get(i)!]) && e1.get(i) !== er ? [branch(e1.get(i)!)] : [])));
		if ([...from].filter(of).length > 1 && u.sure < 0.9) u.held = true;
	}
	const verbal = !p.nominal && E[er].pos === 'VERB';
	const who = E.findIndex((w) => w.head === er + 1 && w.role === 'nsubj');
	doubt.firm = l === 'ar' && verbal && who >= 0 && list.some((u) => u.k === 'S' && u.sure > 0.9 && T[u.h - 1].sure > 0.9 && en.pairs.some(([i, j]) => e1.get(i) === who && tl.get(j) === u.h - 1));
	const b = verbal ? borrowed(E, T, en.pairs, l) : null;
	if (b) {
		const has = (k: Kind, x: number) => list.some((u) => u.k === k && u.at.includes(x + 1));
		if (typeof b.s === 'number' && !has('S', b.s)) mixed = true;
		if (b.s === 'none' && l === 'ar' && list.some((u) => u.k === 'S')) mixed = true;
		if (typeof b.o === 'number' && has('S', b.o)) mixed = true;
		// Where the English says the same, it is sure enough.
		for (const u of list) if ((u.k === 'O' && typeof b.o === 'number' && u.at.includes(b.o + 1)) || (u.k === 'S' && typeof b.s === 'number' && u.at.includes(b.s + 1))) u.sure = Math.max(u.sure, 0.8);
	} else if (verbal && l === 'ar') mixed ||= list.some((u) => 'SO'.includes(u.k) && u.sure < 0.9);
	void know;
	// What the reader is sure of holds against a loose translation.
	const sure = list.filter((u) => 'SO'.includes(u.k));
	if (l === 'fa' && sure.length < 2) return false;
	return mixed && !(sure.every((u) => u.sure > 0.9) && l !== 'ar');
}

/** Words that say when, whatever the reader makes of them: "كتابا أمس" is no kind of book. */
const TIMES: Record<Lang, RegExp> = {
	ar: /^(أمس|البارحة|غدا|الآن|دائما|أحيانا|حاليا|لاحقا|مجددا)$/,
	fa: /^(دیروز|امروز|فردا|الان|اکنون|همیشه|گاهی|امشب|دیشب)$/,
	it: /^(ieri|oggi|domani|stasera|stamattina|adesso|sempre|stanotte)$/,
	en: /^(yesterday|today|tomorrow|tonight|now)$/
};
/** Small things the reader often gets wrong, set right where a word leaves no doubt. */
function steady(T_: Read[], l: Lang, know: Knowledge, en?: Side): Read[] {
	let T = T_;
	const F = know.forms;
	// "تناولنا": a form that can only be a verb.
	if (l === 'ar' && F && T.some((w) => !w.head && w.pos !== 'VERB' && F.has(w.t, 'V') > 0.95 && F.has(w.t, 'N') < 0.05)) {
		const r = T.findIndex((w) => !w.head);
		T = T.map((w, i) => (i === r ? { ...w, pos: 'VERB' } : w.head === r + 1 && w.role === 'nmod' && !T.some((x) => x.head === i + 1 && x.role === 'case') ? { ...w, role: 'obj' } : w));
	}
	// "أعطيتُ أبي …": a verb that says "I" or "we" has no one else as its subject.
	if (l === 'ar' && F) T = T.map((w) => (w.role === 'nsubj' && ['NOUN', 'PROPN'].includes(w.pos) && w.head && T[w.head - 1].pos === 'VERB' && (/تُ$/.test(T[w.head - 1].t) || F.has(T[w.head - 1].t, 'per1') > 0.9) ? { ...w, role: 'obj', sure: Math.max(w.sure, 0.8) } : w));
	// "أطلع زيري ريمة": one name is who did it and the other is who it was done to, where the English says so.
	if (l === 'ar' && en) {
		const er = en.read.findIndex((w) => !w.head);
		const { e1, tl } = bridge(en.read, T, en.pairs, l);
		const says = (at: number, role: string) => en.pairs.some(([i, j]) => tl.get(j) === at && e1.has(i) && en.read[e1.get(i)!].head === er + 1 && en.read[e1.get(i)!].role === role);
		T = T.map((w, i) => (w.pos === 'PROPN' && w.head === i && ['flat', 'nmod', 'compound'].includes(w.role) && T[i - 1].role === 'nsubj' && says(i, 'obj') && says(i - 1, 'nsubj') ? { ...w, role: 'obj', head: T[i - 1].head, sure: 0.9 } : w));
	}
	// "أذكى شخص", "the cleverest person": the noun belongs to the word before it.
	if (l === 'ar') T = T.map((w, i) => (w.role === 'obj' && w.head === i && T[i - 1].pos === 'ADJ' ? { ...w, role: 'nmod' } : w));
	// "تو بازار", "at the market": where the English says no "you", "تو" is "in".
	if (l === 'fa' && en && !en.read.some((w) => /^(you|yours|yourself|yourselves)$/i.test(w.t)))
		T.forEach((w, i) => {
			const n = T[i + 1];
			if (w.t !== 'تو' || w.pos !== 'PRON' || n?.pos !== 'NOUN') return;
			const v = T.findIndex((x) => !x.head);
			T = T.map((x, k) => (k === i ? { ...x, pos: 'ADP', role: 'case', head: i + 2 } : k === i + 1 && v !== k ? { ...x, role: 'obl', head: v + 1 } : x));
		});
	// "Likes to annoy me lately", "is immune to it nowadays": it says when of the whole sentence.
	if (l === 'en') {
		const r = T.findIndex((w) => !w.head);
		const last = T.findLastIndex((w) => w.pos !== 'PUNCT');
		if (r >= 0 && last !== r && /^(lately|nowadays|recently)$/i.test(T[last]?.t ?? '') && !T.some((w) => w.head === last + 1)) T = T.map((w, i) => (i === last ? { ...w, head: r + 1, role: 'advmod', pos: 'ADV', sure: Math.max(w.sure, 0.8) } : w));
	}
	const kids = below(T);
	return T.map((w, i) => {
		const low = l === 'ar' ? bare(w.t) : w.t.toLowerCase();
		if (!['amod', 'nmod', 'flat', 'appos', 'compound', 'acl', 'xcomp', 'obj', 'dep', 'iobj', 'lvc'].includes(w.role)) return w.role === 'advmod' && TIMES[l].test(low) && w.head && T[w.head - 1].pos === 'VERB' ? { ...w, sure: Math.max(w.sure, 0.7) } : w;
		const k = kids[i + 1];
		// "Tutta la notte": how long, and nothing that is done.
		if (l === 'it' && w.role === 'obj' && /^(notte|giorno|giornata|sera|serata|mattina|mattinata|settimana|mese|anno|estate|inverno|vita)$/.test(low) && k.some((c) => /^tutt[oa]$/i.test(T[c - 1].t)) && !k.some((c) => /^(mi|tu|su|nostr|vostr)[oa]$/i.test(T[c - 1].t))) return { ...w, role: 'obl' };
		// "الليلة الماضية", "next week": said of no thing.
		const last = l === 'ar' && /^(الليلة|السنة|الأسبوع|الشهر|العام)$/.test(low) && k.length === 1 && /^(الماضي|الماضية|القادم|القادمة|المقبل|المقبلة)$/.test(bare(T[k[0] - 1].t));
		if (!last && (!TIMES[l].test(low) || k.length)) return w;
		let h = w.head;
		for (let n = 0; n < T.length && T[h - 1].head && !['VERB', 'AUX'].includes(T[h - 1].pos); n++) h = T[h - 1].head;
		return { ...w, head: h, role: last ? 'obl' : 'advmod', pos: last ? w.pos : 'ADV', sure: Math.max(w.sure, 0.7) };
	});
}
/** The form an Arabic verb takes in front of who it is about: "يلعبون" → "يلعب", "كانوا" → "كان"; null where it stays or can't be told. */
function single(v: string, F: ArabicForms): string | null {
	const m = /^(.*..)(ون(?=(ه|ها|هم|نا|ني|ك|كم)$)|ون$|وا$|و(?=(ه|ها|هم|نا|ني|ك|كم)$))(.*)$/.exec(v);
	if (!m || F.has(v.replace(/^س(?=[يتنأ])/, ''), 'vs') > 0.5) return null;
	const [, stem, , , , tail] = m;
	const ok = (w: string) => ['', 'س'].some((a) => (!a || w.startsWith(a)) && F.has(w.slice(a.length), 'V') > 0.9 && (F.has(w.slice(a.length), 'vs') > 0.9 || w.endsWith('أ')) && F.has(w.slice(a.length), 'per3') > 0.3);
	const w = [stem, stem + 'ي', stem + 'و', stem + 'ى'].find(ok);
	return w ? (tail && w !== stem ? null : w + tail) : null;
}
/** Little words that stand with the part behind them, however the reader cut them. */
function settle(p: { T: Read[]; list: Piece[] }, l: Lang, en?: Side): string | null {
	const { T, list } = p;
	const w = (at: number) => bare(T[at - 1].t);
	// "House | number fifty".
	for (let i = 0; i + 1 < list.length; i++) {
		const [a, b] = [list[i], list[i + 1]];
		if (b.at.length > 1 && b.at[0] === a.at.at(-1)! + 1 && /^(رقم|شماره|شمارهٔ|numero|number)$/i.test(T[b.at[0] - 1].t) && 'SOPTNR'.includes(a.k)) list.splice(i--, 2, { ...a, at: [...a.at, ...b.at] });
	}
	// "لدى | سامي": a preposition alone goes with what follows it.
	for (let i = 0; i + 1 < list.length; i++) {
		const [a, b] = [list[i], list[i + 1]];
		if (a.at.length === 1 && ALONE[l].test(T[a.at[0] - 1].t.toLowerCase()) && b.at[0] === a.at[0] + 1 && 'SOPTNR'.includes(b.k)) list.splice(i, 2, { ...b, k: 'P', at: [...a.at, ...b.at], about: 'other' });
	}
	if (l === 'fa')
		for (let i = 0; i + 1 < list.length; i++) {
			const [a, b] = [list[i], list[i + 1]];
			if (b.k !== 'V' || b.at[0] !== a.at.at(-1)! + 1) continue;
			// "به دنیا آمدن", to be born; "… توصیه | می‌کنم": a bare "do" takes what it does from the word before it.
			const born = a.at.length === 2 && T[a.at[0] - 1].t === 'به' && T[a.at[1] - 1].t === 'دنیا';
			const bare = b.at.length === 1 && /^(ن?می[\u200c ]?)?ن?(کرد|کن)/.test(T[b.at[0] - 1].t) && !/^(را|رو)$/.test(T[a.at.at(-1)! - 1].t) && 'PT'.includes(a.k);
			if (born || bare) list.splice(i--, 2, { ...b, at: [...a.at, ...b.at] });
		}
	// "رفت و آمد", coming and going, is a noun.
	if (l === 'fa' && /رفت و آمد/.test(list.flatMap((x) => x.at).sort((a, b) => a - b).map((a) => T[a - 1].t).join(' ')) && list.some((x) => x.k === 'V' && x.at.some((a) => T[a - 1].t === 'رفت'))) return 'words left over';
	if (l === 'fa') for (let i = 0; i + 1 < list.length; i++) if (list[i + 1].k === 'V' && /^ن?می\u200cورز/.test(T[list[i + 1].at[0] - 1].t) && T[list[i].at.at(-1)! - 1].t === 'عشق') list.splice(i, 2, { ...list[i + 1], at: [...list[i].at, ...list[i + 1].at] });
	if (l === 'fa') return list.some((x) => x.at.some((a) => a > 1 && /^(اما|ولی|لیکن)$/.test(T[a - 1].t)) && !'X'.includes(x.k)) ? 'more than one sentence' : null;
	if (l === 'en' && T.some((w, i) => i && w.t.toLowerCase() === 'better' && /(^had|['’]d)$/i.test(T[i - 1].t))) return 'words left over';
	if (l === 'en') {
		const low = (x: Piece) => x.at.map((a) => T[a - 1].t.toLowerCase()).join(' ');
		for (let i = 0; i + 1 < list.length; i++) {
			const [a, b] = [list[i], list[i + 1]];
			if (b.at[0] !== a.at.at(-1)! + 1) continue;
			// "two hours | a day", "twice as often | as adults", "all | through the night", "in | such a thing": one thing.
			const [x, y] = [low(a), low(b)];
			if (('TP'.includes(a.k) && /^(a|an|per|each|every) (day|week|month|year|hour|minute|night)$/.test(y)) || (/\bas \w+$/.test(x) && /^as\b/.test(y)) || (/^(twice|\w+ times|just|almost|nearly|not)$/.test(x) && /^as\b/.test(y)) || (x === 'all' && !'VKB'.includes(b.k)) || (/^(in|on|by|into|about|over|through)$/.test(x) && /^(such|a|an|the|this|that|my|your|his|her|our|their)\b/.test(y))) {
				list.splice(i, 2, { ...a, at: [...a.at, ...b.at], h: x === 'all' || a.at.length === 1 ? b.h : a.h, k: a.k === 'T' && b.k === 'P' ? 'P' : a.k });
				i = Math.max(-1, i - 2);
			}
		}
	}
	// "Passare del tempo": time that is spent.
	if (l === 'it' && !list.some((x) => x.k === 'O')) for (const x of list) if ('PT'.includes(x.k) && /^del tempo$/i.test(x.at.map((a) => T[a - 1].t).join(' '))) x.k = 'O';
	if (l !== 'ar') return null;
	for (let i = 0; i < list.length; i++) {
		const [a, b] = [list[i], list[i + 1]];
		const last = a.at.at(-1)!;
		// "مصير روما هو | غزو العالم": "هو" opens what is said of it.
		if (b && 'NV'.includes(b.k) && !(T[b.h - 1].pos === 'VERB') && a.at.length > 1 && 'SK'.includes(a.k) && /^(هو|هي|هم|هما|هن)$/.test(w(last)) && b.at[0] === last + 1) {
			a.at = a.at.slice(0, -1);
			if (a.h === last) a.h = a.at.at(-1)!;
			b.at = [last, ...b.at];
		}
		// "كان لدي": what someone has follows it.
		if (b && 'KV'.includes(a.k) && b.at.length === 1 && HAS.test(w(b.at[0])) && /^(كان|كانت|يكون|تكون|ليس|ليست|يكن|تكن|سيكون|ستكون)$/.test(w(last)) && b.at[0] === last + 1 && list.some((x) => 'SC'.includes(x.k))) {
			list.splice(i, 2, { ...a, k: 'V', at: [...a.at, ...b.at] });
			i--;
			continue;
		}
		// "ما هو", "عادة ما", "ليس لدي": one thing.
		const whole = a.at.length === 1 && b && ((/^(ما|من|ها)$/.test(w(last)) && /^(هو|هي|هم|هما|نحن|أنا|أنت)$/.test(w(b.at[0]))) || (/^(عادة|غالبا|كثيرا|نادرا|دائما)$/.test(w(last)) && w(b.at[0]) === 'ما') || ('TP'.includes(a.k) && /^(ليس|ليست)$/.test(w(last))));
		if (whole && b.at[0] === last + 1) {
			list.splice(i, 2, { ...b, at: [...a.at, ...b.at], k: a.k === 'W' && b.k !== 'V' ? 'W' : b.k });
			i--;
			continue;
		}
		// "عادة إبقاء الباب مفتوحا" is a habit, not "usually".
		if (a.k === 'T' && a.at.length === 1 && w(last) === 'عادة' && en && !en.read.some((x) => /^(usual|general|normal|typical|ordinar|common|used$|tend)/i.test(x.t))) return 'words left over';
	}
	return null;
}
/** English words that only say all with the phrase behind them: "rich in", "afraid of". */
const FULL_OF = /^(rich|full|sensitive|afraid|aware|proud|fond|capable|worthy|similar|close|immune|junior|senior)$/i;
const GOVERNS = /^((base|rel|depend|insist|focus)\w* (on|upon)|(remind|accus|convinc|consist|think|thought)\w* of|(confus|deal|dealt|furnish|provid|fill|cover|compar|agre|help|express|satisf)\w* with|(car|search|wait|ask|look|pay|paid)\w* for|(revel|believ|succeed|engag|result)\w* in|(listen|belong|agree|object|refer|admit|lead|led)\w* to|(laugh|look|point|stare|glanc|threw|throw|yell|shout)\w* at|(suffer|recover|differ|prevent|stop)\w* from)$/i;
const WANTS = /^(س|ف)?[يتنأ](ستطيع|حاول|ريد|نوي|قرر|ود|واصل|فضل|مكن)/;
const ALONE: Record<Lang, RegExp> = { ar: /^(لدى|عند|في|على|إلى|من|عن|مع|بين)$/, fa: /^(به|از|با|در|بر|برای)$/, it: /^(di|a|da|in|con|per|tra|fra)$/, en: /^(of|at|from|with|for)$/ };
const HAS = /^(بإمكاني|بإمكانك|بإمكانه|بإمكانها|بإمكاننا|بإمكانهم|بإمكانكم|بوسعي|بوسعك|بوسعه|بوسعها|بوسعنا|لدي|لديه|لديها|لديك|لديكم|لديهم|لدينا|عندي|عنده|عندها|عندك|عندكم|عندهم|عندنا|له|لها|لهم|لك|لكم|لنا|لي)$/;
const HELLO = /^(مرحبا|حسنا|أهلا|نعم|كلا|شكرا|أوه|آه|اللعنة|تبا|عفوا|hi|hello|hey|yes|no|well|oh|ah|aha|hah|ha|wow|hmm|ouch|ciao|sì|beh|sai|grazie|سلام|بله|نه|ممنون)$/i;
export function plan(T_: Read[], l: Lang, know: Knowledge, en?: Side, loose = false): (Plan & { T: Read[] }) | string {
	const T = steady(T_, l, know, en);
	const roots = T.flatMap((w, i) => (w.head ? [] : [i + 1]));
	if (!roots.length) return 'no main word';
	const end: number[] = [];
	for (let q = T.length; q && SIGN.test(T[q - 1].t); q--) end.unshift(q);
	const own = T.map((_, i) => i + 1).filter((p) => !end.includes(p));
	if (own.some((p) => /^[.!?؟…:;؛()-]$/.test(T[p - 1].t) || /^[()[\]]$/.test(T[p - 1].t))) return 'more than one sentence';
	const p = pieces(T, roots[0], own, l, know, loose);
	if (!p) return 'words left over';
	// What is quoted moves as a whole.
	const quotes = own.filter((q) => /^["«»“”]$/.test(T[q - 1].t));
	if (quotes.length && (quotes.length % 2 || quotes.some((q, i) => i % 2 === 0 && !p.list.some((x) => x.at.length > 2 && x.at.includes(q) && x.at.includes(quotes[i + 1]))))) return 'more than one sentence';
	const odd = settle(p, l, en);
	if (odd) return odd;
	const doubt = { firm: false };
	const mixed = en && l !== 'en' ? checked(p, l, know, en, doubt) : false;
	const inN = p.list.find((x) => x.k === 'N' && x.at.length <= 2 && x.at.some((q) => ASKS[l].has(l === 'ar' ? bare(T[q - 1].t) : T[q - 1].t.toLowerCase())));
	if (inN && p.list.some((x) => x.k === 'B')) inN.k = 'W';
	const asks = p.list.some((x) => x.k === 'W') || (l === 'en' && end.some((e) => /[?؟]/.test(T[e - 1].t)));
	return { T: p.T, pieces: p.list, root: p.root, nominal: p.nominal, asks, mixed: mixed || p.list.some((x) => 'SO'.includes(x.k) && x.sure < 0.45), firm: doubt.firm, end, signs: p.signs };
}

/* ---- What a language forbids ---- */

interface Seen {
	l: Lang;
	T: Read[];
	p: Plan;
	F: ArabicForms | null;
	know: Knowledge;
	en?: Side;
	says: (piece: number) => string | undefined;
	/** Arabic verbs that lose their plural in front of who they are about, by their place. */
	lone?: Record<number, string>;
	/** These are the parts of a clause. */
	inside?: boolean;
	/** Every order passes: something else judges them. */
	free?: boolean;
}
const words = (x: Piece, T: Read[]) => x.at.map((p) => T[p - 1].t);
const pron = (x: Piece, T: Read[]) => x.at.length === 1 && T[x.h - 1].pos === 'PRON';
const CLAUSE = 'CAX';
const TAG = /^(vero|giusto|no|eh|ok|right|okay|huh|نه|درسته|أليس|صحيح)$/i;
const TOO: Record<Lang, RegExp> = { it: /\b(troppo|troppa|troppi|troppe|abbastanza|così|talmente)\b/i, en: /\b(too|enough|so)\b/i, fa: /(آنقدر|آن\u200cقدر|خیلی|زیادی)/, ar: /(جدا لدرجة|كفاية)/ };

/** An Arabic word with "and" written onto its front, which opens the sentence whatever else moves. */
export function opensWithAnd(w: Read, F: ArabicForms | null): boolean {
	const t = bare(w.t);
	const verb = w.pos === 'VERB' && !!F;
	return /^و(قد|لقد)$|^وس[يتنأ]./.test(t) || (/^و..../.test(t) && verb && F.has(t, 'V') < 0.3) || (/^و[يتنأ]../.test(t) && verb && F.has(t.slice(1), 'V') > 0.9) || (/^و../.test(t) && !!F && F.has(t, 'conj') > 0.5);
}

/** Whether the parts can stand in this order. `q` holds places in `p.pieces`. */
function allowed(q: number[], s: Seen): boolean {
	if (s.free) return true;
	const { l, T, p } = s;
	const P = p.pieces;
	const at = (k: string) => q.findIndex((i) => k.includes(P[i].k));
	const [S, O, V, K, B, N, C, W] = [at('S'), at('O'), at('V'), at('K'), at('B'), at('N'), at('C'), at('W')];
	const was = (k: string) => P.findIndex((x) => k.includes(x.k));
	// What opens a sentence, and a second sentence, stay where they are.
	for (let i = 0; i < q.length; i++) {
		const x = P[q[i]];
		if ('JQ'.includes(x.k) && q[i] !== i) return false;
		// "Being with her grandson makes her happy": what tells which one it is can't jump over the verb.
		if (x.loose === 'S' && (l === 'en' || l === 'ar') && V >= 0 && was('S') < was('V') && i > V) return false;
		if (x.loose === 'S' && (l === 'en' || l === 'ar') && N >= 0 && V < 0 && was('S') < was('N') && i > N) return false;
		if (l === 'en' && q[i] !== i && x.at.length === 1 && /^(back|up|down|away|out|off|home)$/.test(T[x.at[0] - 1].t.toLowerCase()) && x.k === 'T') return false;
		// "I saw a man coming toward me": it is he who came. "It is polite of her to write".
		if (l === 'en' && x.k === 'A' && i < q[i]) {
			const w = T[x.at[0] - 1].t.toLowerCase();
			const comma = p.signs.some((c) => c < x.at[0] && c > P[q[i] - 1]?.at.at(-1)!);
			if (/ing$/.test(w) && !comma && P[q[i] - 1]?.k === 'O') return false;
			if (w === 'to' && N >= 0) return false;
		}
		// "Ciao, …": the greeting stays in front.
		if (!q[i] && i && x.at.length === 1 && P.length > 1 && P[1].at[0] > x.at[0] + 1 && HELLO.test(bare(T[x.at[0] - 1].t))) return false;
		// "او او": the same word twice running says nothing clear.
		if (i && q[i - 1] !== q[i] - 1 && T[x.at[0] - 1].t === T[P[q[i - 1]].at.at(-1)! - 1].t) return false;
		if (x.k === 'X' && q[i] !== i) return false;
		if (x.held && ((P[q[i] - 1] && q[i - 1] !== q[i] - 1) || (q[i] + 1 < P.length && q[i + 1] !== q[i] + 1))) return false;
		if (x.k === 'E' && i !== q[i] && i !== 0 && i !== q.length - 1) return false;
		// "…, vero?", "…, right?": it closes the question.
		if (x.k !== 'X' && q[i] === P.length - 1 && i !== q[i] && x.at.length <= 2 && TAG.test(words(x, T)[0]) && p.end.some((e) => /[?؟]/.test(T[e - 1].t))) return false;
		// "Troppo … per …": what is too much stands before what it is too much for.
		if (i !== q[i] && 'AP'.includes(x.k) && TOO[l].test(words(P[q[i] - 1] ?? x, T).join(' ')) && /^(per|da|to|for|که|تا|برای)$/i.test(words(x, T)[0])) return false;
		// After a clause, a part would belong to the clause.
		if (i && 'CAX'.includes(P[q[i - 1]].k) && q[i - 1] !== q[i] - 1 && !(x.k === 'E' && i === q.length - 1)) {
			if (!(P[q[i - 1]].k === 'A' && (i === 1 || (i === 2 && 'JQ'.includes(P[q[0]].k)))) && !(l === 'it' && x.k === 'S')) return false;
		}
		if (x.k === 'A' && i !== q[i]) {
			const first = ONLY_AFTER[l].has(bare(T[x.at[0] - 1].t.toLowerCase()));
			if (i < q[i] && first) return false;
			const edge = (l === 'it' && i === 1 && q.length > 2 && P[q[0]].k !== 'S') || i === q.length - 1 || i === 0 || (i === 1 && 'JQ'.includes(P[q[0]].k)) || (i === q.length - 2 && (P[q.at(-1)!].k === 'X' || (l === 'it' && P[q.at(-1)!].k === 'S')));
			if (!edge) return false;
		}
	}
	if (p.mixed) {
		const core = q.filter((i) => 'SOVKBNLRC'.includes(P[i].k));
		const turns = core.flatMap((i, n) => core.slice(0, n).filter((j) => j > i).map((j) => P[i].k + P[j].k));
		if (turns.length > (p.firm ? 1 : 0) || turns.some((x) => !/^(S[KV]|[KV]S)$/.test(x))) return false;
	}
	// "مگه …؟" opens what it asks.
	if (l === 'fa' && /^(مگه|مگر|آیا)$/.test(words(P[0], T)[0]) && q[0] !== 0) return false;
	if (l === 'fa' && q.some((i, n) => n < i && /^(مگه|مگر|آیا)$/.test(words(P[i], T)[0]))) return false;
	if (l === 'ar') {
		const first = bare(words(P[0], T)[0]);
		if (first === 'يا' || (first === 'ها' && q[0] !== 0)) return false;
		// "وأعطت": the "و" written on the first word keeps it first.
		if (q[0] !== 0 && opensWithAnd(T[P[0].at[0] - 1], s.F)) return false;
		// "أنني أريد" never opens, and "يجب أن": what one must do isn't done by the noun in between.
		if (q[0] !== 0 && /^(أنه|أنها|أنهم|أنني|أني|أنك|أننا|أن)$/.test(words(P[q[0]], T)[0])) return false;
		if (S > 0 && S > V && V >= 0 && was('S') < was('V') && /^(يجب|ينبغي|يمكن)$/.test(bare(T[p.root - 1].t))) return false;
		// "هل" opens, "هناك" comes before what is there, and "هو" never closes.
		if (first === 'هل' && q[0] !== 0) return false;
		const there = P.findIndex((x) => x.at.length === 1 && bare(T[x.h - 1].t) === 'هناك');
		if (there >= 0 && was('S') > there && S < q.indexOf(there)) return false;
		if (q.at(-1) !== P.length - 1 && /^(هو|هي)$/.test(bare(words(P[q.at(-1)!], T).at(-1)!))) return false;
		// Nothing but who it is about goes before "لقد", or before the word that asks.
		const open = q.findIndex((i) => P[i].k === 'W' || /^(لقد|ولقد)$/.test(bare(words(P[i], T)[0])));
		if (open > 0 && q.slice(0, open).some((i, n) => i !== n && P[i].k !== 'S')) return false;
		if (open > 0 && P[q[open]].k !== 'W' && q.slice(0, open).some((i, n) => i !== n)) return false;
		// "سرق سيارة فاضل" would be "stole Fadel's car".
		if (S > 0 && O === S - 1 && !definite(T, P[q[O]].at) && T[P[q[O]].at.at(-1)! - 1].pos === 'NOUN' && !/[\u064b\u064c\u064d]$|ا$/.test(words(P[q[O]], T).at(-1)!)) return false;
		for (let i = 0; i < q.length; i++) if (P[q[i]].k === 'T' && /^(لطالما|طالما|قلما|كثيراما|ربما|كم)$/.test(bare(words(P[q[i]], T)[0])) && !(P[q[i + 1]]?.k === 'V' || (i === q[i] && q[i + 1] === q[i] + 1))) return false;
		// "إذا … فأنت …": the "ف" ties the second half behind the first.
		if (P[0].k === 'A' && q[0] !== 0 && /^ف/.test(words(P[1], T)[0])) return false;
		if (P[0].k === 'A' && /^ف/.test(words(P[1], T)[0]) && q[1] !== 1) return false;
	}
	const M = (i: number) => 'PT'.includes(P[q[i]].k);
	const len = (i: number) => P[q[i]].at.length;
	const H = V >= 0 ? V : N;
	const between = (a: number, b: number) => q.slice(Math.min(a, b) + 1, Math.max(a, b)).map((i) => P[i]);
	const moved = (i: number) => q[i] !== i;
	// At most two phrases in front, and none that only completes another word.
	const top = Math.min(...[S, O, V, K, B, N, C, W, at('R'), at('L')].filter((x) => x >= 0));
	const front = q.slice(0, top).filter((i) => 'PT'.includes(P[i].k));
	const had = P.findIndex((x) => !'PTJQE'.includes(x.k));
	const new_ = front.filter((i) => i > had);
	if (new_.length > (l === 'fa' ? 2 : 1) || (new_.length && front.length > (l === 'fa' ? 3 : 2))) return false;
	if (W >= 0 && !asking(q, s, S, V >= 0 ? V : N, W, B)) return false;
	const R = at('R');
	if (R >= 0 && l !== 'fa' && (R < H || (O >= 0 && R < O && was('R') > was('O')))) return false;

	if (l === 'it') {
		// "Gioca bene": how well, much or little stays behind; "appena fatto" stays with what was made.
		if (q.some((i, n) => n < i && ((P[i].k === 'T' && P[i].at.length === 1 && /^(bene|male|molto|troppo|tanto|poco|meglio|peggio|piano|forte)$/.test(words(P[i], T)[0].toLowerCase()) && (n === 0 || n < Math.min(...[V, B, N].filter((x) => x >= 0)))) || (i > 0 && P[i].at.length > 1 && /^appena$/i.test(words(P[i], T)[0]) && P[i - 1].at.at(-1) === P[i].at[0] - 1 && ['NOUN', 'PROPN'].includes(T[P[i].at[0] - 2].pos))))) return false;
		if (O >= 0) {
			if (O < V && !(was('O') < was('V'))) return false;
			if (O > V) {
				const mid = between(V, O);
				if (mid.length > 1) return false;
				if (mid[0]?.k === 'S' && !(pron(mid[0], T) || was('S') > was('V'))) return false;
				if (mid[0] && !'SPTA'.includes(mid[0].k)) return false;
				if (mid[0]?.k === 'P' && mid[0].at.length > Math.max(4, P[q[O]].at.length + 1)) return false;
			}
		}
		// "Mettere in pratica", "dare per scontato": the saying stays behind its verb.
		const fixed = q.findIndex((i) => 'PTR'.includes(P[i].k) && FIXED.test(words(P[i], T).join(' ')));
		if (fixed >= 0 && V >= 0 && was('V') < q[fixed] && (fixed < V || between(V, fixed).some((x) => x.k !== 'O'))) return false;
		// "È difficile capirlo": what is judged can open the sentence.
		if (C === 0 && B >= 0 && S < 0 && was('C') > was('N') && /..[aei]r(e|mi|ti|ci|vi|lo|la|li|le|si|ne)$/.test(words(P[q[C]], T)[0].toLowerCase()) && q.every((i, n) => !n || i === n - 1)) return true;
		// "È diventata la fetta di pane stantia": what someone became stands beside the verb.
		if (R >= 0 && V >= 0 && S > V && S < R && was('S') < was('V') && !pron(P[q[S]], T)) return false;
		if (C >= 0 && (C < H || between(H, C).some((x) => 'O'.includes(x.k) && was('C') < was('O')))) return false;
		if (C >= 0 && between(H, C).some((x) => x.k === 'S' && !pron(x, T) && was('S') < was('VN'))) return false;
		if (B >= 0 && N >= 0) {
			if (N < B && T[P[q[N]].h - 1].pos === 'ADV') return false;
			if (N < B && !(S === B + 1 && S === q.length - 1 && P.length <= 4 && N === B - 1)) return false;
			if (between(B, N).some((x) => x.k !== 'T' && !(x.k === 'P' && x.about === 'time') && !(x.k === 'S' && pron(x, T)))) return false;
			if (between(B, N).length > 1) return false;
			if (S >= 0 && S > B && S < N && was('S') < was('B')) return false;
		}
		const h = Math.min(...[V, B, N].filter((x) => x >= 0));
		const h0 = was('VBN');
		if (S >= 0 && (moved(S) || S < h !== was('S') < h0)) {
			if (S < h) {
				const mid = between(S, h);
				if (mid.length > 1 || mid.some((x) => !'TW'.includes(x.k))) return false;
			} else {
				const vague = /^(che|niente|nessuno|nessuna|tutto|qualcuno|qualcosa|chi|chiunque|ciò|si)$/.test(words(P[q[S]], T)[0].toLowerCase());
				if (vague && was('S') < was('VB')) return false;
				const after = q.slice(S + 1).map((i) => P[i]);
				if ((O >= 0 || C >= 0) && S > V && V >= 0 && after.some((x) => x.k !== 'X') && !pron(P[q[S]], T) && was('S') < was('V')) return false;
				if (B >= 0 && S > N && after.some((x) => 'CAP'.includes(x.k))) return false;
			}
		}
		return true;
	}
	if (l === 'en') {
		const h = Math.min(...[V, B, N].filter((x) => x >= 0));
		// "Come here": of a command, only when or after what can stand in front.
		if (S < 0 && V >= 0 && W < 0 && q.some((i, n) => n < V && i > was('V') && P[i].about !== 'time' && !'AE'.includes(P[i].k))) return false;
		// "Is your watch correct?"
		if (B >= 0 && was('B') < was('S') && q.filter((i) => 'BSN'.includes(P[i].k)).some((i, n, a) => n && i < a[n - 1])) return false;
		if (S >= 0 && S > h && was('S') < was('VB')) {
			// "The leader is Tom", "on the hill stands a castle".
			if (B >= 0) {
				if (q.some((i) => 'PT'.includes(P[i].k)) || C >= 0 || N > B || S !== B + 1 || !turns(s)) return false;
			} else if (O >= 0 || C >= 0 || S !== V + 1 || V === 0 || P[q[V - 1]].about !== 'place' || P[q[V]].at.length > 1 || S !== q.length - 1 || pron(P[q[S]], T) || !STANDS.has(words(P[q[V]], T)[0].toLowerCase())) return false;
		} else if (S >= 0 && was('S') > was('VB') && S < h) return false;
		if (S >= 0 && V >= 0 && was('S') === was('V') + 1 && S !== V + 1) return false;
		if (S >= 0 && B >= 0 && was('S') === was('B') + 1 && S !== B + 1) return false;
		if (B >= 0 && N >= 0 && N < B && !(S > B)) return false;
		if (O >= 0 && (O < V) !== was('O') < was('V')) return false;
		// "Turn off the light", "turn the light off".
		// "Wrote Layla a letter": of two objects, who gets it stands first.
		const both = q.filter((i) => P[i].k === 'O');
		if (both.length > 1 && both.some((i, n) => n && i < both[n - 1])) return false;
		const L = at('L');
		if (L >= 0 && !(O >= 0 && (L === V + 1 || (L === O + 1 && len(O) <= 5)))) return false;
		if (L >= 0 && moved(L) && pron(P[q[O]], T)) return false;
		// "She looks pretty": what she looks stands right behind.
		const J = q.findIndex((i) => (T[P[i].h - 1].pos === 'ADJ' || (V >= 0 && LINKS.test(words(P[q[V]], T).at(-1)!) && !/ly$/.test(T[P[i].h - 1].t) && P[i].k === 'T' && P[i].about !== 'time')) && P[i].at.length <= 3 && P[i].at[0] === P[was('V')]?.at.at(-1)! + 1 && !'VNS'.includes(P[i].k));
		if (V >= 0 && J >= 0 && J !== V + 1) return false;
		if (O >= 0 && O > V && between(V, O).some((x) => x.k !== 'L') && !P.slice(was('V') + 1, was('O')).some((x) => x.k !== 'L')) return false;
		if (C >= 0 && (C < H) !== was('C') < was('VN')) return false;
		if (C >= 0 && between(H, C).some((x) => 'PT'.includes(x.k)) && !P.slice(Math.min(was('VN'), was('C')) + 1, Math.max(was('VN'), was('C'))).some((x) => 'PT'.includes(x.k))) return false;
		for (let i = 0; i < q.length; i++) {
			if (!M(i) || !moved(i)) continue;
			const x = P[q[i]];
			const w = words(x, T)[0].toLowerCase();
			if (i < h && x.k === 'P' && (s.inside || (/^(from|of|with|for|to)$/.test(w) && V >= 0 && words(P[q[V]], T)[0].toLowerCase() === 'there'))) return false;
			// "In from Algiers", "from the flowers", "to Mary", "on the hook" of "put": these hold on to the verb or its object.
			if (i < h && x.k === 'P' && x.about !== 'time' && (T[x.at[1] - 1]?.pos === 'ADP' || (/^(from|to|into|onto|about|under)$/.test(w) && O >= 0) || (w === 'like' && V >= 0 && LINKS.test(words(P[q[V]], T).at(-1)!)) || (V >= 0 && O >= 0 && /^(put|puts|putting|place|places|placed|set|sets|lay|laid)$/i.test(words(P[q[V]], T).at(-1)!)))) return false;
			// "Is based on", "reminded her of": the verb asks for that word.
			if (i < h && x.k === 'P' && (w === 'of' || w === 'like' || /^in love$/i.test(words(x, T).slice(0, 2).join(' ')) || (V >= 0 && GOVERNS.test(words(P[q[V]], T).at(-1)! + ' ' + w)) || (V >= 0 && /^(end|ends|ended|ending|wound)$/.test(words(P[q[V]], T).at(-1)!.toLowerCase())))) return false;
			if (i < h && x.k === 'T' && T[x.h - 1].pos === 'ADJ') return false;
			if (i < h && front.length > 1) return false;
			if (B >= 0 && N >= 0 && i > B && i < N && x.k === 'P') return false;
			// A question without a word that asks opens with its verb.
			if (i < h && p.asks && W < 0 && (S < 0 || S > Math.min(...[V, K, B].filter((y) => y >= 0)))) return false;
			if (i < h && x.loose === 'N' && T[P[was('N')]?.h - 1]?.pos === 'NOUN') return false;
			// "Only the manufacturer …" says something else.
			if (x.at.length === 1 && /^(only|too|either|just|even)$/.test(w)) return false;
			// "Smarter than humans".
			if (w === 'than' && q[i - 1] !== q[i] - 1) return false;
			if (C >= 0 && i > C && x.about !== 'time' && was('C') > q[i]) return false;
			// "Was drastically shortened", not "drastically was shortened".
			if (S >= 0 && i > S && i < h && /ly$/.test(w) && V >= 0 && P[q[V]].at.length > 1 && !/^(probably|certainly|usually|normally|generally|really|finally|apparently|obviously|clearly|actually)$/.test(w)) return false;
			// "On him, Sami doesn't have his gun".
			if (i < h && x.k === 'P' && x.at.length === 2 && /^(me|you|him|her|it|us|them)$/i.test(words(x, T)[1]) && !/^(for|to|without|after|before|behind|above|below)$/.test(w)) return false;
			// "Remember Walid as a boy": it is he who was one.
			if (i < h && x.k === 'P' && w === 'as' && O >= 0 && !pron(P[q[O]], T)) return false;
			if (i < h && x.about === 'other' && !((x.k === 'P' && (O >= 0 || (V >= 0 && words(P[q[V]], T)[0].toLowerCase() === 'there'))) || /^(because|due|despite|without|thanks|instead|according|like|unlike)$/.test(w) || (x.k === 'T' && /ly$/.test(w)))) return false;
			if (i < h && x.about === 'place' && V >= 0 && O < 0 && words(P[q[V]], T)[0].toLowerCase() !== 'there' && NEEDS_PLACE.has(words(P[q[V]], T).at(-1)!.toLowerCase())) return false;
			// "Has completely recovered", "didn't explicitly answer": how far or how, not about the whole sentence.
			if (x.at.length === 1 && i < q[i] && i < h + 1 && DEGREE.test(w)) return false;
			if (x.at.length === 1 && x.loose && i < h && V >= 0 && words(P[q[V]], T).some((y) => /^not$|n['’]t$/i.test(y))) return false;
			// "He has never …", not "he studies never"; "always" can also close.
			if (x.at.length === 1 && q[i - 1] !== q[i] - 1 && /^(always|never|ever|just|hardly|barely|scarcely|rarely|seldom|almost)$/.test(w) && !(i === h - 1 && N < 0) && !(w === 'always' && (i === q.length - 1 || (B >= 0 && i === B + 1)))) return false;
			const other = (y?: Piece) => y?.k === 'P' && y.about === 'other';
			if (i && other(x) && other(P[q[i - 1]]) && q[i - 1] !== q[i] - 1) return false;
			const inner = S >= 0 && i > S && i < Math.max(h, N);
			if (inner && !(len(i) === 1 && (/ly$/.test(w) || x.about === 'adverb' || ['now', 'still', 'also', 'always', 'never'].includes(w)))) return false;
		}
		return true;
	}
	if (l === 'ar') {
		const F = s.F;
		const main = bare(T[p.root - 1].t);
		const sub = S >= 0 ? P[q[S]] : null;
		const h = K >= 0 ? K : V;
		// "لدي حلم": what someone has follows, and "كان" stands right before it.
		if (H >= 0 && HAS.test(main)) {
			if (S >= 0 && S < H && (!definite(T, sub!.at) || /^(ما|من|شيء)$/.test(words(sub!, T)[0]))) return false;
			if (K >= 0 && K !== H - 1) return false;
		}
		// "هناك القليل من …": what there is follows.
		if (H >= 0 && S >= 0 && S < H && main === 'هناك') return false;
		if (H >= 0 && S > H && /^(هو|هي|هم|هما|هن)$/.test(words(P[q[H]], T)[0])) return false;
		// "لم يكن لدى سامي ملابس": whose it is stands beside the verb, and what it is follows.
		const whose = q.findIndex((i) => 'PT'.includes(P[i].k) && /^(لدى|عند)$/.test(bare(words(P[i], T)[0])));
		if (whose >= 0 && sub && !definite(T, sub.at) && (S < whose || (h >= 0 && whose !== h + 1 && whose !== h - 1))) return false;
		if (whose >= 0 && K + V > -2 && whose < (K >= 0 ? K : V) && was('PT') > was('KV') && P[q[whose]].at.length > 2 && /^(كان|كانت|يكن|تكن|يكون|تكون)$/.test(bare(words(P[q[K >= 0 ? K : V]], T).at(-1)!))) return false;
		// "فاعترف", "لنتوقف": tied to what came before, or a wish that opens.
		if (q.some((i, n) => n < i && /^ف/.test(words(P[i], T)[0]) && T[P[i].at[0] - 1].pos === 'VERB' && s.F && s.F.has(bare(words(P[i], T)[0]).slice(1), 'V') > 0.5)) return false;
		if (q[0] !== 0 && /^(و|ف)?لن[^ا]../.test(bare(words(P[0], T)[0])) && T[P[0].at[0] - 1].pos === 'VERB') return false;
		// "منطقة القبائل ليست لديها حدود": the "ها" looks back at her.
		if (S > V && V >= 0 && was('S') < was('V') && words(P[q[V]], T).some((x) => /^(لدي|عند)(ه|ها|هم)$/.test(bare(x)))) return false;
		// "إنه …", "إنها …": only a time goes before.
		const eh = q.findIndex((i) => /^(و|ف)?إن(ه|ها|هم|هما|ني|نا|ك|كم|ي)$/.test(words(P[i], T)[0]));
		if (eh > 0 && q.slice(0, eh).some((i, n) => i !== n && P[i].about !== 'time')) return false;
		if (sub && h >= 0) {
			// "طالت الخسائر", "الخسائر طالت": for things, one verb form serves both.
			const plural = many(sub, T, F) && !(F && F.has(main, 'vf') > 0.4 && definite(T, sub.at) && !/(ون|ين|ان)$/.test(T[sub.h - 1].t) && !sub.at.some((p) => /..ون$/.test(bare(T[p - 1].t))) && !WOMEN.test(bare(T[sub.h - 1].t)) && !T.some((w) => w.head === sub.h && w.role === 'conj'));
			const crossed = S < h !== was('S') < (K >= 0 ? was('K') : was('V'));
			if (crossed) {
				if ((plural && !(S > h && s.lone?.[P[q[h]].h])) || (pron(sub, T) && !(K >= 0 && S === K + 1 && /^(هذا|هذه|ذلك|تلك)$/.test(words(sub, T)[0])))) return false;
				if (S < h && !(definite(T, sub.at) || s.says(sub.h) === 'PROPN' || (T[sub.h - 1].pos === 'PROPN' && T[sub.h - 1].surePos > 0.9 && sub.sure > 0.6))) return false;
				if (S < h && F && F.has(main, 'objpron') > 0.4 && O < 0 && was('S') > was('V') && cataphor(sub, T)) return false;
				if (S > h && F && F.has(main, 'objpron') > 0.4 && V >= 0 && K < 0 && !/(ني|نا|كم|ك)$/.test(main)) return false;
			}
			if (S < h && between(S, h).length) return false;
			if (S < h && crossed && /^لقد$/.test(bare(words(P[q[h]], T)[0]))) return false;
			if (K >= 0 && S > K && V >= 0 && S > V && moved(S) && between(V, S).length) return false;
		}
		if (K >= 0 && P[q[K]].about === 'place') {
			// "هناك … في …": what is there follows; only where or when can open it or stand between.
			if (q.slice(0, K).some((i) => !'PTJQ'.includes(P[i].k))) return false;
			if (q.slice(K + 1, K + 2).some((i) => P[i].k === 'T')) return false;
			return q.filter((i) => 'SVNRC'.includes(P[i].k)).every((i, n, a) => !n || i > a[n - 1]) && (S < 0 || V < 0 || Math.abs(V - S) === 1);
		}
		if (K >= 0) {
			if (/^(ليس|ليست|ليسوا|لست|لسنا)$/.test(bare(words(P[q[K]], T)[0])) && K > 0 && 'PTO'.includes(P[q[K - 1]].k) && q[K - 1] !== q[K] - 1) return false;
			if (H >= 0 && K > H) return false;
			if (V >= 0 && T[p.root - 1].pos === 'VERB' && between(K, V).some((x) => x.k === 'P')) return false;
			if (between(K, H).some((x) => !'ST'.includes(x.k) && !(x.k === 'P' && (x.about !== 'other' || x.at.length < 4)))) return false;
			if (V < 0 && N >= 0 && S > N && moved(S) && between(N, S).length) return false;
		}
		if (V >= 0) {
			if (O >= 0 && O < V) return false;
			if (O >= 0 && S >= 0 && S > O && was('S') < was('O')) {
				if (!F || !clear(T, p.root, sub!.h, P[q[O]].h, F) || S !== O + 1) return false;
			}
			if (O >= 0 && O > V) {
				const mid = between(V, O).filter((x) => x.k !== 'S');
				if (mid.length > 1 || mid.some((x) => x.k === 'P' && x.at.length > P[q[O]].at.length + 2)) return false;
			}
			if (sub && S > V) {
				const mid = between(V, S).filter((x) => x.k !== 'O');
				if (mid.length > 1 || mid.some((x) => x.at.length > 4)) return false;
				if (mid.length && O >= 0 && O < S) return false;
			}
			if (C >= 0 && (C < V || (sub && S > C) || (O >= 0 && O > C && was('O') < was('C')))) return false;
		} else if (N >= 0) {
			if (C >= 0 && C < N && was('C') > was('N')) return false;
			if (sub && K < 0 && S > N !== was('S') > was('N')) {
				// "في البيت رجل": only a place can go before who or what is there.
				if (S > N && !(isPhrase(P[q[N]], T, l) && definite(T, sub.at))) return false;
				if (S < N && !definite(T, sub.at)) return false;
			}
			if (sub && K < 0 && S < N && between(S, N).length) return false;
			if (sub && K < 0 && S > N && between(N, S).some((x) => x.at.length > 3)) return false;
		}
		return true;
	}
	// Persian
	const verb = V >= 0 ? V : N;
	const tail = q.slice(verb + 1).map((i) => P[i]);
	const late = tail.filter((x) => !CLAUSE.includes(x.k) && x.k !== 'E');
	if (late.length > Math.max(1, P.slice(was('VN') + 1).filter((x) => !CLAUSE.includes(x.k) && x.k !== 'E').length)) return false;
	if (K > verb) return false;
	if (at('L') > verb) return false;
	if (K >= 0 && between(K, verb).some((x) => x.k === 'S')) return false;
	for (let i = 1; i < P.length; i++) if (/^به (نظر|یاد|دست|دنبال|خاطر|تاخیر|تأخیر|تعویق|پایان|ارث|وجود|قتل|انجام|اجرا|فروش|کار)( |$)/.test(words(P[i - 1], T).join(' ')) && P[i].k === 'V' && P[i - 1].at.length === 2 && q[q.indexOf(i) - 1] !== i - 1) return false;
	if (P[0].at.length === 2 && /^به نظر$/.test(words(P[0], T).join(' ')) && P[1]?.k === 'V' && q[q.indexOf(1) - 1] !== 0) return false;
	if (at('L') >= 0 && between(at('L'), verb).some((x) => x.k === 'S' || x.k === 'O')) return false;
	if (C >= 0 && C < verb && was('C') > was('VN')) return false;
	const ra = (x: Piece) => T[x.at.at(-1)! - 1].t.endsWith('را') || /^(رو|را)$/.test(T[x.at.at(-1)! - 1].t) || (x.k === 'O' && pron(x, T));
	for (let i = 0; i < q.length; i++) {
		const x = P[q[i]];
		if (x.k === 'O') {
			if (i > verb && was('O') < was('VN')) return false;
			// A bare object stays beside the verb.
			if (!ra(x) && i < verb && between(i, verb).some((y) => 'ST'.includes(y.k) || (y.k === 'P' && y.at.length > 1 && was('O') + 1 === was('VN')))) if (!(q[i] + 1 === q[i + 1])) return false;
		}
		if (x.k === 'R' && i !== verb - 1 && (moved(i) || was('R') === was('VN') - 1)) return false;
		if (x.k === 'S' && i > verb && moved(i) && x.at.length > 5) return false;
		if (x.k === 'S' && i > verb && CLAUSE.includes(tail[0]?.k ?? '') && tail[0]?.k !== 'X' && tail[0].k !== 'A') return false;
		// "به پلیس او" would be "to his police".
		if (i && pron(x, T) && moved(i) && q[i - 1] !== q[i] - 1) {
			const y = P[q[i - 1]];
			if (!ra(y) && ['NOUN', 'ADJ'].includes(T[y.at.at(-1)! - 1].pos) && y.about !== 'adverb' && y.about !== 'time' && !/^به طور/.test(words(y, T).join(' ')) && !(y.k === 'T' && y.at.length === 1) && !'VN'.includes(y.k)) return false;
		}
		if (x.k === 'T' && i > verb && moved(i) && x.about === 'other' && x.at.length === 1) return false;
	}
	return true;
}
const DEGREE = /^(completely|totally|fully|absolutely|entirely|utterly|thoroughly|partly|partially|largely|mostly|explicitly|deeply|badly|highly|extremely|strongly|greatly|severely|closely|directly|properly|correctly|well)$/;
const LINKS = /^(look|seem|feel|sound|smell|taste|stay|become|get)(s|ed|es)?$|^(felt|stayed|became|got|getting|looking|feeling)$/i;
const FIXED = /^(in (pratica|atto|moto|giro|scena|considerazione|discussione|dubbio|ordine|vendita|mente|piedi)|per (scontato|scontata|buono|buona|caso)|a (termine|posto|punto|fuoco|memoria)|al corrente|alla luce)\b/i;
const STANDS = set('stands stood sits sat lies lay hangs hung lives lived comes came appears appeared');
const isPhrase = (x: Piece, T: Read[], l: Lang) => x.at.some((p) => T[p - 1].role === 'case' && T[p - 1].head === x.h) || (l === 'ar' && /^(ب|ل)/.test(T[x.at[0] - 1].t) && T[x.h - 1].pos === 'NOUN' && x.at[0] === x.h);
/** "It" in front of what it stands for. */
const cataphor = (x: Piece, T: Read[]) => !x && !T;
/** Of these the verb says how many they are once it follows; of things it doesn't. */
const WOMEN = /^(ال)?(بنات|فتيات|سيدات|أمهات|أخوات|زوجات|طالبات|معلمات|ممرضات|عاملات|نساء|نسوة|طفلات|صديقات|موظفات|لاعبات|مسلمات|شابات|ابنات|جدات|عمات|خالات|أميرات|ملكات|راهبات)(ه|ها|هم|ي|نا|ك|كم)?$/;
function many(x: Piece, T: Read[], F: ArabicForms | null): boolean {
	const h = T[x.h - 1].t;
	const has = (k: 'p' | 'd' | 's') => F?.has(h, k) ?? 0;
	if (x.at.some((p) => ['و', 'أو'].includes(T[p - 1].t) || (T[p - 1].role === 'conj' && T[p - 1].head === x.h))) return true;
	// "التجار الأمازيغيون": the word that describes them says it.
	if (x.at.some((p) => T[p - 1].head === x.h && T[p - 1].role === 'amod' && (/..ون$/.test(bare(T[p - 1].t)) || (/..ين$/.test(bare(T[p - 1].t)) && !(F?.has(T[p - 1].t, 's')! > 0.5))))) return true;
	// A name is one, whatever its letters look like.
	if (T[x.h - 1].pos === 'PROPN' && T[x.h - 1].surePos > 0.9 && !/^ال/.test(h)) return false;
	// "راتبي" is "my salary", never two of them: that would end in "ا" here.
	return has('p') > 0.4 || (has('d') > 0.4 && !/ي$/.test(h)) || (/(ون|ين|ان|ات)$/.test(h) && has('s') < 0.5);
}
/** English "Tom is the leader", "the leader is Tom": both name one and the same. */
function turns(s: Seen): boolean {
	const N = s.p.pieces.find((x) => x.k === 'N')!;
	const S = s.p.pieces.find((x) => x.k === 'S')!;
	const w = words(N, s.T).map((x) => x.toLowerCase());
	if (pron(S, s.T) || s.p.pieces.length > 3) return false;
	return /^(the|my|your|his|her|our|their)$/.test(w[0]) && ['NOUN', 'PROPN'].includes(s.T[N.h - 1].pos);
}
/** The word that asks keeps its place; who it is about can go in front of the question. */
function asking(q: number[], s: Seen, S: number, H: number, W: number, B: number): boolean {
	const { l, p } = s;
	const P = p.pieces;
	if (l === 'en') return q.every((i, n) => i === n || P[i].k === 'E' || P[q[n]].k === 'E');
	const first = B >= 0 ? (H >= 0 ? Math.min(B, H) : B) : H;
	if (l === 'fa') {
		const w = P.findIndex((x) => x.k === 'W');
		const v = P.findIndex((x) => 'VN'.includes(x.k));
		return W < H === w < v;
	}
	if (W > first !== P.findIndex((x) => x.k === 'W') > P.findIndex((x) => 'VBN'.includes(x.k))) return false;
	if (W < first && first - W !== 1 && P.findIndex((x) => 'VBN'.includes(x.k)) - P.findIndex((x) => x.k === 'W') === 1) return false;
	if (q.slice(0, W).some((i) => !'SPTJQ'.includes(P[i].k))) return false;
	return S !== W;
}

/** Every order of `n` things, the one they have first. */
function* every(n: number): Generator<number[]> {
	const used = new Array<boolean>(n).fill(false);
	const q: number[] = [];
	function* go(): Generator<number[]> {
		if (q.length === n) return void (yield [...q]);
		for (let i = 0; i < n; i++) {
			if (used[i]) continue;
			used[i] = true;
			q.push(i);
			yield* go();
			q.pop();
			used[i] = false;
		}
	}
	yield* go();
}
/** Too many parts to try every order of. */
const MANY = 8;

/** The orders a sentence can be said in besides its own, those most like it first; or why there are none. */
/** An order with how likely it is among those allowed, as a logarithm beside the sentence's own. */
export type Rated = NewOrder & { score: number; traits: string[] };
export function allOrders(T0: Read[], l: Lang, know: Knowledge, en?: Side, weights: Record<string, number> = {}, free = false): { plan: (Plan & { T: Read[] }) | null; orders: Rated[] | string } {
	const rate = (q: number[], P: Piece[], T: Read[]) => traits(q, P, T, l).reduce((s, f) => s + (weights[f] ?? 0), 0);
	const er = en ? en.read.findIndex((w) => !w.head) : -1;
	// "Close the door": English says it without a subject.
	if (en && l !== 'en') know = { ...know, command: en.read[er]?.pos === 'VERB' && !en.read.some((w) => w.head === er + 1 && w.role === 'nsubj') };
	const p = plan(T0, l, know, en);
	if (typeof p === 'string') return { plan: null, orders: p };
	const P = p.pieces;
	if (P.length > MANY) return { plan: p, orders: 'too many parts' };
	const F = know.forms ?? null;
	const says = en && l !== 'en' ? said(en, p.T, l) : () => undefined;
	const s: Seen = { l, T: p.T, p, F, know, en, says, free };
	if (l === 'ar' && F) {
		s.lone = {};
		for (const x of P) if ('KV'.includes(x.k)) { const w = single(p.T[x.h - 1].t, F); if (w) s.lone[x.h] = w; }
	}
	/** The verb forms that change because their subject now follows them. */
	const agreed = (q: number[], P: Piece[]): Record<number, string> | undefined => {
		const S = q.findIndex((i) => P[i].k === 'S');
		const was = P.findIndex((x) => x.k === 'S');
		if (!s.lone || S < 0) return undefined;
		const now = q.slice(0, S).filter((i) => i > was && s.lone![P[i].h]).map((i) => [P[i].h, s.lone![P[i].h]] as const);
		return now.length ? Object.fromEntries(now) : undefined;
	};
	const out: Rated[] = [];
	const own = rate(P.map((_, i) => i), P, p.T);
	const had = new Set<string>();
	const row = (at: number[][]) => at.flat().join(' ');
	for (const q of every(P.length)) {
		if (q.every((x, i) => x === i) || !allowed(q, s)) continue;
		out.push({ at: q.map((i) => P[i].at), name: happened(q, P, l), usual: false, commas: commas(q, s), change: agreed(q, P), score: rate(q, P, p.T) - own, traits: changed(q, P, p.T, l, p.mixed, '') });
		had.add(row(out.at(-1)!.at));
	}
	// The same with a phrase taken out of the noun it stands beside.
	const o_ = plan(T0, l, know, en, true);
	const L = typeof o_ === 'string' ? undefined : o_.pieces.find((x) => x.loose);
	if (typeof o_ !== 'string' && L && o_.pieces.length <= 6 && !o_.pieces.some((x) => x.k === 'W')) {
		const Q = o_.pieces;
		const s_: Seen = { ...s, T: o_.T, p: o_ };
		const n = Q.indexOf(L);
		const first = bare(o_.T[L.at[0] - 1].t.toLowerCase());
		const own_ = rate(Q.map((_, i) => i), Q, o_.T);
		for (const q of every(Q.length)) {
			const at = q.map((i) => Q[i].at);
			const flat = at.flat();
			if (flat.every((x, i) => !i || x > flat[i - 1]) || had.has(row(at)) || !allowed(q, s_)) continue;
			// Beside another noun it would belong to that one.
			const i = q.indexOf(n);
			if (i && 'SO'.includes(L.loose!) && q[i - 1] !== n - 1 && 'SO'.includes(Q[q[i - 1]].k) && !pron(Q[q[i - 1]], o_.T)) continue;
			out.push({ at, name: happened(q, Q, l), usual: false, commas: commas(q, s_), change: agreed(q, Q), score: rate(q, Q, o_.T) - own_ - 1, traits: [...changed(q, Q, o_.T, l, o_.mixed, ''), 'x loose', `x loose ${L.loose} ${L.k}`, `x loose ${first}`, `x loose ${i < q.findIndex((j) => 'VN'.includes(Q[j].k)) ? '<' : '>'}${L.loose}`] });
		}
	}
	// An object in front leaves a small pronoun on the verb: "la lettera l'ha letta Marco", "الكتاب قرأه سامي".
	const [o, v, x] = ['O', 'V', 'S'].map((k) => P.findIndex((y) => y.k === k));
	if ((l === 'it' || l === 'ar') && o > v && v >= 0 && !p.mixed && P[o].sure > 0.6 && !know.command && !P.some((y) => 'CAWKBLR'.includes(y.k)) && !(x >= 0 && /^(nessuno|nessuna|niente|qualcuno|chi|che)$/i.test(words(P[x], p.T)[0]))) {
		const unit = (i: number) => ({ kind: P[i].k, at: P[i].at }) as Unit;
		const change = l === 'it' ? pronounFor(unit(o), unit(v), p.T) : F && definite(p.T, P[o].at) ? written(unit(o), x >= 0 && x < v && s.lone?.[p.root] ? p.T.map((w, i) => (i === p.root - 1 ? { ...w, t: s.lone![p.root] } : w)) : p.T, p.root, P[o].h, F) : null;
		const lead = P.findIndex((y) => !'JQ'.includes(y.k));
		const rest = P.map((_, i) => i).filter((i) => i >= lead && i !== o);
		if (change && lead <= Math.min(v, x < 0 ? v : x) && !'PT'.includes(P[lead].k)) {
			const put = (q: number[]) => {
				const all = [...P.slice(0, lead).map((_, i) => i), ...q];
				out.push({ at: all.map((i) => P[i].at), name: 'object first', usual: false, commas: l === 'it' && x >= 0 && q[1] === x ? [lead + 1] : [], change, score: 0, traits: ['x object first'] });
			};
			if (x < 0) put([o, ...rest]);
			else if (!pron(P[x], p.T)) put([o, v, x, ...rest.filter((i) => i !== v && i !== x)]);
			if (x >= 0 && l === 'it') put([o, x, v, ...rest.filter((i) => i !== v && i !== x)]);
		}
	}
	// "Fu domato subito", "fu subito domato": an adverb can stand inside the verb.
	if (l === 'it' && !p.mixed) {
		const v = P.findIndex((x) => x.k === 'V');
		const t = P[v + 1];
		if (v >= 0 && t?.k === 'T' && t.at.length === 1 && P[v].at.length > 1 && P[v].at.at(-1) === p.root && T0[p.root - 2].pos === 'AUX' && (/..mente$/i.test(T0[t.at[0] - 1].t) || /^(subito|presto|spesso|ancora|finalmente|appena|già|sempre|mai)$/i.test(T0[t.at[0] - 1].t))) {
			const q = P.map((_, i) => i);
			[q[v], q[v + 1]] = [q[v + 1], q[v]];
			const at = P.flatMap((x, i) => (i === v ? [x.at.slice(0, -1), t.at, [p.root]] : i === v + 1 ? [] : [x.at]));
			out.push({ at, name: 'parts change places', usual: false, commas: commas(P.map((_, i) => i), s).map((c) => (c > v + 1 ? c + 1 : c)), score: 0, traits: ['x adverb inside'] });
		}
	}
	// The same inside a clause, while the rest stays.
	const kids = below(p.T);
	const under = (i: number): number[] => [i, ...kids[i].flatMap(under)];
	const inner = P.flatMap((x, n) => {
		if (CLAUSE.includes(x.k)) return [{ x, n, h: x.h, at: x.at }];
		// "Who …", "الذي …": a clause that tells which one.
		const h = x.at.find((i) => i !== x.h && p.T[i - 1].role === 'acl' && ['VERB', 'AUX'].includes(p.T[i - 1].pos) && p.T[i - 1].sure > 0.6);
		const at = h ? sorted(under(h)) : [];
		return h && at.every((i) => x.at.includes(i)) ? [{ x, n, h, at }] : [];
	});
	inner.forEach(({ x, n, h, at }) => {
		if (at.length < 3 || (l === 'ar' && /^كما$/.test(bare(T0[at[0] - 1].t)))) return;
		const own = Array.from({ length: at.at(-1)! - at[0] + 1 }, (_, i) => at[0] + i);
		const c = pieces(p.T, h, own, l, know);
		const whole = at.length === x.at.length;
		if (!c || c.list.length < 3 || c.list.length > 6) return;
		if (l === 'it' && /^per (me|te|lui|lei|noi|voi|loro)$/i.test(words(c.list[0], c.T).join(' ')) && /[aei]r(e|[a-z]{2})$/.test(words(c.list[1], c.T)[0])) return;
		// "Di", "a", "to", "أن" stand right before their verb.
		const j = c.list.findLastIndex((y) => y.k === 'J');
		const tied = j >= 0 && /^(a|ad|di|da|per|senza|to|أن|كي|لكي)$/.test(bare(p.T[c.list[j].at.at(-1)! - 1].t.toLowerCase()));
		// "فلم أجد", "not only you": what denies stays before its verb.
		if (l === 'ar' && c.list.some((y) => y.at.length === 1 && HAS.test(bare(T0[y.at[0] - 1].t)))) return;
		if (c.list.some((y) => y.at.length === 1 && /^([فو]?(لم|لن|ما|لا)|not|only)$/i.test(bare(T0[y.at[0] - 1].t)))) return;
		const q_: Plan = { pieces: c.list, root: c.root, nominal: c.nominal, asks: false, mixed: p.mixed || c.list.some((y) => 'SO'.includes(y.k) && y.sure < 0.6), end: [], signs: c.signs };
		const t: Seen = { ...s, T: c.T, p: q_, inside: true };
		const base = rate(c.list.map((_, i) => i), c.list, c.T);
		for (const q of every(c.list.length)) {
			if (q.every((y, i) => y === i) || (tied && q[j + 1] !== j + 1) || (!whole && q[0] !== 0) || c.list.some((y, i) => ('JWE'.includes(y.k) || i < j) && q[i] !== i) || !allowed(q, t)) continue;
			const turned = q.flatMap((j) => c.list[j].at);
			// Commas inside the clause stay out of it, as in the whole.
			out.push({ at: P.map((y, i) => (i === n ? (whole ? turned : [...y.at.filter((w) => w < own[0]), ...turned, ...y.at.filter((w) => w > own.at(-1)!)]) : y.at)), name: 'inside a clause', usual: false, commas: commas(P.map((_, i) => i), s), score: rate(q, c.list, c.T) - base, traits: [...changed(q, c.list, c.T, l, q_.mixed, 'in '), ...(whole ? [] : ['x which'])] });
		}
	});
	// "A nessuno importava", "non importava a nessuno": on the other side of its verb a "nessuno" needs a "non", or loses it.
	const no = l === 'it' ? p.T.flatMap((w, i) => (/^(nessun[oa]?|niente|nulla|neanche|nemmeno|neppure|mai)$/i.test(w.t) ? [i + 1] : [])) : [];
	const verb = (i: number) => {
		for (let n = 0; n < p.T.length && p.T[i - 1].head && (!n || !['VERB', 'AUX'].includes(p.T[i - 1].pos)); n++) i = p.T[i - 1].head;
		return i;
	};
	// "يا عمال العالم، اتحدوا": who is called can also close.
	const comma = T0.findIndex((w) => COMMA.test(w.t));
	if (l === 'ar' && T0[0].t === 'يا' && comma > 1 && comma < 6 && T0.slice(comma + 1, -1).every((w) => w.pos !== 'PUNCT')) {
		const call = Array.from({ length: comma }, (_, i) => i + 1);
		const rest = P.flatMap((x) => x.at).filter((i) => i > comma + 1);
		if (rest.length) out.push({ at: [rest, call], name: 'parts change places', usual: false, commas: [], score: 0, traits: ['x call last'] });
	}
	const good = no.length
		? out.filter((o) => {
				const at = o.at.flat();
				return no.every((i) => verb(i) === i || i < verb(i) === at.indexOf(i) < at.indexOf(verb(i)));
			})
		: out;
	return { plan: p, orders: good.length ? good : 'nothing can move' };
}

/** Where a comma goes: before these places. */
function commas(q: number[], s: Seen): number[] {
	const { l, T, p } = s;
	const P = p.pieces;
	const out = new Set<number>();
	// One that stood between two parts stays while they are neighbors.
	for (let i = 1; i < q.length; i++) {
		const [a, b] = [P[q[i - 1]], P[q[i]]];
		if (q[i] === q[i - 1] + 1 && p.signs.some((c) => c > a.at.at(-1)! && c < b.at[0] && COMMA.test(T[c - 1].t))) out.add(i);
		if (b.k === 'E' || a.k === 'E') out.add(i);
		if (b.k === 'X' && p.signs.some((c) => c < b.at[0] && c > P[q[i] - 1].at.at(-1)!)) out.add(i);
		if (a.k === 'A' && l !== 'ar') out.add(i);
		if (l === 'it' && b.k === 'S' && a.k !== 'B' && q[i] !== i && !(pron(b, T) && i < q.length - 1) && P.some((x) => 'OCN'.includes(x.k)) && i > q.findIndex((n) => 'VB'.includes(P[n].k))) out.add(i);
		if (l === 'en' && a.k === 'P' && q[i - 1] !== i - 1 && b.k === 'S') out.add(i);
	}
	return [...out].sort((a, b) => a - b);
}

/* ---- How people really say it ---- */

const size = (x: Piece) => (x.at.length < 2 ? 1 : x.at.length < 4 ? 2 : x.at.length < 8 ? 3 : 4);
/** What a part is, as far as its place depends on it. */
function sort(x: Piece, T: Read[], l: Lang): string {
	if (pron(x, T)) return `${x.k}p`;
	if (x.k === 'O' && l === 'fa') return ['را', 'رو'].includes(T[x.at.at(-1)! - 1].t) ? 'Or' : 'Ob';
	if (x.k === 'S' || x.k === 'O') return `${x.k}${T[x.h - 1].pos === 'PROPN' ? 'n' : l === 'ar' ? (definite(T, x.at) ? 'd' : 'i') : /^(un|una|uno|un['’]|a|an|some|dei|degli|delle|del|yek|یک|molti|molte|alcuni|alcune|many)$/.test(T[x.at[0] - 1].t.toLowerCase()) ? 'i' : 'd'}`;
	if (x.k === 'T' || x.k === 'P') return `${x.k}${x.about[0]}`;
	return x.k;
}
const first = (x: Piece, T: Read[]) => `${x.k}:${bare(T[x.at[0] - 1].t.toLowerCase())}`;
/** What there is to say about an order: who stands before whom, what opens and closes it, what is beside the verb. */
export function traits(q: number[], P: Piece[], T: Read[], l: Lang): string[] {
	const k = P.map((x) => sort(x, T, l));
	const out: string[] = [];
	const v = q.findIndex((i) => 'VN'.includes(P[i].k));
	const verb = v >= 0 ? T[P[q[v]].h - 1].t.toLowerCase() : '';
	const o = P.some((x) => x.k === 'O') ? '+' : P.some((x) => x.k === 'C') ? 'c' : '-';
	q.forEach((i, n) => {
		const x = P[i];
		const side = v < 0 || n === v ? '' : n < v ? '<' : '>';
		if (side) {
			out.push(`s ${k[i]}${side}${o}`, `z ${k[i]}${size(x)}${side}`);
			if ('TPA'.includes(x.k)) out.push(`w ${first(x, T)}${side}`);
			if ('SP'.includes(x.k)) out.push(`v ${verb} ${x.k}${side}`);
			if (x.k === 'P') out.push(`c ${verb} ${first(x, T)}${side}`);
			out.push(`d ${k[i]}${side}${Math.min(3, Math.abs(n - v))}`);
		}
		out.push(`b ${n ? k[q[n - 1]] : '^'} ${k[i]}`);
		if (n === q.length - 1) out.push(`b ${k[i]} $`);
		if (n === 0) out.push(`f ${first(x, T)}`);
		for (let m = 0; m < n; m++) {
			const y = P[q[m]];
			out.push(`p ${k[q[m]]} ${k[i]}`);
			if ((m > v) === n > v && size(y) !== size(x)) out.push(`h ${size(y) < size(x) ? 'up' : 'down'} ${m > v ? '>' : '<'}`);
		}
	});
	return out;
}
/** What is different in an order from the sentence as it was, and what was not sure about the parts that moved. */
function changed(q: number[], P: Piece[], T: Read[], l: Lang, mixed: boolean, where: string): string[] {
	const own = traits(P.map((_, i) => i), P, T, l);
	const now = traits(q, P, T, l);
	const count = new Map<string, number>();
	for (const f of now) count.set(f, (count.get(f) ?? 0) + 1);
	for (const f of own) count.set(f, (count.get(f) ?? 0) - 1);
	const out = [...count].flatMap(([f, n]) => (n ? [n > 0 ? `+${f}` : `-${f}`] : []));
	let turned = 0;
	q.forEach((i, n) => {
		for (let m = 0; m < n; m++) if (q[m] > i) turned++;
		if ((n ? q[n - 1] : -1) !== i - 1 || (q[n + 1] ?? P.length) !== i + 1) {
			const s = P[i].sure;
			out.push(`x ${P[i].k}${s > 0.95 ? 4 : s > 0.85 ? 3 : s > 0.7 ? 2 : s > 0.5 ? 1 : 0}`, `x ${T[P[i].h - 1].pos} ${P[i].k}`);
		}
	});
	// What stands beside what now, and what was parted: a small word by itself, others by their class and their end.
	const say = (i: number) => {
		const { t, pos } = T[i - 1];
		const w = bare(t.toLowerCase());
		return /^(ADP|DET|PRON|PART|SCONJ|CCONJ|AUX|PUNCT)$/.test(pos) ? w : pos;
	};
	const end = (i: number) => bare(T[i - 1].t.toLowerCase()).slice(-1);
	const seam = (a: Piece, b: Piece, k: string) => out.push(`${k} ${say(a.at.at(-1)!)} ${say(b.at[0])}`, `${k}k ${a.k} ${b.k} ${T[a.at.at(-1)! - 1].pos}`, `${k}e ${end(a.at.at(-1)!)} ${T[a.at.at(-1)! - 1].pos} ${b.k}`);
	q.forEach((i, n) => {
		if (n && q[n - 1] !== i - 1) seam(P[q[n - 1]], P[i], 'j');
		if (i + 1 < P.length && q[n + 1] !== i + 1) seam(P[i], P[i + 1], 'k');
	});
	const last = P[q.at(-1)!];
	if (q.at(-1) !== P.length - 1) out.push(`l ${last.k} ${say(last.at.at(-1)!)}`);
	out.push(`x turned ${Math.min(turned, 8)}`, `x parts ${P.length}`, ...(mixed ? ['x mixed'] : []), ...(where ? ['x inside'] : []));
	return out;
}
/** The parts of a sentence and every order its language allows, its own among them. */
export function candidates(T0: Read[], l: Lang, know: Knowledge, en?: Side): { p: Plan & { T: Read[] }; list: number[][] } | null {
	const p = plan(T0, l, know, en);
	if (typeof p === 'string' || p.pieces.length < 2 || p.pieces.length > 7) return null;
	const s: Seen = { l, T: p.T, p, F: know.forms ?? null, know, en, says: () => undefined };
	return { p, list: [...every(p.pieces.length)].filter((q) => q.every((x, i) => x === i) || allowed(q, s)) };
}

/** What happened in an order, in the words the notes go by. */
function happened(q: number[], P: Piece[], l: Lang): string {
	const at = (k: string) => q.findIndex((i) => k.includes(P[i].k));
	const was = (k: string) => P.findIndex((x) => k.includes(x.k));
	const f = P[q[0]];
	if (q[0] !== 0 && 'TPOA'.includes(f.k) && !P.slice(0, q[0]).every((x) => 'JQ'.includes(x.k))) {
		if (f.k === 'A') return 'clause first';
		// Only the time moved to the front, and all else stayed: what every language does all the time.
		return f.about === 'time' && q.slice(1).every((i, n) => !n || i > q[n]) ? 'time first' : 'front';
	}
	const verb = 'KVBN';
	if (at('S') >= 0 && at('S') < at(verb) !== was('S') < was(verb)) {
		if (at('S') < at(verb)) return 'subject first';
		if (l === 'ar') return 'verb first';
		return l === 'it' && at('S') === q.length - 1 && P.some((x) => 'OCN'.includes(x.k)) ? 'subject last, after a comma' : l === 'en' ? 'turned round' : 'subject after the verb';
	}
	if (P[0].k === 'T' && q[0] !== 0) return 'time last';
	if (l === 'fa' && q.some((i, n) => P[i].k === 'P' && n > at('VN') && i < was('VN'))) return 'phrase after the verb';
	return 'parts change places';
}
