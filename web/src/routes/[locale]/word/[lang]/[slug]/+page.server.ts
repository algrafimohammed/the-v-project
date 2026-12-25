import { error } from '@sveltejs/kit';
import { LOCALES, isLocale } from '#lib/i18n.ts';
import { entryFromSlug, entrySlug } from '#lib/data.ts';
import { glossOf } from '#lib/db/pack.ts';
import { featuredIds, serverData } from '#lib/server/data.ts';
import type { Entry } from '#lib/types.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

/** Prebuilt pages: the prototype's words for now (step 5 adds the most common words). */
export const entries: EntryGenerator = () => {
	const { data } = serverData();
	return LOCALES.flatMap((locale) =>
		featuredIds()
			.map((id) => data.entries.get(id)!)
			.map((e) => ({ locale, lang: e.lang, slug: entrySlug(e) }))
	);
};

/** Only what this page shows: the word, its meanings and the words that share each meaning. */
export const load: PageServerLoad = ({ params }) => {
	const { data, featured } = serverData();
	if (!isLocale(params.lang) || !isLocale(params.locale)) error(404, 'Not found');
	const locale = params.locale;
	const entry = entryFromSlug(data, params.lang, params.slug);
	if (!entry || !featured[entry.id]) error(404, 'Not found');
	const slim = (e: Entry) => ({
		id: e.id,
		lang: e.lang,
		lemma: e.lemma,
		vocalized: e.vocalized,
		homograph: e.homograph,
		slug: entrySlug(e),
		page: !!featured[e.id]
	});
	const meanings = entry.senses.map((sense) => ({
		sense,
		concept: data.concepts[sense.concept],
		gloss: glossOf(data.concepts[sense.concept], locale),
		others: (data.byConcept.get(sense.concept) ?? []).filter((e) => e.id !== entry.id).map(slim)
	}));
	const tags = Object.fromEntries(
		[...new Set(entry.senses.flatMap((s) => Object.keys(s.tags ?? {})))].map((k) => [k, data.tags[k]])
	);
	return { entry: { ...entry, keys: [] }, meanings, tags, variety: data.tags.region.values[entry.variety ?? ''] ?? null };
};
