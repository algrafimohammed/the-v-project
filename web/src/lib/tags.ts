import type { Lang } from './i18n';
import type { Data, Sense } from './types';

/**
 * Every meaning card shows four groups of tags, in two rows: grammar and use on top, field and
 * source below.
 * - grammar: what part of speech the word is in this meaning (noun, verb…), always exactly one;
 * - use: how and where the meaning is used, at least one ("everyday" when a dictionary marks none);
 * - field: the subject it belongs to (domain) or what it does (greeting, blessing…), zero or more;
 * - source: where the link between word and meaning comes from, always exactly one: the most
 *   credible of its sources (a dictionary, then a person's entry, then AI).
 */
export type TagGroup = 'grammar' | 'usage' | 'field' | 'source';
export const TAG_GROUPS: TagGroup[] = ['grammar', 'usage', 'field', 'source'];
/** The two rows of a card. */
export const TAG_ROWS: TagGroup[][] = [
	['grammar', 'usage'],
	['field', 'source']
];

/** Tag categories in the data that make up each group. */
const FIELD_CATS = ['domain', 'function'];
/** The data's category for the grammar group (part of speech). */
export const GRAMMAR_CAT = 'pos';

export interface Tag {
	/** "category:value", e.g. "usage:everyday" or "source:ai_unreviewed". */
	key: string;
	group: TagGroup;
	label: string;
}

/** Other spellings the dictionaries use for the same part of speech. */
const POS_ALIASES: Record<string, string> = {
	adjective: 'adj',
	adverb: 'adv',
	interjection: 'intj',
	preposition: 'prep',
	pronoun: 'pron',
	numeral: 'num',
	conjunction: 'conj',
	determiner: 'det',
	proper_noun: 'name',
	'proper noun': 'name'
};
/** Parts of speech the app has a label for; any other is shown as "other". */
export const POS_VALUES = [
	'noun',
	'verb',
	'adj',
	'adv',
	'name',
	'pron',
	'prep',
	'postp',
	'conj',
	'intj',
	'num',
	'det',
	'article',
	'particle',
	'phrase',
	'prep_phrase',
	'proverb',
	'prefix',
	'suffix',
	'contraction',
	'symbol',
	'other'
] as const;

/** The one grammar value of a meaning, from its part of speech. */
export function grammarValue(pos: string | undefined): string {
	const p = (pos ?? '').trim().toLowerCase();
	const v = POS_ALIASES[p] ?? p;
	return (POS_VALUES as readonly string[]).includes(v) ? v : 'other';
}

/** Sources from most to least credible: a dictionary, a person's entry, the author's, then AI. */
export const SOURCE_RANK = ['dictionary', 'user', 'author', 'ai_reviewed', 'ai_unreviewed'] as const;

/** The one source value shown for a link: the most credible of its sources. */
export function sourceValue(s: Sense): string {
	const out = new Set<string>();
	for (const src of s.sources) {
		if (src.type === 'dictionary') out.add('dictionary');
		else if (src.type === 'author') out.add('author');
		else if (src.type === 'human') out.add('user');
		else out.add(s.status === 'approved' ? 'ai_reviewed' : 'ai_unreviewed');
	}
	// A meaning with no source recorded comes from a dictionary: every link without one does.
	return SOURCE_RANK.find((v) => out.has(v)) ?? 'dictionary';
}

/** Use values of a link: its own, or "everyday" when none is marked. */
export function usageValues(s: Sense): string[] {
	const u = s.tags?.usage ?? [];
	return u.length ? u : ['everyday'];
}

/** Dictionaries to credit at the foot of a meaning card. */
export function dictionaryNames(s: Sense): string[] {
	return [...new Set(s.sources.filter((x) => x.type === 'dictionary' && x.name).map((x) => x.name!))];
}

/** The tag keys of one link, by group: one grammar, one or more uses, any fields, one source. */
export function groupKeys(s: Sense): Record<TagGroup, string[]> {
	const t = s.tags ?? {};
	return {
		grammar: [`${GRAMMAR_CAT}:${grammarValue(s.pos)}`],
		usage: usageValues(s).map((v) => `usage:${v}`),
		field: FIELD_CATS.flatMap((cat) => (t[cat] ?? []).map((v) => `${cat}:${v}`)),
		source: [`source:${sourceValue(s)}`]
	};
}

