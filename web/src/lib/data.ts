import type { Lang } from './i18n';
import type { Data, Entry, Sense } from './types';

/** Words in `lang` that share `concept`, leaving out the given ids. */
export function equivalents(data: Data, concept: string, lang: Lang, exclude: string[] = []): Entry[] {
	return (data.byConcept.get(concept) ?? []).filter((e) => e.lang === lang && !exclude.includes(e.id));
}

/**
 * The word in `lang` that best matches `from`: the one sharing the most meanings with it,
 * and on a tie the one sharing its earliest (most common) meaning. Only words that `shown` allows count.
 */
export function bestMatch(data: Data, from: Entry, lang: Lang, shown: (e: Entry) => boolean = () => true): Entry | null {
	if (from.lang === lang) return null;
	const score = new Map<string, { e: Entry; n: number; first: number }>();
	from.senses.forEach((s, i) => {
		for (const e of equivalents(data, s.concept, lang)) {
			if (!shown(e)) continue;
			const cur = score.get(e.id) ?? { e, n: 0, first: i };
			cur.n += 1;
			score.set(e.id, cur);
		}
	});
	const best = [...score.values()].sort((x, y) => y.n - x.n || x.first - y.first)[0];
	return best?.e ?? null;
}

/** Whether the word is read in more than one way, each with meanings of its own: عين is not one word but عَيْن and عَيَّنَ. */
export const manyReadings = (e: Entry): boolean => !!e.senses?.some((s) => s.vocalized && s.vocalized !== e.vocalized);

/**
 * The form to show for a word: vocalized Arabic where we have it. A word whose meanings are read in
 * different ways is shown without vowels, as no one way is right for all of it; each meaning has its own.
 */
export function displayLemma(e: Entry): string {
	return e.vocalized && !manyReadings(e) ? e.vocalized : e.lemma;
}

/** The word as it is read when it has this meaning: ملك is مَلِك for "king" and مَلَك for "angel". */
export function readAs(e: Entry, s: Sense): string {
	return s.vocalized ?? e.vocalized ?? e.lemma;
}

/** The word as it is read for a meaning, from the meaning's id. */
export function readFor(e: Entry, concept: string): string {
	const s = e.senses.find((x) => x.concept === concept);
	return s ? readAs(e, s) : displayLemma(e);
}

/** The word's meaning `concept`: one of its own, or another word's that only names it. */
export function senseOf(data: Data, e: Entry, concept: string): Sense | undefined {
	return e.senses.find((s) => s.concept === concept) ?? namedBy(e, data.byConcept.get(concept) ?? []).find((s) => s.concept === concept);
}

/** Meanings of other words on the canvas that only name this one: "yes", a meaning of نعم, is the word yes too. */
export function namedBy(e: Entry, others: Iterable<Entry>): Sense[] {
	const out: Sense[] = [];
	for (const o of others) if (o.id !== e.id) for (const s of o.senses) if (s.names === e.id && !out.some((x) => x.concept === s.concept)) out.push({ ...s, heads: undefined, isHead: undefined, vocalized: undefined });
	return out;
}
