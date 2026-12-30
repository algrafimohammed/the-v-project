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
	import { boundsOf, firstView, rows, type Laid } from '#lib/circle-canvas.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import CanvasIcon from '#lib/components/CanvasIcon.svelte';
	import CanvasTitle from '#lib/components/CanvasTitle.svelte';
	import CircleCanvas, { type CanvasItem } from '#lib/components/CircleCanvas.svelte';
	import { prefs } from '#lib/prefs.svelte.ts';

	/** Every word there is, on a canvas: a circle for each language, as large as what it holds, and for each word found. */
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
		phone = innerWidth <= 900;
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
	/** The one language whose words are looked for: all of them, until its circle is pressed. */
	let only = $state<Lang | null>(null);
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
		const langs = LOCALES.filter((l) => !only || only === l);
		const mine = ++seq;
		if (!q || !ready) {
			found = [];
			searched = '';
			return;
		}
		void again;
		untrack(() => dictionary.pause(250)).then(async () => {
			if (mine !== seq) return;
			const got = await dictionary.search(q, langs, 60, () => mine === seq);
			if (mine === seq) {
				found = got.hits;
				missed = got.missed;
				searched = q;
			}
		});
	});
	const firstGloss = (e: Entry) => glossOf(data?.concepts[e.senses[0]?.concept], locale, { original: settings.showOriginal });
	const compareHref = (e: Entry) => `${base}/${locale}/?w=${encodeURIComponent(e.id)}`;

	/* ---- The canvas ---- */
	const w = $derived(CIRCLE_CANVAS[locale]);
	const rtl = $derived(locale === 'ar' || locale === 'fa');
	const size = $derived(Object.fromEntries(counts));
	const items = $derived<Record<string, CanvasItem>>({
		...Object.fromEntries(LOCALES.map((l): [string, CanvasItem] => [l, { name: `${m.langName[l]}${size[l] ? `, ${num(locale, size[l])}` : ''}`, c: `var(--l-${l})`, act: 'pick', on: !only || only === l }])),
		intro: { name: m.wordsTitle, c: 'var(--both)', act: 'note' },
		add: { name: w.addWord, c: 'var(--both)', act: 'note', on: false, dashed: true },
		...Object.fromEntries(hits.map((h): [string, CanvasItem] => [h.entry.id, { name: `${displayLemma(h.entry)}, ${m.langName[h.entry.lang]}`, c: `var(--l-${h.entry.lang})`, act: 'link', href: compareHref(h.entry) }]))
	});
	const byId = $derived(Object.fromEntries(hits.map((h) => [h.entry.id, h.entry])));
	function layout(W: number, H: number, hs: Record<string, number>): Laid {
		const o = rtl ? -1 : 1;
		if (hits.length) {
			// What was found, with the languages above it to look in one of them only.
			const r = Math.min(46, (W - 48) / 8);
			const top = LOCALES.map((l, i) => ({ key: l as string, x: o * (i - 1.5) * (2 * r + 16), y: r, r }));
			const got = rows([{ key: 'hits', items: [...hits.map((h) => h.entry.id), 'add'] }], W, H - 2 * r - 26, { least: W < 500 ? 102 : 124, most: 170, order: o });
			const discs = [...top, ...got.discs.map((d) => ({ ...d, y: d.y + 2 * r + 26 }))];
			return { discs, heads: [], sheets: [], links: [], bounds: firstView(boundsOf(discs), W, H) };
		}
		const most = Math.max(1, ...Object.values(size));
		const wide = W > 760;
		const R = wide ? Math.min(150, W / 8 - 18, H * 0.27) : W * 0.23;
		// The room each takes on the canvas is as much as it holds.
		const r = (l: Lang) => Math.max(R * 0.55, R * Math.sqrt((size[l] ?? most * 0.5) / most));
		const h = hs.intro ?? 90;
		const sw = Math.min(W, 460);
		const intro = { key: 'intro', x: 0, y: h / 2, w: sw, h };
		const y = h + 30;
		const discs = [];
		if (wide) {
			const list = [...LOCALES.map((l) => ({ key: l as string, r: r(l) })), { key: 'add', r: R * 0.55 }];
			let x = -list.reduce((a, d) => a + d.r * 2 + 22, -22) / 2;
			for (const d of list) {
				discs.push({ ...d, x: o * (x + d.r), y: y + R });
				x += d.r * 2 + 22;
			}
		} else {
			LOCALES.forEach((l, i) => discs.push({ key: l as string, r: r(l), x: o * (i % 2 ? 1 : -1) * (W / 4), y: y + R + Math.floor(i / 2) * (2 * R + 14) }));
			discs.push({ key: 'add', r: R * 0.6, x: 0, y: y + 4 * R + 28 + R * 0.6 });
		}
		return { discs, heads: [], sheets: [intro], links: [], bounds: firstView(boundsOf([...discs, intro]), W, H) };
	}
	let phone = $state(false);
</script>

<svelte:head>
	<title>{m.wordsTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.wordsListText} />
