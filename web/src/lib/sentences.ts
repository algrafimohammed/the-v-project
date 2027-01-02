import type { Lang } from './i18n';

/**
 * Sentences laid out across the languages on the study board (data/sentences): a sentence, its
 * translations, which part of one became which part of the other, and the orders each can be said in.
 */

/** A part of a sentence: what it says, what it stands for, and whether it is written onto the part before it. */
export interface Part {
	t: string;
	e: string[];
	j?: 1;
}
/** A place in the parts, with the text that part has in this order when that is another one. */
export type Slot = number | [number, string];
export interface Order {
	o: Slot[];
	/** The note about it, when a source says something of it. */
	n?: string;
	/** People commonly say it this way. */
	usual?: 1;
}
export interface Way {
	/** `device`: of a typed sentence, translated on the person's own device (lib/typed). */
	by: 'tatoeba' | 'ai' | 'device';
	tatoeba?: number;
	edited?: 1;
	words: Part[];
	orders: Order[];
	grammar?: string[];
	/** The note about a part that is on one side only. */
	notes?: Record<string, string>;
	/** Parts on one side only that no source explains yet. */
	gaps?: string[];
}
export interface Sentence {
	id: string;
	lang: Lang;
	end: string;
	/** Its number there; none for a typed one. */
	tatoeba?: number;
	words: Part[];
	to: Partial<Record<Lang, Way[]>>;
}
export interface SentenceNote {
	text?: string;
	change?: string;
	where?: string;
	uses?: string;
	source: { name: string; url: string; license: string };
}

/** A sentence on the canvas: what the person chose and moved, kept with the canvas. */
export interface SentState {
	/** Which sentence; none until one is picked. */
	id: string;
	/** Its text, so that it has a name before its file is read. */
	t: string;
	/** A sentence the person typed, whole: it is in no file. */
	own?: Sentence;
	/** World units for each of its own pixels. */
	s: number;
	/** Which translation shows, for each language. */
	ways?: Partial<Record<Lang, number>>;
	/** The orders as the person arranged them, by language and translation ("ar.0"): the first is the one with the links. */
	rows?: Record<string, number[]>;
}

/** A part as it is said in one order. */
export interface Said {
	/** Its place in the parts, the same in every order. */
	i: number;
	t: string;
	/** Written onto the one before it, or carrying the one after it. */
	joined: boolean;
	carries: boolean;
	/** Arabic letters that reach over to the next part: both sides keep the shape they have in one word. */
	zb: boolean;
	za: boolean;
}

/** Letters that don't join the one after them. */
const ALONE = /[اأإآٱدذرزژوؤءةۀى]$/;
const LETTER = /^[\u0620-\u064a\u066e-\u06d3]/;
const LAST = /[\u0620-\u064a\u066e-\u06d3]$/;
const MARKS = /[\u064b-\u065f\u0670]/g;
const reaches = (a: string, b: string) => {
	const x = a.replace(MARKS, '');
	return LAST.test(x) && !ALONE.test(x) && LETTER.test(b) && !b.startsWith('ء');
};

/** The parts in one order, the first with its capital and the last with the sentence's end. */
export function said(words: Part[], order: Slot[] | null, lang: Lang, end: string): Said[] {
	const slots = order ?? words.map((_, i) => i);
	const texts = slots.map((s) => (typeof s === 'number' ? { i: s, t: words[s].t } : { i: s[0], t: s[1] }));
	return texts.map(({ i, t }, at) => {
		const before = texts[at - 1];
		const after = texts[at + 1];
		const joined = at > 0 && !!words[i].j;
		const carries = !!after && !!words[after.i].j;
		let text = t;
		if (at === 0) text = text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
		if (!after) text += /[?؟]/.test(end) ? (lang === 'ar' || lang === 'fa' ? '؟' : '?') : end;
		return { i, t: text, joined, carries, zb: joined && reaches(before!.t, t), za: carries && reaches(t, after!.t) };
	});
}
export const saidText = (parts: Said[]) => parts.map((p, i) => (i && !p.joined ? ' ' : '') + p.t).join('');
/** The words one part, or several, are written with: "ال" and "كتاب" beside each other are one word. */
export const partsText = (words: Part[], at: number[]) => at.map((i, n) => (n && !(words[i].j && at[n - 1] === i - 1) ? ' ' : '') + words[i].t).join('');

/** The orders to show, in the person's own arrangement; one that shows for the first time goes last. */
export function rowsOf(way: Way, all: boolean, kept?: number[]): number[] {
	const shown = way.orders.map((_, i) => i).filter((i) => all || way.orders[i].usual);
	const mine = (kept ?? []).filter((i, n, l) => shown.includes(i) && l.indexOf(i) === n);
	return [...mine, ...shown.filter((i) => !mine.includes(i))];
}
/** The whole arrangement after a row that shows goes to another place among those that show: the others keep theirs. */
export function moveRow(way: Way, all: boolean, kept: number[] | undefined, order: number, to: number): number[] {
	const shown = rowsOf(way, all, kept).filter((i) => i !== order);
	shown.splice(Math.max(0, Math.min(to, shown.length)), 0, order);
	const rest = rowsOf(way, true, kept).filter((i) => !shown.includes(i));
	return [...shown, ...rest];
}

/** Parts of the sentence and of a translation that say the same thing. */
export interface Bond {
	src: number[];
	to: number[];
}
/** What is on one side only, with the note about it; none when no source explains it. */
export interface Lone {
	side: 'src' | 'to';
	at: number[];
	note?: string;
}
export function bonds(s: Pick<Sentence, 'words'>, way: Way): Bond[] {
	const out: Bond[] = [];
	s.words.forEach((w, i) => {
		const to = way.words.flatMap((x, j) => (x.e.some((e) => w.e.includes(e)) ? [j] : []));
		if (!to.length) return;
		const with_ = out.filter((b) => b.to.some((j) => to.includes(j)));
		const one: Bond = { src: [...with_.flatMap((b) => b.src), i], to: [...new Set([...with_.flatMap((b) => b.to), ...to])].sort((a, b) => a - b) };
		for (const b of with_) out.splice(out.indexOf(b), 1);
		out.push(one);
	});
	return out.sort((a, b) => a.src[0] - b.src[0]);
}
export function loners(s: Pick<Sentence, 'words'>, way: Way): Lone[] {
	const has = (words: Part[], e: string) => words.some((w) => w.e.includes(e));
	const out: Lone[] = [];
	// A word of a typed sentence the app found no link for may still have one.
	if (way.by === 'device') return out;
	for (const [side, mine, other] of [['src', s.words, way.words], ['to', way.words, s.words]] as const) {
		mine.forEach((w, i) => {
			for (const e of w.e) {
				if (has(other, e)) continue;
				const note = way.notes?.[e];
				const same = out.find((x) => x.side === side && x.note === note);
				if (!same) out.push({ side, at: [i], note });
				else if (!same.at.includes(i)) same.at.push(i);
			}
		});
	}
	return out;
}
/** The notes on the grammar that aren't already said of a part. */
export const grammarOf = (way: Way) => (way.grammar ?? []).filter((n) => !Object.values(way.notes ?? {}).includes(n));

/** A note's text cut at its examples, which are in another language: "[ar:الكتاب]". */
export function pieces(text: string): { t: string; lang?: Lang }[] {
	return text
		.split(/(\[(?:ar|en|it|fa):[^\]]+\])/)
		.filter(Boolean)
		.map((x) => {
			const m = /^\[(ar|en|it|fa):([^\]]+)\]$/.exec(x);
			return m ? { t: m[2], lang: m[1] as Lang } : { t: x };
		});
}
