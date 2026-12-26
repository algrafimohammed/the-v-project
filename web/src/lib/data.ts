import type { Lang } from './i18n';
import type { Data, Entry, Sense } from './types';

/** Words in `lang` that share `concept`, leaving out the given ids. */
export function equivalents(data: Data, concept: string, lang: Lang, exclude: string[] = []): Entry[] {
	return (data.byConcept.get(concept) ?? []).filter((e) => e.lang === lang && !exclude.includes(e.id));
}

/**
 * The word in `lang` that best matches `from`: the one sharing the most meanings with it,
 * and on a tie the one sharing its earliest (most common) meaning.
 */
export function bestMatch(data: Data, from: Entry, lang: Lang): Entry | null {
	if (from.lang === lang) return null;
	const score = new Map<string, { e: Entry; n: number; first: number }>();
	from.senses.forEach((s, i) => {
		for (const e of equivalents(data, s.concept, lang)) {
			const cur = score.get(e.id) ?? { e, n: 0, first: i };
			cur.n += 1;
			score.set(e.id, cur);
		}
	});
	const best = [...score.values()].sort((x, y) => y.n - x.n || x.first - y.first)[0];
	return best?.e ?? null;
}

/** The form to show: vocalized Arabic where we have it. */
export function displayLemma(e: Entry): string {
	return e.vocalized ?? e.lemma;
}

/** The word as it is read when it has this meaning: ملك is مَلِك for "king" and مَلَك for "angel". */
export function readAs(e: Entry, s: Sense): string {
	return s.vocalized ?? displayLemma(e);
}
