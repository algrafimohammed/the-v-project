import { error, redirect } from '@sveltejs/kit';
import { LOCALES, isLocale, type Lang } from '#lib/i18n.ts';
import { siteBase } from '#lib/base.ts';
import { nowIds } from '#lib/ids.ts';
import { glossOf } from '#lib/db/pack.ts';
import { featuredIds, serverData } from '#lib/server/data.ts';
import { OFFENSIVE_KEYS } from '#lib/settings.svelte.ts';
import { isHidden } from '#lib/tags.ts';
import type { Entry } from '#lib/types.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

/** The pages of words that were two entries, one for each reading: they lead to the word's page. */
const FORMER = (['ar:عالم', 'ar:أم', 'fa:گرم'] as const).flatMap((id) => [1, 2].map((n) => [id.slice(0, 2) as Lang, `${id.slice(3)}-${n}`] as const));

/** Prebuilt pages: the prototype's words for now (step 5 adds the most common words). */
export const entries: EntryGenerator = () => {
	const { data } = serverData();
	return LOCALES.flatMap((locale) =>
		featuredIds()
			.map((id) => data.entries.get(id)!)
			.map((e) => ({ locale, lang: e.lang, slug: e.lemma }))
			.concat(FORMER.map(([lang, slug]) => ({ locale, lang, slug })))
	);
};

const OFFENSIVE = new Set(OFFENSIVE_KEYS);

/** Only what this page shows: the word, its meanings and the words that share each meaning. */
export const load: PageServerLoad = ({ params }) => {
	const { data, featured } = serverData();
	if (!isLocale(params.lang) || !isLocale(params.locale)) error(404, 'Not found');
	const locale = params.locale;
	if (FORMER.some(([lang, slug]) => lang === params.lang && slug === params.slug))
		redirect(308, `${siteBase()}/${locale}/word/${params.lang}/${encodeURIComponent(params.slug.slice(0, -2))}/`);
	const entry = data.entries.get(`${params.lang}:${params.slug}`);
	if (!entry || !featured[entry.id]) error(404, 'Not found');
	const slim = (e: Entry, concept: string) => ({
		id: e.id,
		lang: e.lang,
		lemma: e.lemma,
		vocalized: e.senses.find((s) => s.concept === concept)?.vocalized ?? e.vocalized,
		slug: e.lemma,
		page: !!featured[e.id]
	});
	const meanings = entry.senses.map((sense) => ({
		sense,
		concept: data.concepts[sense.concept],
		gloss: glossOf(data.concepts[sense.concept], locale),
		others: (data.byConcept.get(sense.concept) ?? []).filter((e) => e.id !== entry.id).map((e) => slim(e, sense.concept)),
		/** One of those is marked offensive in it: no ad stands beside it. */
		rude: (data.byConcept.get(sense.concept) ?? []).some((e) => e.senses.some((s) => s.concept === sense.concept && isHidden(s, OFFENSIVE)))
	}));
	const tags = Object.fromEntries(
		[...new Set(entry.senses.flatMap((s) => Object.keys(s.tags ?? {})))].map((k) => [k, data.tags[k]])
	);
	return { entry: { ...entry, keys: [] }, meanings, tags, variety: data.tags.region.values[entry.variety ?? ''] ?? null };
};
