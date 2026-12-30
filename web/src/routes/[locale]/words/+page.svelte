<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { LOCALES, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { glossOf } from '#lib/db/pack.ts';
	import { displayLemma } from '#lib/data.ts';
	import { OFFENSIVE_KEYS, settings } from '#lib/settings.svelte.ts';
	import { allHidden } from '#lib/tags.ts';
	import Gloss from '#lib/components/Gloss.svelte';
	import Marker from '#lib/components/Marker.svelte';
	import MicButton from '#lib/components/MicButton.svelte';
	import type { Hit } from '#lib/search.ts';
	import type { Entry } from '#lib/types.ts';
	import { onMount, tick, untrack } from 'svelte';
	import { prefs } from '#lib/prefs.svelte.ts';

	const base = siteBase();

	// Suggestions: in the prototype they wait on this device. Later they go to review and then to everyone.
	type Suggestion = { lang: Lang; word: string; meaning: string; note: string; at: string };
	const KEY = 'suggestions';
	let suggestions = $state<Suggestion[]>([]);
	let sLang = $state<Lang>('ar');
	let sWord = $state('');
	let sMeaning = $state('');
	let sNote = $state('');
	let sMsg = $state('');
	let sError = $state(false);
	let wordInput: HTMLInputElement | undefined = $state();
	onMount(() => {
		prefs.load();
		sLang = prefs.order(LOCALES)[0];
		readSuggestions();
		// The list is the same in every tab.
		const other = (e: StorageEvent) => (e.key === KEY || e.key === null) && readSuggestions();
		window.addEventListener('storage', other);
		return () => window.removeEventListener('storage', other);
	});
	const readSuggestions = () => (suggestions = prefs.getJSON<Suggestion[]>(KEY) ?? []);
	async function suggest(ev: SubmitEvent) {
		ev.preventDefault();
		if (!sWord.trim() || !sMeaning.trim()) {
			sError = true;
			sMsg = m.suggestNeedWord;
			await tick();
			wordInput?.focus();
			return;
		}
		readSuggestions();
		const more = [...suggestions, { lang: sLang, word: sWord.trim(), meaning: sMeaning.trim(), note: sNote.trim(), at: new Date().toISOString() }];
		if (!prefs.setJSON(KEY, more)) {
			// What was typed stays, to be copied or tried again.
			sError = true;
			sMsg = m.suggestNotKept;
			return;
		}
		suggestions = more;
		sWord = sMeaning = sNote = '';
		sError = false;
		sMsg = m.suggestDone;
	}
	function unsuggest(i: number) {
		const { at } = suggestions[i];
		readSuggestions();
		suggestions = suggestions.filter((x) => x.at !== at);
		prefs.setJSON(KEY, suggestions.length ? suggestions : null);
	}

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));

	// Every word in the downloaded dictionaries, searched on this device; the counts come from the manifest.
	let ready = $state(false);
	const load = () => dictionary.start(fetch, base).then(() => (ready = !dictionary.failed));
	onMount(() => {
		settings.load();
		load();
	});
	const counts = $derived(ready && dictionary.manifest ? LOCALES.map((l) => [l, dictionary.manifest!.languages[l]?.entries ?? 0] as const) : []);
	const total = $derived(counts.reduce((n, [, c]) => n + c, 0));
	const data = $derived(ready && dictionary.ready ? (void dictionary.version, dictionary.view()) : null);
	let filter = $state('');
	let found = $state.raw<Hit[]>([]);
	const OFFENSIVE = new Set(OFFENSIVE_KEYS);
	const hits = $derived(settings.hideOffensive ? found.filter((h) => !allHidden(h.entry.senses, OFFENSIVE)) : found);
	let missed = $state(false);
	let searched = $state('');
	let heard = $state('');
	let again = $state(0);
	/** Counts the searches, so that only the latest one shows its answer. */
	let seq = 0;
	// A language that finishes downloading brings its words into the results already shown.
	const dbs = $derived(LOCALES.map((l) => dictionary.langs[l].db + dictionary.langs[l].version).join());
	$effect(() => {
		void dbs;
		const q = filter.trim();
		const mine = ++seq;
		if (!q || !ready) {
			found = [];
			searched = '';
			return;
		}
		void again;
		untrack(() => dictionary.pause(250)).then(async () => {
			if (mine !== seq) return;
			const got = await dictionary.search(q, LOCALES, 60, () => mine === seq);
			if (mine === seq) {
				found = got.hits;
				missed = got.missed;
				searched = q;
			}
		});
	});
	const firstGloss = (e: Entry) => glossOf(data?.concepts[e.senses[0]?.concept], locale, { original: settings.showOriginal });
	const compareHref = (e: Entry) => `${base}/${locale}/?w=${encodeURIComponent(e.id)}`;
	/** Past the search, straight to the form for adding a word. */
	function skipToAdd(ev: MouseEvent) {
		ev.preventDefault();
		const h = document.getElementById('suggest-title');
		h?.scrollIntoView({ block: 'start' });
		h?.focus({ preventScroll: true });
	}
</script>

<svelte:head>
	<title>{m.wordsTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.wordsListText} />
</svelte:head>

