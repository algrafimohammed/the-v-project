<script lang="ts">
	import { tick } from 'svelte';
	import { AUTONYM, fill, LOCALE_DIR, num, t, type Lang, type Locale } from '#lib/i18n.ts';
	import { bestMatch, displayLemma } from '#lib/data.ts';
	import { pop } from '#lib/motion.ts';
	import { prefs } from '#lib/prefs.svelte.ts';
	import type { Data, Entry } from '#lib/types.ts';
	import type { SavedItem } from '#lib/saved.svelte.ts';
	import WordPicker from './WordPicker.svelte';

	/**
	 * A small pop-up where the pointer was: a vertical menu of languages (saved
	 * ones first), then a search in the chosen language. It is not modal, so the
	 * rest of the page stays usable; Escape or Close puts focus back where it was.
	 */
	let {
		locale,
		data,
		title,
		source = null,
		exclude = [],
		suggest = [],
		foldSaved = false,
		targets,
		ontarget,
		onpicksaved,
		onpick
	}: {
		locale: Locale;
		data: Data | null;
		title: string;
		/** Start the search with this word's best match in the chosen language. */
		source?: Entry | null;
		/** Languages not offered. */
		exclude?: Lang[];
		/** Saved things of the kind being added, offered under the languages. */
		suggest?: SavedItem[];
		/** The saved things start behind their heading. */
		foldSaved?: boolean;
		/** For a word to translate: the languages it can go into. The question comes right here, under the word. */
		targets?: (e: Entry) => Lang[];
		ontarget?: (e: Entry, l: Lang) => void;
		/** Takes a saved thing; gives back a word when that word still needs a language to go into. */
		onpicksaved?: (x: SavedItem) => Promise<Entry | void> | void;
		onpick: (e: Entry) => void;
	} = $props();

	const m = $derived(t(locale));
	let open = $state(false);
	let pos = $state({ x: 0, y: 0 });
	let lang = $state<Lang | null>(null);
	let box: HTMLDivElement | undefined = $state();
	let picker: WordPicker | undefined = $state();
	let opener: HTMLElement | null = null;
	/** The word waiting for the language to translate it into, and the one chosen last time. */
	let asking = $state<Entry | null>(null);
	const LAST_TARGET = 'last-target';
	const targetList = $derived.by(() => {
		if (!asking || !targets) return [];
		const all = targets(asking);
		const last = prefs.getJSON<Lang>(LAST_TARGET);
		return last && all.includes(last) ? [last, ...all.filter((l) => l !== last)] : all;
	});
	let savedOpen = $state(false);
	const langs = $derived(prefs.order().filter((l) => !exclude.includes(l)));
	const savedCount = $derived(langs.filter((l) => prefs.saved.includes(l)).length);

	/** Counts openings and picks: a saved item that arrives after either is no longer waited for here. */
	let turn = 0;

	/** Opens at (x, y) in the coordinates of the positioned parent. */
	export async function openAt(x: number, y: number, from?: HTMLElement | null) {
		turn++;
		opener = from ?? (document.activeElement as HTMLElement | null);
		lang = null;
		asking = null;
		savedOpen = !foldSaved;
		open = true;
		pos = { x, y };
		await tick();
		clampIntoView();
		box?.querySelector<HTMLElement>('.lang')?.focus();
	}

	export function isOpen() {
		return open;
	}

	function clampIntoView() {
		const parent = box?.offsetParent as HTMLElement | null;
		if (!box || !parent) return;
		const w = box.offsetWidth;
		const h = box.offsetHeight;
		const next = {
			x: Math.max(8, Math.min(pos.x, parent.clientWidth - w - 8)),
			y: Math.max(8, Math.min(pos.y, parent.clientHeight - h - 8))
		};
		if (next.x !== pos.x || next.y !== pos.y) pos = next;
	}

	export function close(returnFocus = true) {
		turn++;
		open = false;
		lang = null;
		asking = null;
		if (returnFocus && opener?.isConnected) opener.focus();
	}

	async function chooseLang(l: Lang) {
		// A saved word still being read no longer takes over.
		turn++;
		lang = l;
		await tick();
		clampIntoView();
		const best = data && source ? bestMatch(data, source, l) : null;
		if (best) await picker?.suggest(best);
		else picker?.focus();
	}

	async function back() {
		lang = null;
		await tick();
		box?.querySelector<HTMLElement>('.lang')?.focus();
	}

	function pick(e: Entry | null) {
		if (!e) return;
		if (targets) return ask(e);
		onpick(e);
		close(true);
	}
	/** Asks where the word goes, in the same place, with the last answer first and ready for Enter. */
	async function ask(e: Entry) {
		asking = e;
		lang = null;
		await tick();
		clampIntoView();
		box?.querySelector<HTMLElement>('.lang')?.focus();
	}
	function answer(l: Lang) {
		const e = asking;
		prefs.setJSON(LAST_TARGET, l);
		close(true);
		if (e) ontarget?.(e, l);
	}
	async function pickSaved(x: SavedItem) {
		const mine = ++turn;
		const e = await onpicksaved?.(x);
		if (mine !== turn) return;
		if (e) ask(e);
		// Focus goes back to what opened the list, as after any other pick.
		else close(true);
	}
	// It stays inside the canvas while its list of results grows.
	$effect(() => {
		if (!box || typeof ResizeObserver === 'undefined') return;
		const ro = new ResizeObserver(clampIntoView);
		ro.observe(box);
		// And when the canvas gets smaller.
		if (box.offsetParent) ro.observe(box.offsetParent);
		return () => ro.disconnect();
	});

	// Up and down move through the language menu.
	function onmenukey(ev: KeyboardEvent) {
		const items = [...(box?.querySelectorAll<HTMLElement>('.lang') ?? [])];
		const i = items.indexOf(document.activeElement as HTMLElement);
		if (i < 0) return;
		const next = ev.key === 'ArrowDown' ? i + 1 : ev.key === 'ArrowUp' ? i - 1 : ev.key === 'Home' ? 0 : ev.key === 'End' ? items.length - 1 : null;
		if (next === null) return;
		ev.preventDefault();
		items[(next + items.length) % items.length].focus();
	}
