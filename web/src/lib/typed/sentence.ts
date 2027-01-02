import type { Lang } from '../i18n';
import type { Order, Part, Sentence, Slot, Way } from '../sentences';
import type { WordLink } from './links.ts';
import type { Cut, NewOrder } from './orders.ts';
import type { Read } from './reader.ts';

/** From what a person typed and its translations to a sentence the board can show. */

/** The longest sentence that can be typed, in letters: longer ones don't fit on the board, and translate worse. */
export const LONGEST = 160;

const ENDS = /\s*([.!?؟…۔]+)\s*$/u;
const LETTER = /[\p{L}\p{N}]/u;
/** One line, and no space in front of the signs that close a word. */
export const tidy = (t: string) => t.normalize('NFC').replace(/\s+/g, ' ').replace(/ ([.,!?؟،؛;:…])(?=\s|$)/gu, '$1').trim();
/** A translation, set as it is: Persian endings that stand apart from their word ("می خواهم", "کتاب ها") are written onto it, as they are in print. */
export const printed = (t: string, l: Lang) =>
	l === 'fa'
		? tidy(t)
				.replace(/(^|\s)(ن?می) (?=[\p{L}])/gu, '$1$2\u200c')
				.replace(/(ه) ی(?=\s)/gu, '$1\u200cی')
				.replace(/([\p{L}]) (ها|های|هایی|هایم|هایت|هایش|هایمان|هایتان|هایشان|مان|تان|شان|تر|تری|ترین|ام|ات|اش|ای|اند|ایم|اید)(?=[\s.،؛:؟!]|$)/gu, '$1\u200c$2')
		: tidy(t);
/** What is said, and the signs that end it. */
export function ending(t: string): { said: string; end: string } {
	const m = ENDS.exec(t);
	return m && m.index ? { said: t.slice(0, m.index), end: m[1] } : { said: t, end: '' };
}
export const words = (said: string) => said.split(' ').filter(Boolean);

