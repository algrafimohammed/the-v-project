<script lang="ts">
	import { tick } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { myIpa } from '#lib/myipa.svelte.ts';
	import { addHref } from '#lib/prefs.svelte.ts';
	import CardShell, { type CardHost } from './CardShell.svelte';
	import SpeakButton from './SpeakButton.svelte';
	import { rootView } from '#lib/rootview.svelte.ts';
	import { patternNote, tidyAr } from '#lib/patterns.ts';
	import { fill, t, type Locale } from '#lib/i18n.ts';
	import { displayLemma } from '#lib/data.ts';
	import { forvoUrl, sourceUrl, wiktionaryUrl } from '#lib/cards.svelte.ts';
	import { dictionary, type Example } from '#lib/dictionary.svelte.ts';

	const DICT_NAMES: Record<string, string> = {
		wiktionary: 'Wiktionary (CC BY-SA 4.0)',
		itwikt: 'Wikizionario (CC BY-SA 4.0)',
		wikidata: 'Wikidata (CC0)',
		northeuralex: 'NorthEuraLex (CC BY-SA 4.0)',
		pianigiani: 'Pianigiani, 1907'
	};
	/** The name each dictionary goes by in the data's sources. */
	const SOURCE_OF: Record<string, string> = { wiktionary: 'Wiktionary', itwikt: 'Italian Wiktionary', wikidata: 'Wikidata' };
	import type { Data, Entry, Sense } from '#lib/types.ts';

	const base = siteBase();

	/**
	 * A word's card: what the data knows of its history and forms (root, origin,
	 * dialect, other forms, how it got the meaning in view) and a link to hear
	 * a native speaker. Only fields with data show. A click on the card, or its
	 * Add button, puts the word on the compare canvas.
	 */
	let {
		id,
		entry,
		sense,
		data,
		locale,
		pinned,
		x,
		y,
		z = 1,
		card = $bindable(null),
		onadd,
		onsave,
		isSaved = false,
		onety,
		item,
		onpin,
		ondrop,
		host,
		quick = false,
		onclose,
		onpointerenter,
		onpointerleave
	}: {
		id: string;
		entry: Entry;
		/** This word's link to the meaning in view, for "how it got this meaning". */
		sense?: Sense;
		data: Data;
		locale: Locale;
		pinned: boolean;
		x: number;
		y: number;
		z?: number;
		card?: HTMLElement | null;
		/** Leave out to hide the Add button (the word is already the one on the canvas). */
		onadd?: (e: Entry) => void;
		/** Keeps this word on the Saved screen. */
		onsave?: (e: Entry) => void;
		/** This word is on the Saved screen already. */
		isSaved?: boolean;
		/** Shows the word's etymology tree on the Canvas screen. */
		onety?: (e: Entry) => void;
		/** What the card is about, so that another word's card starts from its own place. */
		item: string;
		onpin?: () => void;
		ondrop?: (at: { x: number; y: number }, z: number, sized?: boolean) => void;
		/** Set for a card that is a thing on the canvas. */
		host?: CardHost;
		quick?: boolean;
		onclose: (returnFocus: boolean) => void;
		onpointerenter?: () => void;
		onpointerleave?: () => void;
	} = $props();

	const m = $derived(t(locale));
	const tab = $derived(pinned ? 0 : -1);
	let shell: CardShell | undefined = $state();

	const regionLabel = (v: string) => data.tags.region?.values[v]?.[locale] ?? v;
	// Dialect: a region other than Modern Standard on this meaning, or a variety other than MSA on the word.
	const dialect = $derived.by(() => {
		const out = new Set<string>();
		for (const v of sense?.tags?.region ?? []) if (v !== 'msa') out.add(regionLabel(v));
		if (entry.variety && entry.variety !== 'msa') out.add(regionLabel(entry.variety));
		return [...out];
	});
	const forms = $derived((entry.forms ?? []).filter((f) => f !== entry.lemma && f !== entry.vocalized));
	const facts = $derived(!!(entry.of?.length || entry.root || entry.etymology || dialect.length || forms.length || sense?.history));

	/** The pronunciation the person wrote for it, and the one being written. */
	const mine = $derived(entry.ipa ? undefined : myIpa.get(entry.id));
	let ipaDraft = $state<string | null>(null);
	let ipaInput: HTMLInputElement | undefined = $state();
	const wordId = $derived(entry.id);
	$effect(() => {
		void wordId;
		ipaDraft = null;
	});
	function keepIpa() {
		myIpa.set(entry.id, ipaDraft ?? '');
		ipaDraft = null;
	}

	// Example sentences download only when asked for.
	let examples = $state<Example[] | null>(null);
	let exLoading = $state(false);
	/** They couldn't be fetched, which is not the same as having none. */
	let exFailed = $state(false);
	let exFor = '';
	$effect(() => {
		if (entry.id !== exFor) {
			exFor = entry.id;
			examples = null;
			exFailed = false;
		}
	});
	async function loadExamples() {
		exLoading = true;
		exFailed = false;
		const id = entry.id;
		const got = await dictionary.examples(entry).catch(() => null);
		if (entry.id === id) {
			examples = got;
			exFailed = !got;
		}
		exLoading = false;
	}
	/** A translation in the site's language, else in English. */
	const translation = (x: Example) => (locale !== entry.lang && x.tr?.[locale]) ? { lang: locale, ...x.tr[locale]! } : entry.lang !== 'en' && x.tr?.en ? { lang: 'en', ...x.tr.en } : null;

	export function focus() {
		shell?.focus();
	}
