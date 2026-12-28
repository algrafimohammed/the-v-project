<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { fill, LOCALES, t, type Locale } from '#lib/i18n.ts';
	import { displayLemma } from '#lib/data.ts';
	import { glossOf } from '#lib/db/pack.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import { searchKey } from '#lib/normalize.ts';
	import type { Data } from '#lib/types.ts';
	import Gloss from './Gloss.svelte';
	import Marker from './Marker.svelte';
	import MicButton from './MicButton.svelte';
	import MicLang, { micLang } from './MicLang.svelte';
	import { settings } from '#lib/settings.svelte.ts';

	/**
	 * A modal dialog to pick one meaning: a search box over the meanings' glosses
	 * and words in every language, and the matching meanings as a list of buttons.
	 * Meanings already read show at once; the downloaded dictionaries are searched as you type.
	 */
	let {
		locale,
		data,
		suggest = [],
		words = [],
		onpick
	}: {
		locale: Locale;
		data: Data | null;
		/** Saved meanings, offered at the top of the results: their meaning id and title. */
		suggest?: { id: string; title: string }[];
		/** Saved words: before anything is typed, their meanings are offered too. */
		words?: string[];
		onpick: (concept: string) => void;
	} = $props();

	const m = $derived(t(locale));
	let dialog: HTMLDialogElement | undefined = $state();
	let input: HTMLInputElement | undefined = $state();
	let query = $state('');

	const dbs = $derived(Object.values(dictionary.langs).map((l) => l.db).join());
	/** How many different meanings a search can reach. */
	let total = $state(0);
	$effect(() => {
		void dbs;
		void dictionary.manifest;
		if (opened) dictionary.countConcepts().then((n) => (total = n));
	});
	let opened = $state(false);
	/** While it is on the screen: the microphone is let go when it closes, however it closes. */
	let showing = $state(false);

	// One search text per meaning: its gloss in every language and the words for it.
	const index = $derived.by(() => {
		if (!data) return [];
		return Object.entries(data.concepts).map(([id, c]) => {
			const words = data.byConcept.get(id) ?? [];
			const text = [...LOCALES.map((l) => c.gloss[l] ?? ''), ...words.flatMap((e) => [e.lemma, ...(e.keys ?? [])])].join(' ');
			return { id, key: searchKey(text), words };
		});
	});
	let found = $state<string[]>([]);
	/** The meanings of the word typed in full, in the word's own order: they come before any other. */
	let own = $state<string[]>([]);
	let searching = $state(false);
	let seq = 0;
	let asked = '';
	$effect(() => {
		void dbs;
		const q = query.trim();
		const mine = ++seq;
		// What was found for other text can't be picked for this one.
		if (q !== asked) {
			asked = q;
			found = [];
			own = [];
		}
		if (!q) {
			searching = false;
			return;
		}
		searching = true;
		let off = false;
		untrack(() => dictionary.pause(150)).then(async () => {
			if (off) return;
			// Meanings whose gloss matches, and the meanings of a word typed in full.
			const [byGloss, words] = await Promise.all([dictionary.searchConcepts(q), dictionary.search(q, undefined, 3, () => false).then((r) => r.hits)]);
			const exact = words.filter((h) => h.score >= 100).map((h) => h.entry.id);
			await dictionary.ensureEntries(exact);
			const ofWords = exact.flatMap((id) => data?.entries.get(id)?.senses.map((s) => s.concept) ?? []);
			if (mine === seq) {
				own = ofWords;
				found = [...new Set([...ofWords, ...byGloss])];
				searching = false;
			}
		});
		return () => (off = true);
	});
	const hits = $derived.by(() => {
		const q = searchKey(query);
		// Before anything is typed only what the person saved shows, below.
		if (!q) return [];
		const list = index.filter((x) => q.split(' ').every((part) => x.key.includes(part)));
		// Meanings with a gloss in the site's language (the hand-checked ones) first, then shorter glosses.
		const first = new Map(own.map((id, i) => [id, i - 5000]));
		const rank = (id: string) => {
			if (first.has(id)) return first.get(id)!;
			const c = data?.concepts[id];
			return (c?.gloss[locale] ? 0 : 1000) + (c ? glossOf(c, locale).text.length : 999);
		};
		const local = list.filter((x) => x.words.length).sort((a, b) => rank(a.id) - rank(b.id));
		const seen = new Set(local.map((x) => x.id));
		const more = found
			.filter((id) => !seen.has(id) && data?.concepts[id])
			.map((id) => ({ id, key: '', words: data!.byConcept.get(id) ?? [] }))
			.filter((x) => x.words.length);
		return [...local, ...more].sort((a, b) => (first.has(a.id) || first.has(b.id) ? rank(a.id) - rank(b.id) : 0)).slice(0, 60);
	});

	/** Saved meanings that match what is typed (all of them before anything is typed). */
	const savedHits = $derived.by(() => {
		const q = searchKey(query);
		return suggest.filter((x) => !q || q.split(' ').every((part) => searchKey(x.title).includes(part))).slice(0, 6);
	});

	/** The meanings of the saved words, word by word, before anything is typed. */
	const ofSaved = $derived.by(() => {
		if (query.trim() || !data) return [];
		return words.flatMap((id) => {
			const e = data.entries.get(id);
			return e && !e.partial ? [{ entry: e, ids: [...new Set(e.senses.map((s) => s.concept))].filter((c) => data.concepts[c]) }] : [];
		});
	});
	const shown = $derived(new Set([...savedHits.map((x) => x.id), ...hits.map((x) => x.id)]).size);

	function heard(text: string) {
		query = text;
		input?.focus();
	}

	export async function open() {
		query = '';
		opened = true;
		showing = true;
		if (words.length) dictionary.ensureEntries(words);
		dialog?.showModal();
		await tick();
		input?.focus();
	}

	function pick(id: string) {
		dialog?.close();
		onpick(id);
	}

	function onkeydown(ev: KeyboardEvent) {
		// Down arrow moves from the search box into the list.
		if (ev.key === 'ArrowDown') {
			ev.preventDefault();
			dialog?.querySelector<HTMLButtonElement>('.hit')?.focus();
		}
	}

	function listKeys(ev: KeyboardEvent) {
		const items = [...(dialog?.querySelectorAll<HTMLButtonElement>('.hit') ?? [])];
		const i = items.indexOf(document.activeElement as HTMLButtonElement);
		if (i < 0) return;
		if (ev.key === 'ArrowDown' && i < items.length - 1) {
			ev.preventDefault();
			items[i + 1].focus();
		} else if (ev.key === 'ArrowUp') {
			ev.preventDefault();
			(i === 0 ? input : items[i - 1])?.focus();
		}
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="meaning-dialog-title"
	onclose={() => (showing = false)}
	onclick={(ev) => {
		if (ev.target === dialog) dialog?.close();
	}}
>
	<div class="inner">
		<div class="top">
			<h2 id="meaning-dialog-title">{m.chooseMeaningTitle}</h2>
			<button type="button" class="icon-btn" aria-label={m.close} onclick={() => dialog?.close()}>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		</div>
		<label class="search">
			<span class="step">{m.meaningSearch}</span>
			<span class="field" class:mic={settings.voiceInput}>
				<input bind:this={input} type="search" bind:value={query} {onkeydown} onfocus={() => dictionary.warm()} autocomplete="off" spellcheck="false" aria-describedby="meaning-count" />
				{#if showing}<MicButton lang={micLang(locale)} {locale} ontext={heard} />{/if}
			</span>
		</label>
		{#if showing}<MicLang {locale} />{/if}
		<p id="meaning-count" class="muted count" role="status">{!query.trim() ? (total ? m.meaningsTotal(total) : '') : shown ? m.meanings(shown) : searching ? m.searching : m.noMeaningFound}</p>
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<ul class="hits" aria-label={m.meaningSearch} onkeydown={listKeys}>
			{#if savedHits.length}
				<li class="saved-head" aria-hidden="true">{m.savedMeanings}</li>
				{#each savedHits as x (x.id)}
					<li>
						<button type="button" class="hit saved" onclick={() => pick(x.id)}>
							<span class="g"
								><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
									><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg
								>
								<span class="sr-only">{m.savedSuggest}: </span><bdi>{x.title}</bdi></span
							>
						</button>
					</li>
				{/each}
				{#if hits.length || ofSaved.length}<li class="saved-sep" aria-hidden="true"></li>{/if}
			{/if}
			{#each ofSaved as w (w.entry.id)}
				<li class="saved-head" aria-hidden="true">{fill(m.savedWordMeanings, { a: displayLemma(w.entry) })}</li>
				{#each w.ids as id (id)}
					{@const g = glossOf(data?.concepts[id], locale, { original: settings.showOriginal })}
					<li>
						<button type="button" class="hit" onclick={() => pick(id)}>
							<span class="g"><span class="sr-only">{fill(m.savedWordMeanings, { a: displayLemma(w.entry) })}: </span><Gloss text={g.text || id} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}</span>
						</button>
					</li>
				{/each}
			{/each}
			{#if !query.trim() && !savedHits.length && !words.length}<li class="empty muted">{m.noSavedMeanings}</li>{/if}
			{#each hits as h (h.id)}
				{@const c = data?.concepts[h.id]}
				{@const g = glossOf(c, locale, { original: settings.showOriginal })}
				<li>
					<button type="button" class="hit" onclick={() => pick(h.id)}>
						<span class="g"><Gloss text={g.text || h.id} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}{#if c?.kind === 'use'}<span class="use">{m.useBadge}</span>{/if}</span>
						<span class="w muted"
							>{#each h.words.slice(0, 4) as e, i (e.id)}{#if i > 0}{' · '}{/if}<bdi class="hw" lang={e.lang}>{displayLemma(e)}</bdi>{/each}</span
						>
					</button>
				</li>
			{/each}
		</ul>
	</div>
</dialog>

<style>
	.saved-head {
		padding: 0.35rem 0.75rem 0.15rem;
		color: var(--muted);
		font-size: 0.82rem;
		font-weight: 650;
	}
	.saved-sep {
		margin: 0.3rem 0;
		border-block-start: 1px solid var(--hairline);
	}
	.hit.saved .g {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	dialog {
		width: min(32rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		border: 2px solid var(--border);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 18px 50px rgb(0 0 0 / 0.3);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}
	.inner {
		display: flex;
		flex-direction: column;
		min-height: 0;
		padding: 1rem 1.25rem 1.25rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.2rem;
	}
	.search {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		margin-block-start: 0.75rem;
	}
	.field {
		position: relative;
		display: block;
	}
	.field input {
		width: 100%;
	}
	.field.mic input {
		padding-inline-start: 3rem;
	}
	.empty {
		padding: 0.6rem 0.75rem;
		font-size: 0.9rem;
	}
	.step {
		font-weight: 600;
	}
	input {
		min-height: 44px;
		padding: 0.4rem 0.75rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--bg);
		color: var(--text);
		font: inherit;
	}
	.count {
		margin: 0.4rem 0;
		font-size: 0.9rem;
	}
	.hits {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		max-height: min(26rem, 60dvh);
	}
	.hit {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		width: 100%;
		min-height: 44px;
		padding: 0.45rem 0.7rem;
		border: 0;
		border-block-end: 1px solid var(--hairline);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.hit:hover {
		background: var(--chip-bg);
	}
	.hit:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -3px;
	}
	.g {
		font-weight: 600;
	}
	.w {
		font-size: 0.9rem;
	}
	.use {
		margin-inline-start: 0.4rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		background: var(--use-bg);
		color: var(--use-text);
		font-size: 0.75rem;
		font-weight: 400;
	}
	.icon-btn {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
	.icon-btn:hover {
		background: var(--chip-bg);
		color: var(--text);
	}
</style>