const SMALL: Record<'en' | 'it', Set<string>> = {
	en: new Set('the a an is are was were be been i you he she it we they my your his her our their this that these those and or but not to of in on at for from with by as do does did have has had will would can could should what who where when why how there if so no yes please'.split(' ')),
	it: new Set("il lo la i gli le un uno una è sono era erano sei siamo ho hai ha abbiamo hanno io tu lui lei noi voi loro mio mia tuo tua suo sua questo questa quello quella e o ma non di a da in con su per del della dei nel nella al alla che chi cosa dove quando perché come mi ti ci vi si se più molto sì no".split(' '))
};
const PERSIAN = new Set('است را که این آن من تو او ما شما از به در با برای می نمی هم یک خیلی بود شد های ها چه کجا چرا آیا اند کرد کند دارم دارد'.split(' '));
/** Which language it is written in, as far as one can tell; the person can say another. None for too little to go by. */
export function languageOf(t: string): Lang | null {
	if (/[\u0600-\u06ff]/.test(t)) {
		if (/[پچژگی‌ک]/u.test(t)) return 'fa';
		const w = t.split(/[^\p{L}\p{M}]+/u);
		const fa = w.filter((x) => PERSIAN.has(x)).length;
		const ar = /[ةىيكأإؤئ]/u.test(t) || w.some((x) => /^(و|ف|ب|ل|ك)?ال/.test(x));
		return fa && !ar ? 'fa' : 'ar';
	}
	const w = t.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
	if (!w.length) return null;
	const n = (l: 'en' | 'it') => w.filter((x) => SMALL[l].has(x)).length;
	const marks = /[àèéìòù]/i.test(t) || /\b(l|un|dell|nell|all|dall|sull|c|d|quest|quell)['’]\p{L}/iu.test(t) ? 1 : 0;
	const ends = (re: RegExp) => w.filter((x) => x.length > 2 && re.test(x)).length * 0.3;
	const it = n('it') + marks * 2 + ends(/[aeio]$/);
	const en = n('en') + (/\b(i|you|he|she|it|we|they|that|there|what)['’]\p{L}/iu.test(t) || /n['’]t\b/i.test(t) ? 2 : 0) + ends(/[^aeio]$/);
	return it > en ? 'it' : 'en';
}

/** The first word as it is written inside a sentence: with its capital only when it is a name, or "I". A noun that English writes the same way, like "Pinocchio", is one too. */
function inside(w: string, l: Lang, read?: Read[], en?: Read[]): string {
	if (l !== 'en' && l !== 'it') return w;
	const first = read?.find((x) => LETTER.test(x.t));
	if (!first || first.pos === 'PROPN' || (l === 'en' && /^I(\P{L}|$)/u.test(w)) || /\p{Lu}.*\p{Lu}/u.test(w)) return w;
	if (en?.some((x) => x.t === first.t && /^\p{Lu}/u.test(x.t)) && ['NOUN', 'X'].includes(first.pos)) return w;
	return w.replace(/\p{Lu}/u, (c) => c.toLocaleLowerCase(l));
}
export const parts = (said: string, l: Lang, read?: Read[], en?: Read[]): Part[] => words(said).map((t, i) => ({ t: i ? t : inside(t, l, read, en), e: [] }));

/** Names each link, on both sides. Small words written onto another ("the", "my") link only where the word has nothing of its own to link. */
export function tie(from: Part[], to: Part[], l: Lang, links: WordLink[], swapped: boolean) {
	const pairs = links.map((x) => ({ i: swapped ? x.b : x.a, j: swapped ? x.a : x.b, main: x.main }));
	to.forEach((p, j) => {
		const mine = pairs.filter((x) => x.j === j && from[x.i]);
		const use = mine.some((x) => x.main) ? mine.filter((x) => x.main) : mine;
		for (const { i } of use) {
			const e = `${l}:${i}-${j}`;
			p.e.push(e);
			from[i].e.push(e);
		}
	});
}

/** Which note of data/sentences tells about an order. */
function noteOf(l: Lang, name: string, c: Cut): string | undefined {
	const has = (k: string) => c.units.some((u) => u.kind === k);
	if (['front', 'place first', 'phrase first', 'object first'].includes(name) || (name === 'time first' && (l === 'ar' || l === 'it'))) return 'front';
	const of: Record<Lang, Record<string, string | undefined>> = {
		it: { 'parts change places': 'it-moved', 'subject first': has('S') ? 'it-svo' : undefined, 'subject after the verb': 'it-vs', 'subject last, after a comma': 'right', 'time last': 'it-moved', 'phrase before the object': 'it-moved', 'phrase after the object': 'it-moved', 'phrases change places': 'it-moved', 'phrase last': 'it-moved', 'who it is about last': 'it-vs' },
		en: { 'time first': 'en-time-first', 'time last': 'en-time-last', 'turned round': 'en-inversion' },
		fa: { 'goal after the verb': 'fa-goal-after', 'time first': 'fa-scramble', 'subject first': 'fa-scramble', 'verb last': 'fa-scramble', 'object next to the verb': 'fa-scramble', 'parts change places': 'fa-scramble' },
		ar: { 'verb first': has('S') ? 'ar-vso' : undefined, 'subject first': c.nominal && !has('K') ? 'ar-subject-first' : 'ar-svo', 'place before the subject': 'ar-predicate-first' }
	};
	return of[l][name];
}
/** The note about the order the sentence was translated in. */
function ownNote(l: Lang, c: Cut): string | undefined {
	const k = c.units.map((u) => u.kind);
	const [s, v] = [k.indexOf('S'), k.findIndex((x) => x === 'V' || x === 'K')];
	if (l === 'fa') return k.at(-1) === 'V' ? 'fa-sov' : undefined;
	if (l === 'en') return s === 0 && s < v ? 'en-svo' : undefined;
	if (l === 'it') return s === 0 && v === 1 ? 'it-svo' : s < 0 && v === 0 ? 'it-no-subject' : undefined;
	if (s < 0) return undefined;
	if (v === 0) return c.nominal && k[0] === 'V' ? 'ar-predicate-first' : 'ar-vso';
	return s === 0 ? (c.nominal && !k.includes('K') ? 'ar-subject-first' : 'ar-svo') : undefined;
}

/** The orders as places in the written words; those where a part begins or ends inside a word are left out. */
export function asOrders(p: Part[], read: Read[], l: Lang, c: Cut, more: NewOrder[]): Order[] {
	const out: Order[] = [{ o: p.map((_, i) => i), usual: 1, ...note(ownNote(l, c)) }];
	const comma = l === 'ar' || l === 'fa' ? '،' : ',';
	for (const m of more) {
		const at = m.at.map((x) => [...new Set(x.map((q) => read[q - 1].at))]);
		const all = at.flat();
		if (new Set(all).size !== all.length || all.length !== p.length || all.some((x) => x >= p.length)) continue;
		const o: [number, string][] = [];
		at.forEach((words, u) => {
			if (m.commas.includes(u) && o.length) o.at(-1)![1] += comma;
			words.forEach((i, n) => {
				let t = p[i].t;
				for (const [q, now] of Object.entries(m.change ?? {})) {
					const was = read[+q - 1];
					if (was.at === i) t = was.t.length === t.length ? now : t.toLowerCase().replace(was.t.toLowerCase(), now);
				}
				o.push([i, n === words.length - 1 ? t.replace(/[,،]$/u, '') : t]);
			});
		});
		out.push({ o: o.map(([i, t]): Slot => (t === p[i].t ? i : [i, t])), ...note(noteOf(l, m.name, c)), ...(m.usual ? { usual: 1 as const } : {}) });
	}
	return out;
}
const note = (n: string | undefined) => (n ? { n } : {});

/** A short form that ends with a point, but ends nothing: "Mr.", "p.m.", a name's first letter. */
const SHORT = /(^|[\s('’"])(mr|mrs|ms|dr|st|vs|sig|dott|prof|ecc|etc|[ap]\.m|\p{L})\.$/iu;
/** The sentences in what was written, each with its end. */
export function sentencesIn(t: string): string[] {
	const out: string[] = [];
	let from = 0;
	for (const m of t.matchAll(/[.!?؟…۔]+["»”]?(?= )/gu)) {
		const to = m.index + m[0].length;
		if (SHORT.test(t.slice(from, to))) continue;
		out.push(t.slice(from, to));
		from = to + 1;
	}
	out.push(t.slice(from));
	return out.filter(Boolean);
}
/** The orders of each of several sentences, as orders of all that was written: one sentence changes, the others stay. */
export function wholeOrders(all: Part[], each: { words: Part[]; end: string; orders: Order[] }[], l: Lang): Order[] {
	const out: Order[] = [{ ...each[0].orders[0], o: all.map((_, i) => i) }];
	let from = 0;
	each.forEach((s, n) => {
		const [a, z] = [from, from + s.words.length];
		from = z;
		for (const q of s.orders.slice(1)) {
			const mine = q.o.map((x, k): Slot => {
				const [i, t] = typeof x === 'number' ? [x, s.words[x].t] : x;
				let text = t;
				// The first sentence gets its capital, and the last its end, from the board.
				if (!k && n) text = text.charAt(0).toLocaleUpperCase(l) + text.slice(1);
				if (k === q.o.length - 1 && n < each.length - 1) text += s.end;
				return text === all[a + i]?.t ? a + i : [a + i, text];
			});
			out.push({ ...q, o: [...all.slice(0, a).map((_, i) => i), ...mine, ...all.slice(z).map((_, i) => z + i)] });
		}
	});
	return from === all.length ? out : [out[0]];
}

/** A sentence before its translations are there. */
export function begun(id: string, text: string, lang: Lang): Sentence {
	const { said, end } = ending(tidy(text));
	return { id, lang, end, words: parts(said, lang), to: {} };
}
/** What the translation of one language adds: its own words, and its links' names on the sentence's. */
export function joined(s: Sentence, l: Lang, translated: string, links: WordLink[]): Sentence {
	const from = s.words.map((w) => ({ ...w, e: w.e.filter((e) => !e.startsWith(`${l}:`)) }));
	const to = parts(ending(printed(translated, l)).said, l);
	tie(from, to, l, links, s.lang > l);
	const way: Way = { by: 'device', words: to, orders: [{ o: to.map((_, i) => i), usual: 1 }] };
	return { ...s, words: from, to: { ...s.to, [l]: [way] } };
}