</script>

<CardShell
	bind:this={shell}
	bind:card
	kind="word"
	{id}
	label={displayLemma(entry)}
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
	onbody={onadd && (() => onadd(entry))}
	{onpointerenter}
	{onpointerleave}
>
	{#snippet title()}
		<p class="title">
			<bdi class="hw" lang={entry.lang}>{displayLemma(entry)}</bdi>
			<SpeakButton text={displayLemma(entry)} lang={entry.lang} {locale} {tab} />
			<span class="lang">{m.langName[entry.lang]}</span>
		</p>
		{#snippet said(text: string)}<span class="sr-only">{m.ipa}: </span><span class="ipa" lang="{entry.lang}-fonipa" dir="ltr">{text}</span>{/snippet}
		{#if entry.translit || entry.ipa || mine}
			<p class="translit">
				{#if entry.translit}<span lang="{entry.lang}-Latn">{entry.translit}</span>{/if}
				{#if entry.translit && (entry.ipa || mine)}<span aria-hidden="true"> · </span>{/if}
				{#if entry.ipa}{@render said(entry.ipa)}{:else if mine}{@render said(mine)} <span class="amark">{m.ipaMine}</span>{/if}
			</p>
		{/if}
	{/snippet}

	{#if onadd || onsave || onety}
		<div class="hc-row">
			{#if onadd}
				<button type="button" class="hc-btn main" tabindex={tab} aria-label={fill(m.addToCanvas, { a: displayLemma(entry) })} onclick={() => onadd(entry)}>{m.addPlus}</button>
			{/if}
			{#if onsave}
				<button type="button" class="hc-btn" class:done={isSaved} aria-pressed={isSaved} tabindex={tab} onclick={() => onsave(entry)}
					><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
						><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" /></svg
					>{isSaved ? m.saved : m.saveWord}</button
				>
			{/if}
			{#if onety}
				<button type="button" class="hc-btn" tabindex={tab} onclick={() => onety(entry)}>{m.addKindEty}</button>
			{/if}
		</div>
	{/if}

	{#if !entry.ipa}
		<!-- No dictionary says how it is pronounced: the person can write it, for this device. -->
		{#if ipaDraft === null}
			<p class="hc-row"><button type="button" class="hc-btn" tabindex={tab} onclick={() => ((ipaDraft = mine ?? ''), tick().then(() => ipaInput?.focus()))}>{mine ? m.ipaEdit : m.ipaAdd}</button></p>
		{:else}
			<form class="ipa-form" onsubmit={(ev) => (ev.preventDefault(), keepIpa())}>
				<label for="ipa-{id}">{m.ipa}</label>
				<input id="ipa-{id}" bind:this={ipaInput} bind:value={ipaDraft} dir="ltr" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="/…/" maxlength="80" tabindex={tab} onkeydown={(ev) => ev.key === 'Escape' && (ev.preventDefault(), ev.stopPropagation(), (ipaDraft = null))} />
				<button type="submit" class="hc-btn main" tabindex={tab}>{m.saveShort}</button>
			</form>
		{/if}
	{/if}

	{#if facts}
		<dl class="hc-part">
			{#if entry.of?.length}
				<dt>{m.formOf}</dt>
				<dd dir="auto">{#each entry.of as id, i (id)}{#if i}{entry.lang === 'ar' || entry.lang === 'fa' ? '، ' : ', '}{/if}<a href={addHref(base, locale, 'compare', { kind: 'w', id })} tabindex={tab}><bdi lang={entry.lang}>{id.slice(3)}</bdi></a>{/each}</dd>
			{/if}
			{#if entry.root}<dt>{m.root}</dt><dd
					><button type="button" class="rootbtn" tabindex={tab} title={fill(m.showRoot, { r: entry.root })} onclick={(ev) => rootView.open(entry.root!, null, ev.currentTarget)}><bdi lang={entry.lang}>{entry.root}</bdi></button
					>{#if entry.pattern}<span class="wazn">· <bdi lang="ar" dir="rtl">{tidyAr(entry.pattern)}</bdi>{#if patternNote(entry.pattern, entry.pos === 'verb' ? 'verb' : 'noun', locale)}<span class="wnote"> {patternNote(entry.pattern, entry.pos === 'verb' ? 'verb' : 'noun', locale)}</span>{/if}</span>{/if}{#if entry.rootBy}<span class="amark">{entry.rootBy === 'ai' ? m.aiRootMark : m.analyzerMark}</span>{/if}</dd
				>{/if}
			{#if entry.etymology}<dt>{m.origin}</dt><dd><bdi lang="en" dir="ltr">{entry.etymology}</bdi></dd>{/if}
			{#if dialect.length}<dt>{m.dialect}</dt><dd>{dialect.join(', ')}</dd>{/if}
			{#if forms.length}
				<dt>{m.otherForms}</dt>
				<dd dir="auto">{#each forms as f, i (f)}{#if i}{entry.lang === 'ar' || entry.lang === 'fa' ? '، ' : ', '}{/if}<bdi lang={entry.lang}>{f}</bdi>{/each}</dd>
			{/if}
			{#if sense?.history}<dt>{m.howMeaning}</dt><dd>{sense.history}</dd>{/if}
		</dl>
	{:else if entry.partial}
		<p class="hc-part none" role="status">{m.loadingWord}</p>
	{:else}
		<p class="hc-part none">{m.noFacts}</p>
	{/if}

	{#if entry.ex}
		<div class="hc-part ex">
			{#if examples?.length}
				<p class="ex-title">{m.examples}</p>
				<ul>
					{#each examples as x (x.id)}
						{@const tr = translation(x)}
						<li>
							<bdi lang={entry.lang} dir="auto">{x.t}</bdi>
							{#if tr}<span class="ex-tr" lang={tr.lang} dir="auto">{tr.t}</span>{/if}
						</li>
					{/each}
				</ul>
				<p class="hc-note">
					{m.examplesFrom}
					<a href="https://tatoeba.org/sentences/show/{examples[0].id}" target="_blank" rel="noopener noreferrer" tabindex={tab}
						>Tatoeba<span class="sr-only"> ({m.newTab})</span></a
					> (CC BY 2.0 FR)
				</p>
			{:else if examples}
				<p class="none">{m.noExamples}</p>
			{:else}
				{#if exFailed}<p class="none" role="alert">{m.examplesFailed}</p>{/if}
				<button type="button" class="hc-btn" tabindex={tab} onclick={loadExamples} disabled={exLoading}>
					{exLoading ? m.loadingExamples : exFailed ? m.retry : m.showExamples}
				</button>
			{/if}
		</div>
	{/if}

	<div class="hc-part links">
		<a href={forvoUrl(entry.lemma, entry.lang)} target="_blank" rel="noopener noreferrer" tabindex={tab}>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M4 10v4h3l4 4V6L7 10H4z" fill="currentColor" />
				<path d="M15 9a4 4 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
			</svg>
			{m.listenForvo}<span class="sr-only"> ({m.newTab})</span>
		</a>
		<a href={wiktionaryUrl(entry.lemma, entry.lang)} target="_blank" rel="noopener noreferrer" tabindex={tab}>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path d="M5 4.5h9.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2zM16.5 7.5H19V20h-2.5M8 9h5.5M8 12.5h5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
			</svg>
			{m.wiktionary}<span class="sr-only"> ({m.newTab})</span>
		</a>
		{#if entry.dict?.length}
			<p class="hc-note">
				{fill(m.dictionaryCredit, { a: '' }).trim()}
				{#each entry.dict as d, i (d)}{@const url = sourceUrl(SOURCE_OF[d] ?? d, entry.lemma, entry.lang)}{#if i}{', '}{/if}{#if url}<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							tabindex={tab}><bdi>{DICT_NAMES[d] ?? d}</bdi><span class="sr-only"> ({m.newTab})</span></a
						>{:else}<bdi>{DICT_NAMES[d] ?? d}</bdi>{/if}{/each}
			</p>
		{/if}
	</div>
</CardShell>

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.5rem;
		margin: 0;
	}
	.title .hw {
		font-size: 1.45em;
		font-weight: 700;
		line-height: 1.3;
	}
	.lang {
		color: var(--muted);
		font-size: 0.9em;
	}
	.translit {
		margin: 0;
		color: var(--muted);
		font-style: italic;
	}
	.ipa-form {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-block: 0.5rem;
	}
	.ipa-form label {
		font-size: 0.85em;
		color: var(--muted);
	}
	.ipa-form input {
		flex: 1;
		min-width: 0;
		min-height: 36px;
		padding: 0.2rem 0.5rem;
		font-size: 1em;
	}
	.ipa {
		font-family: 'Charis SIL', 'Doulos SIL', 'Gentium Plus', 'Noto Sans', 'Segoe UI', sans-serif;
	}
	dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.4rem 0.8rem;
	}
	dt {
		color: var(--muted);
	}
	dd {
		margin: 0;
	}
	.none {
		margin: 0;
		color: var(--muted);
	}
	.ex-title {
		margin: 0 0 0.35rem;
		font-weight: 650;
		font-size: 0.92em;
		color: var(--muted);
	}
	.ex ul {
		margin: 0;
		padding-inline-start: 1.1rem;
		display: grid;
		gap: 0.45rem;
	}
	.ex-tr {
		display: block;
		color: var(--muted);
	}
	.ex .hc-note {
		margin: 0.5rem 0 0;
	}
	.links {
		display: grid;
		justify-items: start;
		gap: 0.35rem;
	}
	.links > a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 28px;
		font-weight: 600;
	}
	.links .hc-note {
		margin: 0.2rem 0 0;
	}
	.rootbtn {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline dotted;
		cursor: pointer;
	}
	.wazn {
		margin-inline-start: 0.35rem;
	}
	.wnote {
		color: var(--muted);
		font-size: 0.95em;
	}
	.amark {
		margin-inline-start: 0.35rem;
		padding: 0 0.35rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		font-size: 0.75em;
		color: var(--muted);
	}
</style>
