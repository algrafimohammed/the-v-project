import type { Lang } from './i18n';
import type { Data, Entry } from './types';

/** URL path segment for a word page: the lemma, plus "-2" for a second homograph. */
export function entrySlug(e: Pick<Entry, 'lemma' | 'homograph'>): string {
	return e.homograph ? `${e.lemma}-${e.homograph}` : e.lemma;
}

export function entryFromSlug(data: Data, lang: Lang, slug: string): Entry | undefined {
	const plain = data.entries.get(`${lang}:${slug}`);
	if (plain) return plain;
	const m = /^(.*)-(\d+)$/.exec(slug);
	return m ? data.entries.get(`${lang}:${m[1]}:${m[2]}`) : undefined;
}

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