</svelte:head>

{#snippet circle(key: string, D: number, _open: boolean)}
	{@const e = byId[key]}
	{#if key === 'add'}<span class="plus"><CanvasIcon name="plus" size={D * 0.24} /></span><b style="font-size: {Math.max(11, D * 0.12)}px; width: {D * 0.78}px">{w.addWord}</b>
	{:else if e}
		{@const g = firstGloss(e)}
		<b class="hw" lang={e.lang} dir="auto" style="font-size: {Math.max(12, Math.min(24, D * 0.17, (D * 1.5) / [...displayLemma(e)].length))}px">{displayLemma(e)}</b>
		{#if D >= 96 && g.text}<span class="gl" style="font-size: {Math.max(10.5, D * 0.092)}px; width: {D * 0.8}px"><Gloss text={g.text} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}</span>{/if}
	{:else}
		<b style="font-size: {Math.max(11, Math.min(22, D * 0.14))}px">{m.langName[key as Lang]}</b>
		{#if D >= 66 && size[key]}<span class="n" style="font-size: {Math.max(11, D * 0.115)}px">{num(locale, size[key])}</span>{/if}
	{/if}
{/snippet}

{#snippet sheet(_key: string)}
	{#if dictionary.failed}
		<div role="alert"><p>{m.loadError}</p><button type="button" class="btn" onclick={load}>{m.retry}</button></div>
	{:else}<p>{total ? m.wordsIntro(total) : m.loading}</p>{/if}
{/snippet}

{#snippet note(_key: string)}
	<div class="suggest">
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
	</div>
{/snippet}

{#snippet plain()}
	<p>{m.wordsListText}</p>
	<p>{m.suggestIntro}</p>
{/snippet}

{#snippet chrome()}
	<CanvasTitle {locale} title={m.wordsTitle} back={w.backAbout} href="{base}/{locale}/about/" />
	<div class="filter" dir={rtl ? 'rtl' : 'ltr'} data-no-pan>
		<div class="box" class:voice={settings.voiceInput}>
			<input id="filter" onfocus={() => dictionary.warm()} type="search" dir="auto" autocomplete="off" spellcheck="false" aria-label={m.filterWords} placeholder={m.filterWords} aria-describedby="filter-hint" bind:value={filter} />
			<MicButton lang={locale} {locale} ontext={(x) => (filter = x)} onstate={(x) => (heard = x)} />
		</div>
		<p id="filter-hint" class="sr-only">{m.filterWordsHint}</p>
		<p class="count" role="status">{heard ? heard : searched ? (hits.length ? m.wordsShown(hits.length) : missed ? m.loadError : m.noResults) : ''}</p>
		{#if searched && !hits.length && missed}<button type="button" class="btn" onclick={() => again++}>{m.retry}</button>{/if}
	</div>
{/snippet}

<svelte:window onresize={() => (phone = innerWidth <= 900)} />
{#key locale}
	<CircleCanvas {locale} label={m.wordsTitle} fitKey={hits.map((h) => h.entry.id).join()} top={phone ? 156 : 100} {layout} {items} {circle} {sheet} {note} {plain} {chrome} onpick={(k) => (only = only === k ? null : (k as Lang))} />
{/key}

<style>
	.suggest .row {
		display: grid;
		gap: 0.25rem;
		margin-block-end: 0.6rem;
	}
	.suggest input,
	.suggest select,
	.suggest textarea {
		width: 100%;
		min-height: 42px;
		padding: 0.4rem 0.7rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}
	.suggest h3 {
		margin: 0.6rem 0 0.2rem;
		font-size: 1rem;
	}
	.muted {
		color: var(--muted);
	}
	.msg {
		min-height: 1.5em;
		font-weight: 600;
	}
	.msg.error {
		color: var(--note-border);
	}
	.queued {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.queued li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		padding-block: 0.35rem;
		border-block-end: 1px solid var(--hairline);
	}
	.queued .btn {
		margin-inline-start: auto;
	}
	/* The search stays in its place over the canvas while the circles under it come and go. */
	.filter {
		position: absolute;
		top: 0.75rem;
		left: 50%;
		z-index: 14;
		width: min(26rem, 44%);
		transform: translateX(-50%);
	}
	.box {
		position: relative;
	}
	.filter input {
		width: 100%;
		min-height: 46px;
		padding: 0.4rem 1.1rem;
		border: 2px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
		color: var(--text);
		font: inherit;
	}
	.voice input {
		padding-inline-start: 48px;
	}
	.count {
		min-height: 1.4em;
		margin: 0.15rem 0 0;
		font-size: 0.9rem;
		font-weight: 600;
		text-align: center;
	}
	@media (max-width: 900px) {
		.filter {
			top: 4.2rem;
			width: calc(100% - 1.5rem);
		}
	}
	.hw {
		line-height: 1.3;
	}
	.gl,
	.n {
		color: var(--muted);
		line-height: 1.28;
	}
	.gl {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}
	.plus {
		color: var(--both);
		line-height: 0;
	}
</style>
