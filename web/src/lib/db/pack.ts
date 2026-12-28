/**
 * Reads the packed shapes the pipeline writes (pipeline/wordpipe/publish.py): short keys,
 * meanings as small arrays, and no stored id for a meaning that belongs to one word alone.
 */
import type { MarkerKind } from '../markers';
import type { Lang } from '../i18n';
import type { Concept, Entry, Sense, Source, Status } from '../types';

export type PackedSense = [string, string | 0, string, number, PackedExtra?];
export interface PackedExtra {
	n?: string[];
	src?: Source[];
	t?: Sense['tags'];
	e?: Sense['example'];
	y?: string;
	g?: string;
	gl?: string;
	/** The headings this meaning is nested under (indexes into the entry's g), outermost first. */
	h?: number[];
	/** This meaning is itself the heading with this index. */
	o?: number;
	/** Its gloss machine translated, by language. */
	m?: Partial<Record<Lang, string>>;
	/** The word with the vowels it has in this meaning, when they aren't the entry's own. */
	v?: string;
	/** The English word it only names. */
	w?: string;
}
export interface PackedEntry {
	p: string;
	w?: string;
	v?: string;
	t?: string;
	k?: 'phrase';
	r?: string;
	f?: string[];
	i?: string;
	o?: string;
	/** Arabic pattern (وزن), and what the root came from when no dictionary gives it: "analyzer" or "ai". */
	pt?: string;
	ob?: string;
	/** The words whose entries list this one among their forms. */
	fo?: string[];
	y?: string;
	d?: string[];
	x?: 1;
	/** Headings meanings are nested under, as Wiktionary nests them. */
	g?: string[];
	s: PackedSense[];
}
/** Gloss keys: a language, or a language and "~" for a machine translation into it. */
export type PackedConcept = [string | Partial<Record<Lang | `${Lang}~`, string>>, (string | 0)?, (1 | 0)?, Status?];
/** A word in a meaning's list of words: id, the written form with vowels (or 0), part of speech, source and status, and its vowels in this meaning when they are others. */
export type WordRef = [string, string | 0, string, string, string?];
/** One word as a bucket file and the prebuilt pages carry it: the word, its meanings' concepts and their words. */
export interface WordRecord {
	e: PackedEntry;
	c: Record<string, PackedConcept>;
	q: Record<string, WordRef[]>;
}

const STATUS: Record<string, Status> = { p: 'proposed', a: 'approved', r: 'rejected' };
const SOURCE: Record<string, Source['type']> = { d: 'dictionary', a: 'ai', h: 'human', c: 'author' };
export const AI_REVIEW_NAME = 'Gemini + Workers AI';

