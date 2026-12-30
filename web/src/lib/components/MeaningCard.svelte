<script lang="ts">
	import CardShell, { type CardHost } from './CardShell.svelte';
	import SpeakButton from './SpeakButton.svelte';
	import { siteBase } from '#lib/base.ts';
	import { goto } from '$app/navigation';
	import { fill, t, type Locale } from '#lib/i18n.ts';
	import { readAs } from '#lib/data.ts';
	import { glossOf } from '#lib/db/pack.ts';
	import { dictionaryNames, senseTagsByGroup, groupLabel, TAG_ROWS } from '#lib/tags.ts';
	import { sourceUrl } from '#lib/cards.svelte.ts';
	import type { Data, Entry, Sense } from '#lib/types.ts';
	import Gloss from './Gloss.svelte';
	import Marker from './Marker.svelte';
	import { settings } from '#lib/settings.svelte.ts';

	const base = siteBase();

	/**
	 * A meaning's card: only its tags, in four groups (grammar and use on one row, field and
	 * source below), a link to the words for this meaning in every language, and the
	 * dictionary credit at the foot. A click anywhere on the card opens that page.
	 */
	let {
		id,
		concept,
		sides,
		href: link = undefined,
		data,
		locale,
		pinned,
		x,
		y,
		z = 1,
		card = $bindable(null),
		item,
		onpin,
		ondrop,
		host,
		quick = false,
		onclose,
		onsave,
		isSaved = false,
		onadd,
		onwords,
		onpointerenter,
		onpointerleave
	}: {
		id: string;
		concept: string;
		/** The words on screen that have this meaning, each with its own link. */
		sides: { entry: Entry; sense: Sense }[];
		/** Where "Words for this meaning" goes; null when the card is for a meaning already shown that way. */
		href?: string | null;
		data: Data;
		locale: Locale;
		pinned: boolean;
		x: number;
		y: number;
		z?: number;
		card?: HTMLElement | null;
		/** What the card is about, so that another meaning's card starts from its own place. */
		item: string;
		onpin?: () => void;
		ondrop?: (at: { x: number; y: number }, z: number, sized?: boolean) => void;
		/** Set for a card that is a thing on the canvas. */
		host?: CardHost;
		quick?: boolean;
		onclose: (returnFocus: boolean) => void;
		/** Keeps this meaning on the Saved screen. */
		onsave?: (concept: string) => void;
		/** This meaning is on the Saved screen already. */
		isSaved?: boolean;
		/** Puts this meaning on the canvas as a circle of its own: a click on the card does it. */
		onadd?: (concept: string) => void;
		/** Puts the words for this meaning, in every language, on this canvas (note 19); without it the button is a link. */
		onwords?: (concept: string) => void;
		onpointerenter?: () => void;
		onpointerleave?: () => void;
	} = $props();

	const m = $derived(t(locale));
	const tab = $derived(pinned ? 0 : -1);
	const href = $derived(link === undefined ? `${base}/${locale}/meaning/?c=${encodeURIComponent(concept)}` : link);
	const c = $derived(data.concepts[concept]);
	/** The text as the reader sees it by default: the dictionary's own, or a marked machine translation. */
	const tr = $derived(glossOf(c, locale));
	/** Which wording the reader asked for on this card; until they do, the setting decides. */
	let chosen = $state<{ concept: string; original: boolean } | null>(null);
	const showingOriginal = $derived(!!tr.original && (chosen?.concept === concept ? chosen.original : settings.showOriginal));
	const g = $derived(showingOriginal && tr.original ? { text: tr.original.text, lang: tr.original.lang, marks: undefined } : tr);
	/** Each dictionary once, linked to the first word on screen it vouches for, at this meaning. */
	const credits = $derived.by(() => {
		const out: { name: string; url: string | null }[] = [];
		for (const s of sides)
			for (const name of dictionaryNames(s.sense))
				if (!out.some((x) => x.name === name)) out.push({ name, url: sourceUrl(name, s.entry.lemma, s.entry.lang, (name === 'Italian Wiktionary' ? c?.gloss?.it : c?.gloss?.en) ?? (tr.original?.text ?? tr.text)) });
		return out;
	});
	let shell: CardShell | undefined = $state();

	export function focus() {
		shell?.focus();
	}

	function body() {
		if (onadd) return onadd(concept);
		if (href) goto(href);
	}
</script>

<CardShell
	bind:this={shell}
	bind:card
	kind="meaning"
	{id}
	label={g.text || concept}
	{locale}
	{pinned}
	{x}
	{y}
	{z}
	{item}
	addable={!!onadd}
	{onclose}
	{onpin}
	{ondrop}
	{host}
	{quick}
	onbody={body}
	{onpointerenter}
	{onpointerleave}
