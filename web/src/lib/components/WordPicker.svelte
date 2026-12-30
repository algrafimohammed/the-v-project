<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { fill, t, type Locale } from '#lib/i18n.ts';
	import { displayLemma } from '#lib/data.ts';
	import { glossOf } from '#lib/db/pack.ts';
	import { dictionary } from '#lib/dictionary.svelte.ts';
	import type { Hit } from '#lib/search.ts';
	import type { Data, Entry } from '#lib/types.ts';
	import Gloss from './Gloss.svelte';
	import Marker from './Marker.svelte';
	import MicButton from './MicButton.svelte';
	import { hints } from '#lib/hints.svelte.ts';
	import MicLang, { micLang } from './MicLang.svelte';
	import { formKey, languageName, stepId, stepKey, type StepHit } from '#lib/etymology.ts';
	import { bareAr } from '#lib/patterns.ts';
	import { OFFENSIVE_KEYS, settings } from '#lib/settings.svelte.ts';
	import { allHidden, isHidden } from '#lib/tags.ts';
	import { rootView } from '#lib/rootview.svelte.ts';

	/**
	 * Editable combobox with a list popup (WAI-ARIA APG pattern, list autocomplete,
	 * manual selection). Searches all four languages at once: each word has its language beside it, so a
	 * spelling of two languages is there twice. For an etymology it also finds the earlier forms of every
	 * tree, in any language, and the Arabic roots.
	 */
	let {
		id,
		label,
		locale,
		data,
		value,
		onselect,
		onform,
		typing = $bindable(false)
	}: {
		id: string;
		label: string;
		locale: Locale;
		data: Data | null;
		value: Entry | null;
		onselect: (e: Entry | null) => void;
		/** Takes an earlier form or a root, as its tree's id: with it they are searched too. */
		onform?: (id: string, title: string) => void;
		/** Whether something is typed. */
		typing?: boolean;
	} = $props();

	const m = $derived(t(locale));
	let query = $state('');
	$effect(() => {
		typing = !!query.trim();
	});
	let open = $state(false);
	let active = $state(-1);
	let editing = $state(false);
	let announce = $state('');
	let input: HTMLInputElement | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	// Show the chosen word in the box unless the person is typing.
	$effect(() => {
		if (!editing) query = value ? displayLemma(value) : '';
	});

	// Words come from the on-device dictionaries, so the list follows the typing a moment later.
	let found = $state.raw<Hit[]>([]);
	type Root = { root: string; v: string; pat: string | null; pos: string };
	/** An Arabic word the dictionaries don't have: its root, as the analyzer reads it, with what was typed for it. */
	let rootHits = $state<{ q: string; list: Root[] }>({ q: '', list: [] });
	/** For an etymology: the earlier forms found, and the root that was typed. */
	let stepHits = $state<{ q: string; list: StepHit[]; root: string }>({ q: '', list: [], root: '' });
	/** The names of the languages the earlier forms are in. */
	let names = $state.raw<Record<string, string>>({});
	$effect(() => {
		if (onform) dictionary.etymology.names().then((n) => (names = n)).catch(() => {});
	});
	/** The letters typed as a root of the app: "كتب", "ك ت ب" and "ك-ت-ب" are one. */
	async function rootOf(q: string): Promise<string> {
		const letters = [...bareAr(q).replace(/[\s\-–.،]/g, '')];
		if (letters.length < 3 || letters.length > 4 || letters.some((x) => !/[\u0621-\u064A]/.test(x))) return '';
		const root = letters.join(' ');
		return (await dictionary.root(root).catch(() => [])).some((w) => w.id) ? root : '';
	}
	const OFFENSIVE = new Set(OFFENSIVE_KEYS);
	/** A word with nothing but offensive meanings, when Advanced settings hide them. */
	const tooRude = (e: Entry) => settings.hideOffensive && allHidden(e.senses, OFFENSIVE);
	/** The earlier forms found, as the setting is now. */
	const STEPS = 8;
	const formsNow = <T extends { list: StepHit[] }>(f: T): T => ({ ...f, list: f.list.filter((s) => !(settings.hideOffensive && s.rude)).slice(0, STEPS) });
	/** The words found, as the setting is now. */
	const hits = $derived(found.filter((h) => !tooRude(h.entry)));
	let searching = $state(false);
	let searched = $state('');
	/** What the words listed were found for: by the last search, or by what is on this device while that one is on its way. */
	let shownFor = $state('');
	/** Whether files the last search needed couldn't be reached. */
	let missed = $state(false);
	let pending: Promise<Hit[]> | null = null;
	/** The roots the last search asked for. */
	let pendingRoots: Promise<Root[]> = Promise.resolve([]);
	/** For an etymology: the earlier forms and the root it asked for. */
	type Forms = { list: StepHit[]; root: string };
	let pendingForms: Promise<Forms> = Promise.resolve({ list: [], root: '' });
	let seq = 0;
	/** Goes up with every pick: an Enter that was still waiting for its words then picks nothing more. */
	let picks = 0;
	/** `now` when the person waits for the answer (Enter): looking for words two typing mistakes away otherwise waits for a pause. */
	function runSearch(q: string, now = false): Promise<Hit[]> {
		const mine = ++seq;
		searching = true;
		const guess = async (mistakes: 1 | 2) => {
			if (mistakes === 2 && !now) await new Promise((r) => setTimeout(r, 200));
			return query.trim() === q;
		};
		const p = dictionary.search(q, undefined, 12, guess).then((got) => {
			// (Words for what has been typed since may show already.)
			if (mine === seq && (shownFor === q || shownFor !== query.trim())) {
				keepingRow(() => (found = got.hits));
				missed = got.missed;
				searched = shownFor = q;
				searching = false;
			}
			return got.hits;
		});
		pendingRoots = dictionary.rootsOf(q).then((r) => r.slice(0, 3));
		if (onform) {
			pendingForms = Promise.all([dictionary.etymology.steps(q, STEPS).catch(() => []), rootOf(q)]).then(([list, root]) => ({ list, root }));
			pendingForms.then((f) => {
				if (mine === seq) keepingRow(() => (stepHits = { q, ...f }));
			});
		}
		pendingRoots.then((r) => {
			if (mine === seq) keepingRow(() => (rootHits = { q, list: r }));
		});
		pending = p;
		return p;
	}
	/** Takes back the search that waits for a pause in the typing. */
	let notYet = () => {};
	// Only whether words can be read matters here, not each word that arrives.
	const haveData = $derived(!!data);
	// A dictionary that finishes downloading may have more words: search again.
	const dbs = $derived(Object.values(dictionary.langs).map((l) => l.db).join());
	$effect(() => {
		void dbs;
		const q = query.trim();
		if (!haveData || !editing || !q) {
			seq++;
			found = [];
			rootHits = { q: '', list: [] };
			stepHits = { q: '', list: [], root: '' };
			searched = shownFor = '';
			searching = false;
			return;
		}
		let off = false;
		notYet = () => (off = true);
		const wait = untrack(() => dictionary.pause(90));
		wait.then(() => {
			if (!off) runSearch(q);
		});
		untrack(() => dictionary.early(q, 12, () => !off)).then((hits) => {
			if (!off && hits.length && searched !== q) keepingRow(() => ([found, shownFor] = [hits, q]));
		});
		return notYet;
	});
	/**
	 * What the list shows. When a word fits what was typed exactly, words come first; when none does, the
	 * root of the Arabic word typed is the closest thing there is, so it comes before the near matches.
	 */
	type Row = { hit: Hit; root?: undefined; form?: undefined } | { root: Root; hit?: undefined; form?: undefined } | { form: StepHit & { root?: boolean }; hit?: undefined; root?: undefined };
	/** Whether a word is what was typed. A phrase that only has it in it (ناطحة سحاب for ناطحة) is not. */
	const fits = (q: string, found: Hit[]) => found.some((h) => h.score >= 100 && (/\s/.test(q) || !/\s/.test(h.entry.lemma)));
	function rowsOf(q: string, found: Hit[], list: Root[]): Row[] {
		const words = found.map((hit): Row => ({ hit }));
		const roots = list.map((root): Row => ({ root }));
		return fits(q, found) ? [...words, ...roots] : [...roots, ...words];
	}
	/** The root's own tree first, then what is spelled as typed, words before earlier forms, then the rest in the same order. */
	function allRows(q: string, found: Hit[], list: Root[], forms: Forms | null): Row[] {
		const words = rowsOf(q, found, list);
		if (!forms) return words;
		const there = new Set(found.map((h) => formKey(h.entry.lang, h.entry.lemma)));
		const key = stepKey(q);
		const whole = (r: Row) => (r.form ? stepKey(r.form.t) === key : !!r.hit && r.hit.score >= 100 && stepKey(r.hit.entry.lemma) === key);
		const all = [...words, ...forms.list.filter((s) => !there.has(formKey(s.l, s.t)) && !(forms.root && s.l === 'ar' && s.t === forms.root)).map((form): Row => ({ form }))];
		return [
			...(forms.root ? [{ form: { l: 'ar', t: forms.root, word: '', n: 0, root: true } }] : []),
			...all.filter(whole),
			...all.filter((r) => !whole(r))
		];
	}
	const rows = $derived(allRows(shownFor, hits, rootHits.q === shownFor ? rootHits.list : [], stepHits.q === shownFor ? formsNow(stepHits) : null));
	const total = $derived(rows.length);
	// The etymologies of the first words listed are read after a pause in the typing, so one asked for next is there.
	$effect(() => {
		void query;
		const ids = editing ? hits.slice(0, 3).map((h) => h.entry.id) : [];
		if (!ids.length) return;
		const wait = setTimeout(() => dictionary.etymology.early(ids), 400);
		return () => clearTimeout(wait);
	});
	const rowKey = (r: Row) => (r.hit ? r.hit.entry.id : r.form ? stepId(r.form.l, r.form.t, r.form.word) : `root:${r.root!.root}|${r.root!.v}|${r.root!.pat ?? ''}`);
	/** Words and roots arrive one after the other and can change places: the highlight stays on its own row. */
	function keepingRow(change: () => void) {
		const on = rows[active];
		change();
		if (on) active = rows.findIndex((r) => rowKey(r) === rowKey(on));
	}
	function take(row: Row | undefined) {
		picks++;
		if (row?.hit) choose(row.hit.entry);
		else if (row?.form) onform?.(stepId(row.form.l, row.form.t, row.form.word), row.form.t);
		else if (row?.root) openRoot(row.root);
	}
	const expanded = $derived(open && total > 0);
	const stillLoading = $derived(dictionary.downloading());
	const showNoResults = $derived(editing && !!data && !searching && searched === query.trim() && query.trim().length > 0 && total === 0);

	function firstGloss(e: Entry) {
		const first = (settings.hideOffensive && e.senses.find((s) => !isHidden(s, OFFENSIVE))) || e.senses[0];
		return glossOf(data?.concepts[first?.concept], locale, { original: settings.showOriginal });
	}

	/** Words spoken into the box are searched as if typed. */
	function heard(text: string) {
		if (input) input.value = text;
		input?.dispatchEvent(new Event('input', { bubbles: true }));
		input?.focus();
	}

	function oninput(ev: Event) {
		query = (ev.currentTarget as HTMLInputElement).value;
		editing = true;
		open = true;
		active = -1;
		clearTimeout(timer);
		// Wait for a pause in typing before announcing the count, so screen readers are not flooded.
		timer = setTimeout(async () => {
			const q = query.trim();
			if (!q) return (announce = '');
			const found = searched === q ? hits : await (pending ?? runSearch(q));
			if (query.trim() === q) announce = found.length ? m.results(found.length) : missed ? m.loadError : m.noResults;
		}, 500);
	}

	/** What the box takes, said to someone new until they have found their first word with it. */
	const TIP = 'search-hint-seen';
	onMount(() => {
		hints.ask(TIP);
		return () => hints.drop(TIP);
	});
	const tip = $derived(hints.showing === TIP);

	function choose(e: Entry) {
		picks++;
		if (tip) hints.done(TIP);
		editing = false;
		open = false;
		active = -1;
		announce = '';
		onselect(e);
		query = displayLemma(e);
	}

	export function focus() {
		input?.focus();
	}

	/** Start with a word typed in and highlighted; Enter takes it, typing replaces it. */
	export async function suggest(e: Entry) {
		query = displayLemma(e);
		editing = true;
		open = true;
		await tick();
		input?.focus();
		input?.select();
		announce = m.suggested(displayLemma(e));
		// Highlight the suggestion once the list arrives, unless the person has typed on since.
		const q = query.trim();
		await runSearch(q);
		if (editing && query.trim() === q) active = Math.max(0, rows.findIndex((r) => r.hit?.entry.id === e.id));
	}

	function openRoot(r: { root: string; v: string; pat: string | null; pos: string }) {
		open = false;
		active = -1;
		rootView.open(r.root, { v: r.v, pat: r.pat, pos: r.pos }, input);
	}

	function clear() {
		picks++;
		editing = false;
		open = false;
		query = '';
		announce = '';
		onselect(null);
		input?.focus();
	}

	function onkeydown(ev: KeyboardEvent) {
		switch (ev.key) {
			case 'ArrowDown':
				ev.preventDefault();
				if (!editing && query) editing = true;
				open = true;
				if (!ev.altKey && total) active = (active + 1) % total;
				break;
			case 'ArrowUp':
				ev.preventDefault();
				open = true;
				if (total) active = active <= 0 ? total - 1 : active - 1;
				break;
			case 'Enter': {
				// Forgiving: with nothing highlighted, Enter takes the best match, also when the
				// list hasn't caught up with the typing yet.
				const q = query.trim();
				if (!editing || !q) break;
				ev.preventDefault();
				if (searched === q && total) {
					take(rows[expanded && active >= 0 ? active : 0]);
					break;
				}
				notYet();
				const mine = picks;
				const words = runSearch(q, true);
				const roots = pendingRoots;
				const forms = onform ? pendingForms : null;
				words.then(async (all) => {
					const [late, more] = [fits(q, all) ? [] : await roots, await forms];
					// The setting as it is once everything is here.
					const found = all.filter((h) => !tooRude(h.entry));
					// This search's own answer: the list can still show an earlier one's. Roots can come a moment later.
					const first = allRows(q, found, late, more && formsNow(more))[0];
					if (mine === picks && editing && query.trim() === q) take(first);
				});
				break;
			}
			case 'Escape':
				if (expanded) {
					ev.preventDefault();
					open = false;
					active = -1;
				} else if (editing) {
					ev.preventDefault();
					editing = false;
					query = value ? displayLemma(value) : '';
				}
				break;
			case 'Tab':
				open = false;
				break;
		}
	}

	function onfocusout(ev: FocusEvent) {
		const next = ev.relatedTarget as Node | null;
		if (!next || !(ev.currentTarget as HTMLElement).contains(next)) {
			open = false;
			active = -1;
		}
	}

	$effect(() => {
		if (active >= 0) document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
	});
