<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { LOCALES, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { displayLemma } from '#lib/data.ts';
	import type { Data, Entry } from '#lib/types.ts';
	import TagChips from '#lib/components/TagChips.svelte';
	import SenseDetails from '#lib/components/SenseDetails.svelte';
	import Fmt from '#lib/components/Fmt.svelte';
	import Gloss from '#lib/components/Gloss.svelte';
	import Marker from '#lib/components/Marker.svelte';
	import { ads } from '#lib/ads.svelte.ts';
	import { OFFENSIVE_KEYS } from '#lib/settings.svelte.ts';
	import { isHidden } from '#lib/tags.ts';

	const base = siteBase();

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const entry = $derived(pd.entry as Entry);
	// TagChips and Fmt need only these parts of the full dataset.
	const tagData = $derived({ tags: pd.tags } as unknown as Data);
	const posName = $derived(m.pos[entry.pos as keyof typeof m.pos] ?? entry.pos);
	// Own language first, then the site language, then the rest.
	const langOrder = $derived(
		[entry.lang, locale, ...LOCALES].filter((l, i, arr) => arr.indexOf(l) === i) as Lang[]
	);
	const asEntry = (o: { id: string; lang: Lang; lemma: string; vocalized?: string }) => o as unknown as Entry;

	// Ads show only beside words with their meanings, and never beside one marked offensive (ads.ts).
	const OFFENSIVE = new Set(OFFENSIVE_KEYS);
	$effect(() => {
		ads.words = !pd.meanings.length ? 'none' : pd.meanings.some((x) => x.rude || isHidden(x.sense, OFFENSIVE)) ? 'offensive' : 'fine';
		return () => void (ads.words = 'none');
	});
</script>

<svelte:head>
	<title>{displayLemma(entry)} ({m.langName[entry.lang]}) — {m.titleSuffix}</title>
	<meta
		name="description"
		content="{displayLemma(entry)}: {pd.meanings.slice(0, 12).map((x) => x.gloss.text).join('; ')}"
	/>
</svelte:head>

<p class="crumb"><a href="{base}/{locale}/words/">{m.navWords}</a></p>

<h1><bdi class="hw" lang={entry.lang}>{displayLemma(entry)}</bdi></h1>

<section aria-labelledby="facts-title">
	<h2 id="facts-title" class="sr-only">{m.wordFacts}</h2>
	<dl class="facts">
		<div><dt>{m.language}</dt><dd>{m.langName[entry.lang]}</dd></div>
		<div><dt>{m.partOfSpeech}</dt><dd>{posName}</dd></div>
		{#if pd.variety}
			<div><dt>{m.variety}</dt><dd>{pd.variety[locale]}</dd></div>
		{/if}
		{#if entry.vocalized && entry.vocalized !== entry.lemma}
			<div><dt>{m.vocalized}</dt><dd lang={entry.lang} class="hw">{entry.vocalized}</dd></div>
		{/if}
		{#if entry.translit}
			<div><dt>{m.translit}</dt><dd><i lang="{entry.lang}-Latn" dir="ltr">{entry.translit}</i></dd></div>
		{/if}
		{#if entry.forms?.length}
			<div>
				<dt>{m.forms}</dt>
				<dd lang={entry.lang}>{entry.forms.join(locale === 'ar' || locale === 'fa' ? '، ' : ', ')}</dd>
			</div>
		{/if}
	</dl>
</section>

<section aria-labelledby="meanings-title">
	<h2 id="meanings-title"><Fmt template={m.meaningsOf} words={{ a: entry }} /> <span class="muted">({m.meanings(pd.meanings.length)})</span></h2>
	<ol class="meanings">
		{#each pd.meanings as item (item.sense.concept)}
			<li class="meaning">
				<h3 class="gloss">
					<Gloss text={item.gloss.text || item.sense.concept} {locale} lang={item.gloss.lang} />{#each item.gloss.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}{#if item.concept?.kind === 'use'}<span class="badge-use"
							>{m.useBadge}<span class="sr-only"> ({m.useExplain})</span></span
						>{/if}
				</h3>
				{#if item.sense.vocalized}<p class="read"><bdi class="hw" lang={entry.lang}>{item.sense.vocalized}</bdi></p>{/if}
				<TagChips sense={item.sense} data={tagData} {locale} />
				{#if item.others.length}
					<dl class="others">
						{#each langOrder as lang (lang)}
							{@const words = item.others.filter((o) => o.lang === lang)}
							{#if words.length}
								<div>
									<dt>{m.langName[lang]}</dt>
									<dd>
										<ul class="word-links">
											{#each words as o (o.id)}
												<li>
													{#if o.page}
														<a href="{base}/{locale}/word/{o.lang}/{o.slug}/" lang={o.lang} hreflang={o.lang}
															><bdi class="hw">{displayLemma(asEntry(o))}</bdi></a
														>
													{:else}
														<bdi class="hw" lang={o.lang}>{displayLemma(asEntry(o))}</bdi>
													{/if}
													<a class="cmp" href="{base}/{locale}/?a={encodeURIComponent(entry.id)}&b={encodeURIComponent(o.id)}"
														><Fmt template={m.compareLink} words={{ a: entry, b: asEntry(o) }} /></a
													>
												</li>
											{/each}
										</ul>
									</dd>
								</div>
							{/if}
						{/each}
					</dl>
				{:else}
					<p class="muted">{m.noOtherWords}</p>
				{/if}
				<SenseDetails concept={item.sense.concept} sides={[{ entry, sense: item.sense }]} {locale} />
			</li>
		{/each}
	</ol>
</section>

<style>
	.crumb {
		margin-block-end: 0.25rem;
	}
	h1 {
		font-size: clamp(2rem, 6vw, 3rem);
		margin-block-end: 0.25rem;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.75rem;
		margin: 0 0 1.5rem;
	}
	.facts dt {
		color: var(--muted);
		font-size: 0.9em;
	}
	.facts dd {
		margin: 0;
		font-weight: 600;
	}
	.meanings {
		padding-inline-start: 1.5rem;
	}
	.meaning {
		padding-block: 0.75rem;
		border-block-end: 1px solid var(--hairline);
	}
	.gloss {
		font-size: 1.05rem;
		margin: 0;
	}
	.read {
		margin: 0;
		font-weight: 600;
	}
	.others {
		display: grid;
		gap: 0.25rem;
		margin: 0.5rem 0 0;
	}
	.others > div {
		display: grid;
		grid-template-columns: minmax(6rem, max-content) 1fr;
		gap: 0.75rem;
		align-items: baseline;
	}
	.others dt {
		color: var(--muted);
	}
	.others dd {
		margin: 0;
	}
	.word-links {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
	}
	.word-links li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.6rem;
	}
	.word-links a {
		display: inline-block;
		padding-block: 0.3rem;
	}
	.cmp {
		font-size: 0.85em;
	}
</style>