>
	{#snippet title()}
		<p class="title"><Gloss text={g.text || concept} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}<SpeakButton text={g.text || concept} lang={g.lang ?? locale} {locale} {tab} /></p>
	{/snippet}

	{#if href || onsave}
		<div class="hc-row">
			{#if href && onwords}<button type="button" class="hc-btn main words-btn" tabindex={tab} onclick={() => onwords(concept)}>{m.wordsForThisMeaning}</button
				>{:else if href}<a class="hc-btn main words-btn" {href} tabindex={tab}>{m.wordsForThisMeaning}</a>{/if}
			{#if onsave}<button type="button" class="hc-btn" class:done={isSaved} aria-pressed={isSaved} tabindex={tab} onclick={() => onsave(concept)}
					><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
						><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" /></svg
					>{isSaved ? m.saved : m.saveMeaning}</button
				>{/if}
		</div>
	{/if}

	{#if tr.original}
		<p class="hc-part mark-line">
			{#if showingOriginal}{fill(m.originalIn, { l: m.langName[tr.original.lang] })}{:else}<Marker kind="mt" {locale} always />
				{m.markers.mt.card}{/if}
			·
			<button type="button" class="flip" tabindex={tab} aria-pressed={showingOriginal} onclick={() => (chosen = { concept, original: !showingOriginal })}
				>{showingOriginal ? m.showTranslation : m.showOriginalWording}</button
			>
		</p>
	{/if}
	{#if c?.def}<p class="hc-part"><bdi lang="en">{c.def}</bdi></p>{/if}

	{#each sides as side (side.entry.id)}
		{@const g = senseTagsByGroup(data, side.sense, locale)}
		<div class="hc-part">
			<!-- Arabic is written alike for words read differently, so its word is always there, with the vowels it has here. -->
			{#if sides.length > 1 || side.entry.lang === 'ar'}<p class="who"><bdi class="hw" lang={side.entry.lang}>{readAs(side.entry, side.sense)}</bdi></p>{/if}
			{#each TAG_ROWS as row, ri (ri)}
				<ul class="tags" class:second={ri > 0} aria-label={row.map((grp) => groupLabel(data, grp, locale)).join(', ')}>
					{#each row as grp (grp)}
						{#each g[grp] as tag (tag.key)}<li class="tag {grp} tag-{tag.key.split(':')[1]}"><span class="sr-only">{groupLabel(data, grp, locale)}: </span>{tag.label}</li>{/each}
					{/each}
				</ul>
			{/each}
		</div>
	{/each}

	{#if credits.length}
		<p class="hc-part hc-note">
			{fill(m.dictionaryCredit, { a: '' }).trim()}
			{#each credits as cr, i (cr.name)}{#if i}{', '}{/if}{#if cr.url}<a
						href={cr.url}
						target="_blank"
						rel="noopener noreferrer"
						tabindex={tab}
						title={fill(m.sourceLink, { a: cr.name })}><bdi>{cr.name}</bdi><span class="sr-only"> ({m.newTab})</span></a
					>{:else}<bdi>{cr.name}</bdi>{/if}{/each}
		</p>
	{/if}
</CardShell>

<style>
	.mark-line {
		color: var(--muted);
		font-size: 0.82rem;
	}
	.mark-line :global(.marker) {
		margin-inline: 0 0.25em;
	}
	.flip {
		min-height: 24px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-weight: 600;
		text-decoration: underline;
		cursor: pointer;
	}
	.title {
		margin: 0;
		font-weight: 650;
		font-size: 1.02em;
		line-height: 1.4;
	}
	.who {
		margin: 0 0 0.2rem;
		font-weight: 600;
		font-size: 0.95em;
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.tags.second {
		margin-block-start: 0.3rem;
	}
	.tag {
		padding: 0.05rem 0.55rem;
		border-radius: 999px;
		font-size: 0.86em;
		line-height: 1.6;
	}
	.tag.grammar {
		background: color-mix(in srgb, var(--accent) 16%, transparent);
		color: var(--text);
		font-weight: 600;
	}
	.tag.usage {
		background: var(--chip-bg);
		color: var(--chip-text);
		font-weight: 600;
	}
	.tag.field {
		border: 1px solid var(--border);
	}
	.tag.source {
		color: var(--muted);
		border: 1px dashed var(--border);
		font-size: 0.8em;
	}
	.tag.tag-ai_unreviewed {
		color: var(--note-border);
		border-color: var(--note-border);
	}
</style>