</script>

<div class="picker" {onfocusout}>
	<label class="field-label" for={id}>{label}</label>
	<div class="box">
		<input
			{id}
			bind:this={input}
			type="text"
			role="combobox"
			dir="auto"
			autocomplete="off"
			autocapitalize="none"
			spellcheck="false"
			aria-autocomplete="list"
			aria-expanded={expanded}
			aria-controls="{id}-list"
			aria-activedescendant={expanded && active >= 0 ? `${id}-opt-${active}` : undefined}
			aria-describedby="{id}-hint{showNoResults ? ` ${id}-none` : ''}"
			value={query}
			{oninput}
			{onkeydown}
			onfocus={() => {
				dictionary.warm();
				if (editing && hits.length) open = true;
			}}
		/>
		<MicButton lang={micLang(locale)} {locale} ontext={heard} onstate={(s) => (announce = s)} />
		{#if query || value}
			<button type="button" class="clear" aria-label={m.clear(label)} onclick={clear}>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		{/if}
		<ul id="{id}-list" role="listbox" aria-label={label} class="list" hidden={!expanded}>
			<!-- Options are reached from the text box with the arrow keys (aria-activedescendant), as in the APG combobox pattern, so they take clicks only. -->
			{#each rows as row, i (rowKey(row))}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id="{id}-opt-{i}"
					role="option"
					aria-selected={i === active}
					class:rootopt={!!row.root || !!row.form}
					class:active={i === active}
					onmousedown={(ev) => ev.preventDefault()}
					onclick={() => take(row)}
				>
					{#if row.hit}
						{@const hit = row.hit}
						{@const g = firstGloss(hit.entry)}
						<span class="line1">
							{#if hit.fuzzy}<span class="dym">{m.didYouMean}</span>{/if}
							<bdi class="hw" lang={hit.entry.lang}>{displayLemma(hit.entry)}</bdi>
							<span class="meta">{m.langName[hit.entry.lang]} · {m.pos[hit.entry.pos as keyof typeof m.pos] ?? hit.entry.pos}</span>
						</span>
						<span class="line2"><Gloss text={g.text} {locale} lang={g.lang} />{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}</span>
					{:else if row.form}
						{@const s = row.form}
						<span class="line1">
							<bdi class="hw" lang={s.l.split('-')[0]} dir="auto">{s.t}</bdi>
							{#if s.r}<i class="meta">{s.r}</i>{/if}
							<span class="meta">{s.root ? m.kinds.root.label : languageName(s.l, locale, names)}</span>
						</span>
						<span class="line2">{#if s.root}{m.etyRootAll}{:else if s.g}<span lang="en" dir="auto">{s.g}</span>{:else}{fill(m.etyFormOf, { w: s.word.slice(3) })}{/if}</span>
					{:else}
						{@const r = row.root}
						<span class="line1">
							<bdi class="hw" lang="ar" dir="rtl">{r.v}</bdi>
							{#if r.pat}<bdi lang="ar" dir="rtl" class="rp">{r.pat}</bdi>{/if}
							<span class="rm">{m.analyzerMark}</span>
						</span>
						<span class="line2 rr">{fill(m.showRoot, { r: '' })}<bdi lang="ar" dir="rtl">{r.root}</bdi></span>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
	<p id="{id}-hint" class="hint">{#if tip}{m.searchHint} {/if}<span class="sr-only">{m.comboHelp}</span></p>
	<MicLang {locale} />
	{#if showNoResults}
		<p id="{id}-none" class="none">
			{#if missed}{m.loadError}
				<button type="button" class="btn" onclick={() => runSearch(query.trim())}>{m.retry}</button>{:else}{m.noResults}{/if}{#if stillLoading.length}
				{' '}{m.stillDownloading(stillLoading.map((l) => m.langName[l]))}{/if}
		</p>
	{/if}
	<p class="sr-only" role="status">{announce}</p>
</div>

<style>
	.picker {
		min-width: 0;
	}
	.box {
		position: relative;
	}
	input {
		/* The text box follows the typed script (dir=auto), so keep room for the clear button on both sides. */
		padding-left: 3rem;
		padding-right: 3rem;
		font-size: 1.1rem;
	}
	.clear {
		position: absolute;
		inset-inline-end: 2px;
		inset-block-start: 2px;
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		border: 0;
		background: transparent;
		border-radius: var(--radius);
		cursor: pointer;
		color: var(--muted);
	}
	.clear:hover {
		color: var(--text);
		background: var(--chip-bg);
	}
	.list {
		position: absolute;
		z-index: 5;
		inset-inline: 0;
		inset-block-start: calc(100% + 4px);
		max-height: min(22rem, 60vh);
		overflow-y: auto;
		margin: 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--surface);
		border: 2px solid var(--border);
		border-radius: var(--radius);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
	}
	.list[hidden] {
		display: none;
	}
	[role='option'] {
		display: flex;
		flex-direction: column;
		min-height: 48px;
		padding: 0.4rem 0.6rem;
		border-radius: 0.4rem;
		cursor: pointer;
		border: 2px solid transparent;
	}
	[role='option']:hover {
		background: var(--chip-bg);
	}
	[role='option'].active {
		background: var(--chip-bg);
		border-color: var(--focus);
	}
	.line1 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.5rem;
	}
	.meta,
	.line2 {
		color: var(--muted);
		font-size: 0.9em;
	}
	.dym {
		font-size: 0.85em;
		font-weight: 700;
		color: var(--use-text);
	}
	.none {
		margin: 0.35rem 0 0;
		font-weight: 600;
	}
	.rootopt:not(:first-child) {
		border-top: 1px dashed var(--border);
	}
	.rp,
	.rm {
		color: var(--muted);
		font-size: 0.85rem;
	}
	.rr {
		color: var(--accent);
	}
</style>