/** 32-bit FNV-1a of the UTF-8 bytes; pipeline/wordpipe/publish.py computes the same. */
export function fnv1a(text: string): number {
	let h = 0x811c9dc5;
	for (const b of new TextEncoder().encode(text)) {
		h ^= b;
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h >>> 0;
}

export const bucketOf = (text: string, count: number) => fnv1a(text) % count;

/** The id of a meaning no link reaches yet: it belongs to this word alone. */
export const unlinkedId = (entryId: string, pos: string, gloss: string) => `${entryId}|${pos}|${fnv1a(gloss).toString(36)}`;

export const isUnlinked = (concept: string) => concept.includes('|');

export const langOf = (id: string) => id.slice(0, 2) as Lang;

/** The lemma an id gives: "ar:عين" → "عين". */
export const lemmaOf = (id: string) => id.slice(3);

function sourcesOf(flags: string, extra?: PackedExtra): Source[] {
	if (extra?.src) return extra.src;
	const type = SOURCE[flags[1]] ?? 'dictionary';
	if (type === 'dictionary') return (extra?.n ?? ['Wiktionary']).map((name) => ({ type, name }));
	if (type === 'ai') return [{ type, name: AI_REVIEW_NAME }];
	return [{ type }];
}

/** The app's entry from its packed form, with the concepts of its unlinked meanings. */
export function expandEntry(id: string, p: PackedEntry): { entry: Entry; own: Record<string, Concept> } {
	const lang = langOf(id);
	const own: Record<string, Concept> = {};
	const senses: Sense[] = p.s.map(([c, pos, flags, conf, extra]) => {
		const sensePos = pos || p.p;
		let concept = c;
		const s: Sense = { concept, pos: sensePos, status: STATUS[flags[0]] ?? 'proposed', sources: sourcesOf(flags, extra) };
		if (flags.includes('u')) {
			const gloss = extra?.g ?? '';
			concept = unlinkedId(id, sensePos, gloss);
			s.concept = concept;
			s.unlinked = true;
			own[concept] = { kind: 'meaning', gloss: { [(extra?.gl as Lang) ?? 'en']: gloss }, status: 'proposed', unlinked: true, ...(extra?.m ? { mt: extra.m } : {}) };
		}
		if (conf) s.confidence = conf;
		if (extra?.t) s.tags = extra.t;
		if (extra?.e) s.example = extra.e;
		if (extra?.y) s.history = extra.y;
		if (extra?.v) s.vocalized = extra.v;
		if (extra?.w) s.names = extra.w;
		if (extra?.h?.length) s.heads = extra.h;
		if (extra?.o !== undefined) s.isHead = extra.o;
		return s;
	});
	const entry: Entry = { id, lang, lemma: p.w ?? lemmaOf(id), pos: p.p, kind: p.k ?? 'word', keys: [], senses };
	if (p.v) entry.vocalized = p.v;
	if (p.t) entry.translit = p.t;
	if (p.r) entry.variety = p.r;
	if (p.f) entry.forms = p.f;
	if (p.i) entry.ipa = p.i;
	if (p.o) entry.root = p.o;
	if (p.pt) entry.pattern = p.pt;
	if (p.ob) entry.rootBy = p.ob === 'ai' ? 'ai' : 'analyzer';
	if (p.fo) entry.of = p.fo;
	if (p.y) entry.etymology = p.y;
	if (p.d) entry.dict = p.d;
	if (p.x) entry.ex = true;
	if (p.g?.length) entry.heads = p.g;
	return { entry, own };
}

export function expandConcept(p: PackedConcept): Concept {
	const [g, def, use, status] = p;
	const c: Concept = { kind: use ? 'use' : 'meaning', gloss: typeof g === 'string' ? { en: g } : g, status: status ?? 'proposed' };
	if (typeof g !== 'string') {
		// "ar~": a machine translation, kept apart from the dictionary's own glosses.
		const own: Partial<Record<Lang, string>> = {};
		const mt: Partial<Record<Lang, string>> = {};
		for (const [k, v] of Object.entries(g)) (k.endsWith('~') ? mt : own)[k.replace('~', '') as Lang] = v;
		c.gloss = own;
		if (Object.keys(mt).length) c.mt = mt;
	}
	if (def) c.def = def;
	return c;
}

const REF_SOURCE: Record<string, [Status, Source[]]> = {
	d: ['proposed', [{ type: 'dictionary' }]],
	a: ['approved', [{ type: 'ai', name: AI_REVIEW_NAME }]],
	p: ['proposed', [{ type: 'ai' }]],
	h: ['approved', [{ type: 'human' }]],
	u: ['proposed', [{ type: 'human' }]],
	c: ['proposed', [{ type: 'author' }]]
};

/**
 * A word known only from a meaning's list of words: enough to show and compare it, marked
 * partial until the whole word is read from its language's data.
 */
export function stubEntry(ref: WordRef, concept: string): Entry {
	const [id, voc, pos, code, read] = ref;
	const [status, sources] = REF_SOURCE[code] ?? REF_SOURCE.d;
	const e: Entry = { id, lang: langOf(id), lemma: lemmaOf(id), pos, kind: 'word', keys: [], senses: [{ concept, pos, status, sources, ...(read ? { vocalized: read } : {}) }], partial: true };
	if (voc) e.vocalized = voc;
	return e;
}

/** The gloss to show in `locale`, and the language it is written in when that isn't `locale`. */
export interface GlossText {
	text: string;
	/** The gloss's language when it isn't the reader's. */
	lang?: Lang;
	/** Markers on the text: "mt" for a machine translation. */
	marks?: MarkerKind[];
	/** For a translation, the wording it was translated from. */
	original?: { text: string; lang: Lang };
}

/**
 * A meaning's gloss in the reader's language: the dictionary's own, else a machine translation
 * (marked, with the original beside it), else the dictionary's in another language.
 * `original` skips translations, for readers who always want the original wording.
 */
export function glossOf(c: Concept | undefined, locale: Lang, opts: { original?: boolean } = {}): GlossText {
	if (!c) return { text: '' };
	const own = c.gloss[locale];
	if (own) return { text: own };
	let first: GlossText = { text: '' };
	for (const l of ['en', 'ar', 'it', 'fa'] as Lang[]) {
		const g = c.gloss[l];
		if (g) {
			first = { text: g, lang: l };
			break;
		}
	}
	const mt = c.mt?.[locale];
	if (mt && first.text && !opts.original) return { text: mt, marks: ['mt'], original: { text: first.text, lang: first.lang! } };
	return first;
}