</script>

{#if open}
	<div
		class="pop"
		class:wide={!!lang}
		bind:this={box}
		role="dialog"
		tabindex="-1"
		aria-modal="false"
		aria-labelledby="add-pop-title"
		style="left: {pos.x}px; top: {pos.y}px"
		dir={LOCALE_DIR[locale]}
		data-no-pan
		data-scroll
		transition:pop
		onkeydown={(ev) => {
			if (ev.key === 'Escape' && !ev.defaultPrevented) {
				ev.preventDefault();
				close(true);
			}
		}}
	>
		<div class="top">
			<p id="add-pop-title" class="title">{#if asking}{fill(m.targetAsk, { a: displayLemma(asking) })}{:else}{lang ? m.searchIn(lang) : title}{/if}</p>
			<button type="button" class="x" aria-label={m.close} onclick={() => close(true)}>
				<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
					<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
				</svg>
			</button>
		</div>
		{#if asking}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<ul class="menu" aria-labelledby="add-pop-title" onkeydown={onmenukey}>
				{#each targetList as l, i (l)}
					<li>
						<button type="button" class="lang" class:first={i === 0} onclick={() => answer(l)}>
							<span lang={l} dir={LOCALE_DIR[l]}>{AUTONYM[l]}</span>
							{#if l !== locale}<span class="muted">{m.langName[l]}</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			<p class="actions"><button type="button" class="btn small" onclick={() => ((asking = null), back())}>{m.back}</button></p>
		{:else if !lang}
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<ul class="menu" aria-label={m.chooseLanguage} onkeydown={onmenukey}>
				{#each langs as l, i (l)}
					{#if savedCount && i === savedCount}<li class="sep" aria-hidden="true"></li>{/if}
					<li>
						<button type="button" class="lang" onclick={() => chooseLang(l)}>
							<span lang={l} dir={LOCALE_DIR[l]}>{AUTONYM[l]}</span>
							{#if l !== locale}<span class="muted">{m.langName[l]}</span>{/if}
						</button>
					</li>
				{/each}
			</ul>
			{#if suggest.length && onpicksaved}
				<button type="button" class="saved-head" id="add-pop-saved" aria-expanded={savedOpen} aria-controls="add-pop-saved-list" onclick={() => (savedOpen = !savedOpen)}>
					<span>{m.savedSuggest} ({num(locale, suggest.length)})</span>
					<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d={savedOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
				</button>
				{#if savedOpen}
					<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
					<ul class="menu saved" id="add-pop-saved-list" aria-labelledby="add-pop-saved" onkeydown={onmenukey}>
						{#each suggest as x (x.id)}
							<li>
								<button type="button" class="lang" onclick={() => pickSaved(x)}>
									<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
										><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg
									>
									<bdi lang={x.lang} dir="auto">{x.title}</bdi>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			{/if}
		{:else}
			<WordPicker
				bind:this={picker}
				id="add-pop-picker"
				label={m.searchIn(lang)}
				{locale}
				{data}
				value={null}
				langs={[lang]}
				hint={m.searchHintOne}
				onselect={pick}
			/>
			<p class="actions"><button type="button" class="btn small" onclick={back}>{m.back}</button></p>
		{/if}
	</div>
{/if}

<style>
	.pop {
		position: absolute;
		z-index: 35;
		width: 15.5rem;
		max-height: calc(100% - 1rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 0.45rem 0.5rem 0.5rem;
		background: var(--surface);
		color: var(--text);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		box-shadow: 0 12px 34px var(--shadow);
		font-size: 0.95rem;
	}
	.pop.wide {
		width: 19rem;
	}
	/* Inside this pop-up the results take room of their own, so on a short screen all of it can be reached. */
	.pop.wide :global(.picker .list),
	.pop.wide :global(.picker .why) {
		position: static;
		margin-top: 4px;
		max-height: min(18rem, 46vh);
		box-shadow: none;
		border-width: 1px;
	}
	/* The pop-up's own title says it already. */
	.pop.wide :global(.field-label) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.lang.first {
		background: var(--accent);
		color: var(--accent-text);
	}
	.lang.first .muted {
		color: inherit;
	}
	.lang.first:hover,
	.lang.first:focus-visible {
		background: var(--accent);
		filter: brightness(1.1);
	}
	.menu.saved .lang {
		justify-content: flex-start;
	}
	.menu.saved {
		max-height: 11rem;
		overflow-y: auto;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding-inline-start: 0.35rem;
	}
	.saved-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 36px;
		margin: 0.4rem 0 0.1rem;
		padding: 0.2rem 0.5rem 0 0.35rem;
		border: 0;
		border-block-start: 1px solid var(--hairline);
		background: none;
		font: inherit;
		cursor: pointer;
		color: var(--muted);
		font-size: 0.82rem;
		font-weight: 650;
	}
	.title {
		margin: 0;
		font-weight: 650;
		font-size: 0.9rem;
		color: var(--muted);
	}
	.x {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: var(--radius);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
	.x:hover {
		background: var(--chip-bg);
		color: var(--text);
	}
	.menu {
		list-style: none;
		margin: 0.2rem 0 0;
		padding: 0;
	}
	.sep {
		height: 1px;
		margin: 0.25rem 0.35rem;
		background: var(--hairline);
	}
	.lang {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		width: 100%;
		min-height: 40px;
		padding: 0.2rem 0.6rem;
		border: 0;
		border-radius: calc(var(--radius) * 0.8);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-weight: 650;
		text-align: start;
		cursor: pointer;
	}
	.lang .muted {
		font-size: 0.82rem;
		font-weight: 400;
	}
	.lang:hover,
	.lang:focus-visible {
		background: var(--chip-bg);
	}
	.actions {
		margin: 0.4rem 0 0;
	}
	.btn.small {
		min-height: 36px;
		padding-block: 0;
	}
</style>