<h1>{m.wordsTitle}</h1>
{#if dictionary.failed}
	<div class="failed" role="alert">
		<p>{m.loadError}</p>
		<button type="button" class="btn" onclick={load}>{m.retry}</button>
	</div>
{:else}
	<p>{total ? m.wordsIntro(total) : m.loading}</p>
{/if}
{#if counts.length}
	<ul class="counts still">
		{#each counts as [l, n] (l)}<li><span>{m.langName[l]}</span> <strong>{num(locale, n)}</strong></li>{/each}
	</ul>
{/if}
<p><a class="skip-add" href="#suggest-title" onclick={skipToAdd}>{m.skipToAdd}</a></p>

<div class="filter">
	<label class="field-label" for="filter">{m.filterWords}</label>
	<div class="box" class:voice={settings.voiceInput}>
		<input id="filter" onfocus={() => dictionary.warm()} type="search" dir="auto" autocomplete="off" spellcheck="false" aria-describedby="filter-hint" bind:value={filter} />
		<MicButton lang={locale} {locale} ontext={(x) => (filter = x)} onstate={(x) => (heard = x)} />
	</div>
	<p id="filter-hint" class="hint">{m.filterWordsHint}</p>
	<p class="count" role="status">{heard ? heard : searched ? (hits.length ? m.wordsShown(hits.length) : missed ? m.loadError : m.noResults) : ''}</p>
	{#if searched && !hits.length && missed}<button type="button" class="btn" onclick={() => again++}>{m.retry}</button>{/if}
</div>

{#if hits.length}
	<ul class="hits still">
		{#each hits as h (h.entry.id)}
			<li>
				<a href={compareHref(h.entry)} lang={h.entry.lang} hreflang={h.entry.lang}><bdi class="hw">{displayLemma(h.entry)}</bdi></a>
				<span class="meta">{m.langName[h.entry.lang]}</span>
				{#if firstGloss(h.entry).text}
					{@const g = firstGloss(h.entry)}
					<span class="gl"><Gloss text={g.text} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}</span>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<section class="suggest" aria-labelledby="suggest-title">
	<h2 id="suggest-title" tabindex="-1">{m.suggestTitle}</h2>
	<p class="muted">{m.suggestIntro}</p>
	<form onsubmit={suggest} novalidate>
		<div class="row">
			<label class="field-label" for="s-lang">{m.suggestLang}</label>
			<select id="s-lang" bind:value={sLang}>
				{#each prefs.order(LOCALES) as l (l)}
					<option value={l}>{m.langName[l]}</option>
				{/each}
			</select>
		</div>
		<div class="row">
			<label class="field-label" for="s-word">{m.suggestWord}</label>
			<input id="s-word" bind:this={wordInput} bind:value={sWord} lang={sLang} dir="auto" autocomplete="off" required aria-invalid={sError && !sWord.trim()} />
		</div>
		<div class="row">
			<label class="field-label" for="s-meaning">{m.suggestMeaning}</label>
			<input id="s-meaning" bind:value={sMeaning} dir="auto" autocomplete="off" required aria-invalid={sError && !sMeaning.trim()} />
		</div>
		<div class="row">
			<label class="field-label" for="s-note">{m.suggestNote}</label>
			<textarea id="s-note" rows="2" dir="auto" bind:value={sNote}></textarea>
		</div>
		<p><button type="submit" class="btn btn-primary">{m.suggestSubmit}</button></p>
		<p class="msg" class:error={sError} role="status">{sMsg}</p>
	</form>
	{#if suggestions.length}
		<h3>{m.suggestQueued(suggestions.length)}</h3>
		<ul class="queued still">
			{#each suggestions as sg, i (sg.at)}
				<li>
					<span class="muted">{m.langName[sg.lang]}:</span> <bdi lang={sg.lang} class="hw">{sg.word}</bdi> · <bdi>{sg.meaning}</bdi>
					<button type="button" class="btn" onclick={() => unsuggest(i)}>{m.suggestRemove}<span class="sr-only"> {sg.word}</span></button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.skip-add {
		font-weight: 600;
	}
	#suggest-title:focus {
		outline: none;
	}
	#suggest-title:focus-visible {
		outline: 3px solid var(--focus);
	}
	.suggest {
		max-width: 32rem;
		margin-block-start: 2.5rem;
	}
	.suggest .row {
		display: grid;
		gap: 0.25rem;
		margin-block-end: 0.75rem;
	}
	.suggest input,
	.suggest select,
	.suggest textarea {
		width: 100%;
		min-height: 48px;
		padding: 0.5rem 0.75rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}
	.msg {
		min-height: 1.5em;
		font-weight: 600;
	}
	.msg.error {
		color: var(--note-border);
	}
	.queued {
		padding: 0;
		list-style: none;
	}
	.queued li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		padding-block: 0.35rem;
		border-block-end: 1px solid var(--hairline);
	}
	.queued .btn {
		margin-inline-start: auto;
	}
	.filter {
		max-width: 28rem;
		margin-block-end: 1rem;
	}
	.box {
		position: relative;
	}
	.voice input {
		padding-inline-start: 48px;
	}
	.failed {
		margin-block-end: 1rem;
		padding: 0.6rem 0.8rem;
		border-inline-start: 4px solid var(--note-border);
		border-radius: var(--radius);
		background: var(--note-bg);
	}
	.failed p {
		margin: 0 0 0.5rem;
	}
	.count {
		min-height: 1.6em;
		margin: 0.25rem 0 0;
		font-weight: 600;
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		margin: 0 0 0.75rem;
		padding: 0;
		list-style: none;
		color: var(--muted);
	}
	.counts strong {
		color: var(--text);
	}
	.hits {
		max-width: 44rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hits li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;
		padding: 0.45rem 0.2rem;
		border-block-end: 1px solid var(--hairline);
	}
	.hits a {
		font-weight: 650;
		font-size: 1.1rem;
	}
	.hits .meta {
		color: var(--muted);
		font-size: 0.88rem;
	}
	.hits .gl {
		flex-basis: 100%;
		color: var(--muted);
		font-size: 0.92rem;
	}
</style>