export function allKeys(s: Sense): string[] {
	const g = groupKeys(s);
	return TAG_GROUPS.flatMap((group) => g[group]);
}

export function tagLabel(data: Data, key: string, lang: Lang): string {
	const [cat, value] = key.split(':');
	return data.tags[cat]?.values[value]?.[lang] ?? readable(value);
}

/** A tag value with no label in the data, made readable: "ai_unreviewed" → "AI unreviewed". */
export function readable(value: string): string {
	const s = value.replace(/[_-]+/g, ' ').trim().replace(/^ai\b/i, 'AI');
	return s.charAt(0).toUpperCase() + s.slice(1);
}

const GROUP_CAT: Record<TagGroup, string> = { grammar: GRAMMAR_CAT, usage: 'usage', field: 'domain', source: 'source' };

export function groupLabel(data: Data, group: TagGroup, lang: Lang): string {
	return data.tags[GROUP_CAT[group]]?.label[lang] ?? readable(group);
}

export function senseTagsByGroup(data: Data, s: Sense, lang: Lang): Record<TagGroup, Tag[]> {
	const g = groupKeys(s);
	const make = (group: TagGroup) => g[group].map((key) => ({ key, group, label: tagLabel(data, key, lang) }));
	return { grammar: make('grammar'), usage: make('usage'), field: make('field'), source: make('source') };
}

/** A link is hidden when any of its tags is hidden by the filter. */
export function isHidden(s: Sense, hidden: Set<string>): boolean {
	return hidden.size > 0 && allKeys(s).some((k) => hidden.has(k));
}

/** Whether nothing of a word is left once the hidden tags are: all its meanings carry one. */
export const allHidden = (senses: Sense[], hidden: Set<string>): boolean => senses.length > 0 && senses.every((s) => isHidden(s, hidden));

/** Tag keys present on the given links, by group, in the order the data lists them. */
export function keysInUse(data: Data, senses: Sense[]): Record<TagGroup, string[]> {
	const seen = new Set(senses.flatMap(allKeys));
	const ordered = (cats: string[]) =>
		cats.flatMap((cat) => Object.keys(data.tags[cat]?.values ?? {}).map((v) => `${cat}:${v}`)).filter((k) => seen.has(k));
	return { grammar: ordered([GRAMMAR_CAT]), usage: ordered(['usage']), field: ordered(FIELD_CATS), source: ordered(['source']) };
}

/**
 * Whether a link shows under a "show only" filter: for every group with tags picked, the link has
 * at least one of them. Nothing picked shows everything.
 */
export function matchesPicked(s: Sense, picked: Set<string>): boolean {
	if (!picked.size) return true;
	const g = groupKeys(s);
	for (const group of TAG_GROUPS) {
		const want = [...picked].filter((k) => groupOfKey(k) === group);
		if (want.length && !g[group].some((k) => want.includes(k))) return false;
	}
	return true;
}

/** The opposite of matchesPicked, for a filter that hides: false when the meaning has any picked tag. */
export function lacksPicked(s: Sense, picked: Set<string>): boolean {
	if (!picked.size) return true;
	const g = groupKeys(s);
	for (const group of TAG_GROUPS) if (g[group].some((k) => picked.has(k))) return false;
	return true;
}

/** The group a tag key belongs to, from its category. */
export function groupOfKey(key: string): TagGroup {
	const cat = key.split(':')[0];
	if (cat === GRAMMAR_CAT) return 'grammar';
	if (cat === 'usage') return 'usage';
	if (cat === 'source') return 'source';
	return 'field';
}

/** Picked tags that some link on screen still has; the rest are dropped so no filter stays stuck on. */
export function prunePicked(picked: Set<string>, inUse: Record<TagGroup, string[]>): Set<string> {
	const all = new Set(TAG_GROUPS.flatMap((g) => inUse[g]));
	const next = new Set([...picked].filter((k) => all.has(k)));
	return next.size === picked.size ? picked : next;
}
