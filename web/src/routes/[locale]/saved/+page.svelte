<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { browser } from '$app/env';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { fill, LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { PATHS, type Screen } from '#lib/board.ts';
	import { prefs, type StoreKey } from '#lib/prefs.svelte.ts';
	import { contentOf, saved, sortItems, type SavedItem, type SavedType, type SortOrder } from '#lib/saved.svelte.ts';
	import { settings, type ItemSettings } from '#lib/settings.svelte.ts';
	import { EXTRA_SIZE } from '#lib/components/Extras.svelte';
	import Board from '#lib/components/Board.svelte';
	import SavedThumb from '#lib/components/SavedThumb.svelte';

	const base = siteBase();

	/**
	 * Everything saved on this device, in four tabs, as a grid of small pictures. Opening an item shows it on
	 * a screen of its own here, to work on without touching the screens it came from; Back asks whether to
	 * keep the changes, and Options can put it on the study board.
	 */
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);

	const TABS: SavedType[] = ['diagram', 'element', 'etymology', 'canvas'];
	const tabLabel = $derived<Record<SavedType, string>>({
		diagram: m.tabDiagrams,
		element: m.tabElements,
		etymology: m.tabEtymologies,
		canvas: m.tabCanvases
	});
	const kindLabel = $derived({ word: m.kindWord, across: m.kindAcross, meaning: m.kindMeaning, note: m.kindNote });
	let tab = $state<SavedType>('diagram');
	let order = $state<SortOrder>('newest');
	let said = $state('');

	onMount(() => {
		prefs.load();
		// Before the items: one that is open puts its own settings over these.
		settings.load();
		saved.load();
		const first = TABS.find((x) => saved.of(x).length);
		if (first) tab = first;
	});

	const list = $derived(tab === 'element' ? sortItems(saved.of('element'), order) : sortItems(saved.of(tab), 'newest'));
	/** The item's own screen elsewhere in the app, as it was before. */
	const fullHref = (x: SavedItem) => `${base}/${locale}/${PATHS[x.screen]}${x.query}`;
	const when = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

	/* ---- A saved item open on its own screen ---- */

	const openId = $derived(browser ? page.url.searchParams.get('open') : null);
	const kept = $derived(openId ? (saved.items.find((x) => x.id === openId) ?? null) : null);
	/** Deleted in another tab while it is open here: it stays open, and saving puts it back. */
	const gone = $derived(!!openId && !kept && saved.held?.id === openId);
	const openItem = $derived(kept ?? (gone ? saved.held : null));
	const storeOf = (id: string): StoreKey => `saved:${id}`;
	/** The kind of canvas an item opens on. */
	function screenOf(x: SavedItem): Screen {
		if (x.type === 'etymology' || x.type === 'canvas' || x.kind === 'note') return 'canvas';
		return x.screen;
	}
	let board: Board | undefined = $state();

	/** The item's own address: its circles, and which item it is. Trees and notes travel in its stored canvas. */
	function editHref(x: SavedItem): string {
		const q = x.type === 'etymology' || x.kind === 'note' ? '' : x.query.replace(/^\?/, '');
		// An older saved etymology has only its word: the tree is read again from the dictionary.
		const old = x.type === 'etymology' && !x.ety ? x.query.replace(/^\?/, '') : '';
		return `${base}/${locale}/saved/?${[`open=${encodeURIComponent(x.id)}`, q, old].filter(Boolean).join('&')}`;
	}

	/** Lays out the item's own canvas from what was saved: a copy, so nothing elsewhere changes. */
	function layOut(x: SavedItem) {
		const key = storeOf(x.id);
		prefs.forget(key);
		if (x.type === 'etymology' && x.ety) {
			const ex = { uid: 'e1', kind: 'ety', x: -EXTRA_SIZE.ety.w / 2, y: -EXTRA_SIZE.ety.h / 2, ...EXTRA_SIZE.ety, ety: x.ety };
			prefs.setLayout(key, { circles: [], lastUid: null, extras: [ex] });
		} else if (x.kind === 'note') {
			prefs.setLayout(key, { circles: [], lastUid: null, extras: [{ uid: 'n1', kind: 'note', x: 0, y: 0, ...EXTRA_SIZE.note, text: x.text ?? x.title }] });
		} else if (x.layout) prefs.setLayout(key, x.layout);
	}

	/**
	 * The item whose canvas is laid out and can be drawn. It is laid out however the item is opened: from its
	 * tile, from an address, in a new tab. Reloading the page keeps what was being worked on in this tab.
	 */
	let laidOut = $state<string | null>(null);
	/** What the item held when it was laid out or last saved here: anything else in it now comes from another tab. */
	let based = '';
	/** While the open item is being laid out again. */
	let again = false;
	let own: SavedItem | null = null;
	function holdOpen(x: SavedItem, from = contentOf(x)) {
		saved.held = own = $state.snapshot(x) as SavedItem;
		based = from;
		try {
			sessionStorage.setItem(BASED, based);
		} catch {
			/* private mode or no room */
		}
	}
	/** This page's opening of an item's settings; none for an item saved without them, which opens with the person's own. */
	let turn = 0;
	function useSettings(x: SavedItem, now: ItemSettings | null = null) {
		settings.leaveItem(turn);
		if (x.settings) turn = settings.openItem(prefs.settingsKey(storeOf(x.id)), x.settings, now);
	}
	/** Whether the open item changed since it was opened or saved: what is on it, or its settings. */
	const changed = () => !!board?.hasChanges();
	/** In the tab's session, for a reload: the open item, and what it held then. */
	const MARK = 'saved-open';
	const BASED = 'saved-based';
	$effect.pre(() => {
		const x = openItem;
		untrack(() => {
			if (!x) {
				laidOut = saved.held = null;
				settings.leaveItem(turn);
				return;
			}
			if (again) return;
			if (laidOut === x.id) {
				// Another tab saved changes to it, and there are none here: it shows as it is now.
				if (!gone && contentOf(x) !== based && !changed()) layOutAgain(x);
				return;
			}
			saved.twice = '';
			let here: string | null = null;
			let was: string | null = null;
			try {
				here = sessionStorage.getItem(MARK);
				was = sessionStorage.getItem(BASED);
				sessionStorage.setItem(MARK, x.id);
			} catch {
				/* private mode: laid out afresh */
			}
			const store = storeOf(x.id);
			const reloaded = here === x.id && !!prefs.layout(store);
			const dirty = reloaded && !!prefs.getJSON<{ changed?: boolean }>(`saved-sig:${store}`)?.changed;
			// With nothing changed in it, it opens as it is saved now.
			if (!reloaded || (was !== null && was !== contentOf(x) && !dirty)) {
				layOut(x);
				useSettings(x);
			} else useSettings(x, prefs.getJSON<ItemSettings>(prefs.settingsKey(store)) ?? x.settings);
			// Changed here before the reload, from what it held then: another tab may have saved it since.
			holdOpen(x, (dirty && was) || undefined);
			laidOut = x.id;
		});
	});
	async function layOutAgain(x: SavedItem) {
		again = true;
		// The canvas goes first, as it keeps its own state while it is there.
		laidOut = null;
		await tick();
		layOut(x);
		// What it was saved as here is beside it, as an item of its own.
		if (saved.items.some((y) => y.id !== x.id && contentOf(y) === based)) saved.twice = x.title;
		useSettings(x);
		holdOpen(x);
		await goto(editHref(x), { replace: true, reset: false });
		again = false;
		if (openId === x.id) laidOut = x.id;
	}
	// Opening an item makes this page again (it becomes a canvas): the new one may hold it by now.
	onDestroy(() => {
		if (own && saved.held === own) saved.held = null;
		settings.leaveItem(turn);
	});

	/** Writes the open canvas back to the item, which holds what was saved last. If another tab changed it too, that version is kept beside it. */
	function keepChanges() {
		// What another tab saved a moment ago counts too.
		saved.fresh();
		if (!openItem || !board) return;
		saved.twice = '';
		const st = board.savedState();
		const title = openItem.type === 'element' && openItem.kind === 'note' ? (st.text ?? '').trim().split('\n')[0].slice(0, 80) || openItem.title : openItem.title;
		const now = {
			title,
			query: openItem.type === 'etymology' || openItem.kind === 'note' ? openItem.query : st.query,
			layout: st.layout,
			sig: st.sig,
			preview: st.preview,
			settings: settings.forItem(),
			...(openItem.type === 'etymology' && st.ety ? { ety: st.ety } : {}),
			...(openItem.kind === 'note' ? { text: st.text ?? '' } : {})
		};
		if (gone) saved.put({ ...openItem, ...now });
		else {
			const both = contentOf(openItem) !== based && contentOf({ ...openItem, ...now }) !== contentOf(openItem);
			if (both) saved.twice = title;
			saved.update(openItem.id, now, both);
		}
		const x = saved.get(openItem.id);
		if (!x) return;
		holdOpen(x);
		prefs.setJSON(`saved-sig:${storeOf(x.id)}`, null);
		// One saved before items had settings has the person's now.
		if (settings.ofItem('bubbles')) settings.keptItem();
		else useSettings(x);
	}

	/* Leaving with changes asks first: save them, leave them out, or stay. */
	let ask: HTMLDialogElement | undefined = $state();
	/** Where to go once that is answered, worked out from the item as the answer leaves it. */
	let pending: (() => string) | null = null;
	let leaving = false;
	/** Counts how often the question was closed: an answer that was still waiting then no longer counts. */
	let closed = 0;
	const listHref = () => `${base}/${locale}/saved/`;
	beforeNavigate((nav) => {
		if (nav.to?.url.pathname !== page.url.pathname) saved.twice = '';
		if (leaving || !openItem || !changed()) return;
		const to = nav.to?.url;
		// Moving within the item's own screen (a circle added, Back inside it) isn't leaving it.
		if (to && to.pathname === page.url.pathname && to.searchParams.get('open') === openId) return;
		nav.cancel();
		const href = to ? to.pathname + to.search + to.hash : null;
		pending = href ? () => href : null;
		ask?.showModal();
	});

	async function leave(choice: 'keep' | 'discard') {
		if (choice === 'keep') {
			// Asked right after a reload, there may be nothing on the canvas to keep yet: the question stays until there is.
			const [asked, item] = [closed, openId];
			if (board && !(await board.whenBack())) return;
			if (asked !== closed || !ask?.open || openId !== item) return;
			keepChanges();
		}
		ask?.close();
		const id = openId;
		const to = (pending ?? listHref)();
		pending = null;
		leaving = true;
		await goto(to);
		leaving = false;
		// From the address itself: this page may be gone by now, and what it works out no longer follows.
		if (id && id !== page.url.searchParams.get('open')) prefs.forget(storeOf(id));
	}
	/** Leaves for another place, asking first if the item changed. */
	function leaveFor(to: () => string) {
		pending = to;
		if (changed()) ask?.showModal();
		else leave('discard');
	}
	const back = () => leaveFor(listHref);

	let optionsOpen = $state(false);
	let optionsBtn: HTMLButtonElement | undefined = $state();
	/** Puts the item on the screen it came from: only once the question about its changes is answered. */
	function openFull() {
		optionsOpen = false;
		const id = openItem?.id;
		if (!id) return;
		leaveFor(() => {
			// As it was saved last, in whichever tab.
			saved.fresh();
			const x = saved.get(id);
			// Deleted in another tab meanwhile, and not kept here.
			if (!x) return listHref();
			// A note or a tree joins the study board in the middle, beside what is already there.
			if (x.kind === 'note' || (x.type === 'etymology' && x.ety)) return `${base}/${locale}/${PATHS.canvas}?put=${encodeURIComponent(id)}`;
			if (x.type === 'etymology') return fullHref(x);
			if (x.layout) prefs.setLayout(x.screen, x.layout);
			prefs.remember(x.screen, x.query);
			return fullHref(x);
		});
	}

	/* ---- Adding a saved item to a study board: the one open now, or a saved one ---- */

	let pickBoard: HTMLDialogElement | undefined = $state();
	let adding = $state<SavedItem | null>(null);
	const boards = $derived(saved.of('canvas').filter((b) => b.id !== adding?.id && b.id !== openId));
	const boardNowEmpty = $derived.by(() => {
		if (!adding) return false;
		const lay = prefs.layout<{ extras?: unknown[] }>('canvas');
		return !prefs.restore('canvas') && !lay?.extras?.length;
	});
	async function addTo(x: SavedItem) {
		optionsOpen = false;
		adding = x;
		// With no saved board there is only the one open now.
		if (boards.length) {
			await tick();
			pickBoard?.showModal();
		} else placeOn(null);
	}
	/** Goes to the board, where a click says where the item lands. */
	function placeOn(target: SavedItem | null) {
		const x = adding;
		pickBoard?.close();
		adding = null;
		if (!x) return;
		const place = `place=${encodeURIComponent(x.id)}`;
		const to = target ? `${editHref(target)}&${place}` : `${base}/${locale}/${PATHS.canvas}?${place}`;
		if (openItem) leaveFor(() => to);
		else goto(to);
	}

	/* ---- Renaming a saved item in place ---- */
	let renaming = $state<string | null>(null);
	let newTitle = $state('');
	function startRename(x: SavedItem) {
		renaming = x.id;
		newTitle = x.title;
	}
	function finishRename(x: SavedItem) {
		if (renaming !== x.id) return;
		const t = newTitle.trim();
		renaming = null;
		if (t && t !== x.title) {
			saved.update(x.id, { title: t.slice(0, 120) });
			said = t;
		}
	}
	function focusIt(el: HTMLInputElement) {
		el.focus();
		el.select();
	}

	async function remove(x: SavedItem) {
		saved.remove(x.id);
		said = fill(m.itemRemoved, { a: x.title });
		await tick();
		document.getElementById('saved-panel')?.focus();
	}

	function tabKeys(ev: KeyboardEvent) {
		// From the tab that has focus, which may not be the selected one.
		const i = Math.max(0, TABS.indexOf((ev.currentTarget as HTMLElement).id.replace('saved-tab-', '') as (typeof TABS)[number]));
		const fwd = 'ArrowRight';
		const back = 'ArrowLeft';
		let next = -1;
		if (ev.key === fwd) next = (i + 1) % TABS.length;
		else if (ev.key === back) next = (i + TABS.length - 1) % TABS.length;
		else if (ev.key === 'Home') next = 0;
		else if (ev.key === 'End') next = TABS.length - 1;
		if (next < 0) return;
		ev.preventDefault();
		tab = TABS[next];
		tick().then(() => document.getElementById(`saved-tab-${tab}`)?.focus());
	}
</script>

<svelte:head>
	<title>{openItem ? openItem.title : m.savedTitle} — {m.titleSuffix}</title>
</svelte:head>

<svelte:window
	onpointerdown={(ev) => {
		if (optionsOpen && !(ev.target as Element).closest('.ed-options')) optionsOpen = false;
	}}
	onkeydown={(ev) => {
		if (ev.key === 'Escape' && optionsOpen) {
			optionsOpen = false;
			optionsBtn?.focus();
		}
	}}
/>

{#if openId && openItem}
	{#if laidOut === openItem.id}{#key openItem.id}
		<Board
			bind:this={board}
			{locale}
			screen={screenOf(openItem)}
			store={storeOf(openItem.id)}
			keep="open={encodeURIComponent(openItem.id)}"
			editing={{ title: openItem.title, gone }}
			onsaveitem={keepChanges}
			single={openItem.type === 'etymology' || openItem.kind === 'note'}
		/>
	{/key}{/if}
	<div class="ed-bar" data-no-pan>
		<button type="button" class="ed-btn" aria-label={m.savedBack} title={m.savedBack} onclick={back}>
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
				<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
		{#if !gone}<div class="ed-options">
			<button
				type="button"
				class="ed-btn"
				bind:this={optionsBtn}
				aria-label={m.savedOptions}
				title={m.savedOptions}
				aria-expanded={optionsOpen}
				aria-controls="ed-menu"
				onclick={() => (optionsOpen = !optionsOpen)}
			>
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
					<circle cx="5" cy="12" r="2" fill="currentColor" /><circle cx="12" cy="12" r="2" fill="currentColor" /><circle cx="19" cy="12" r="2" fill="currentColor" />
				</svg>
			</button>
			{#if optionsOpen}
				<div id="ed-menu" class="ed-menu" {dir} role="group" aria-label={m.savedOptions}>
					<button type="button" onclick={() => openItem && addTo(openItem)}>{m.addToBoard}</button>
					<button type="button" onclick={openFull}>{m.savedOpenFull}</button>
				</div>
			{/if}
		</div>{/if}
		<p class="ed-title"><span class="sr-only">{m.savedEditing}: </span><bdi lang={openItem.lang} dir="auto">{openItem.title}</bdi></p>
	</div>
	<dialog bind:this={ask} class="ask" onclose={() => closed++} aria-labelledby="ask-title" {dir}>
		<h2 id="ask-title">{m.savedAskTitle}</h2>
		<p>{fill(m.savedAskText, { a: openItem.title })}</p>
		<div class="ask-actions">
			<button type="button" class="btn btn-primary" onclick={() => leave('keep')}>{m.savedKeep}</button>
			<button type="button" class="btn" onclick={() => leave('discard')}>{m.savedDiscard}</button>
			<button type="button" class="btn" onclick={() => ask?.close()}>{m.savedStay}</button>
		</div>
	</dialog>
	<p class="ed-note" role="status" {dir} data-no-pan>{#if gone}{fill(m.savedGone, { a: `“${openItem.title}”` })}{:else if saved.twice}{fill(m.savedBoth, { a: `“${saved.twice}”` })}{/if}</p>
{:else}
	<h1>{m.savedTitle}</h1>
	<p>{m.savedIntro}</p>
	{#if saved.twice}<p role="status">{fill(m.savedBoth, { a: `“${saved.twice}”` })}</p>{/if}
	{#if openId}<p class="empty" role="status">{m.savedNotFound}</p>{/if}

	<div class="tabs" role="tablist" aria-label={m.savedTitle}>
		{#each TABS as x (x)}
			<button
				type="button"
				role="tab"
				id="saved-tab-{x}"
				aria-selected={tab === x}
				aria-controls="saved-panel"
				tabindex={tab === x ? 0 : -1}
				onclick={() => (tab = x)}
				onkeydown={tabKeys}
				>{tabLabel[x]} <span class="count">{saved.of(x).length}</span></button
			>
		{/each}
	</div>

	<div id="saved-panel" role="tabpanel" aria-labelledby="saved-tab-{tab}" tabindex="-1">
		{#if tab === 'element' && list.length > 1}
			<label class="sort">
				<span>{m.sortBy}</span>
				<select bind:value={order}>
					<option value="newest">{m.sortNewest}</option>
					<option value="name">{m.sortName}</option>
					<option value="kind">{m.sortKind}</option>
				</select>
			</label>
		{/if}
		{#if list.length}
			<ul class="grid still">
				{#each list as x (x.id)}
					<li class="tile">
						{#if renaming === x.id}
							<SavedThumb item={x} />
							<input
								class="rename"
								aria-label={m.newName}
								bind:value={newTitle}
								use:focusIt
								onkeydown={(ev) => {
									if (ev.key === 'Enter') finishRename(x);
									else if (ev.key === 'Escape') renaming = null;
								}}
								onblur={() => finishRename(x)}
							/>
						{:else}
							<a href={editHref(x)} class="tile-link">
								<SavedThumb item={x} />
								<span class="title"><bdi lang={x.lang} dir="auto">{x.title}</bdi></span>
							</a>
						{/if}
						<div class="foot">
							<span class="meta">
								{#if x.kind}<span class="kind">{kindLabel[x.kind]}</span> ·{/if}
								{fill(m.savedAt, { a: when(x.at) })}
							</span>
							<span class="acts">
								<button type="button" class="act" aria-label={fill(m.addItemToBoard, { a: x.title })} title={fill(m.addItemToBoard, { a: x.title })} onclick={() => addTo(x)}>
									<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.9" /><path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
								</button>
								<button type="button" class="act" aria-label={fill(m.renameSaved, { a: x.title })} title={fill(m.renameSaved, { a: x.title })} onclick={() => startRename(x)}>
									<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" /></svg>
								</button>
								<button type="button" class="act" aria-label={fill(m.removeSaved, { a: x.title })} title={fill(m.removeSaved, { a: x.title })} onclick={() => remove(x)}>
									<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
								</button>
							</span>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="empty">{tab === 'etymology' ? m.etymologiesEmpty : m.savedEmpty}</p>
		{/if}
	</div>
{/if}
<dialog bind:this={pickBoard} class="ask boards" aria-labelledby="boards-title" {dir} onclose={() => (adding = null)} onclick={(ev) => ev.target === pickBoard && pickBoard?.close()}>
	<h2 id="boards-title">{m.whichBoard}</h2>
	<button type="button" class="board now" onclick={() => placeOn(null)}>{boardNowEmpty ? m.boardNowEmpty : m.boardNow}</button>
	{#if boards.length}
		<h3>{m.boardsSaved}</h3>
		<ul>
			{#each boards as b (b.id)}
				<li>
					<button type="button" class="board" onclick={() => placeOn(b)}>
						<span class="mini"><SavedThumb item={b} /></span>
						<bdi dir="auto">{b.title}</bdi>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	<div class="ask-actions"><button type="button" class="btn" onclick={() => pickBoard?.close()}>{m.close}</button></div>
</dialog>
<p class="sr-only" role="status">{said}</p>

<style>
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-block: 1.25rem 1rem;
		border-block-end: 1px solid var(--hairline);
	}
	[role='tab'] {
		min-height: 44px;
		padding: 0 0.9rem;
		border: 0;
		border-block-end: 3px solid transparent;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	[role='tab'][aria-selected='true'] {
		color: var(--text);
		border-block-end-color: var(--accent);
	}
	[role='tab']:focus-visible,
	[role='tabpanel']:focus-visible {
		outline: 3px solid var(--focus);
	}
	.count {
		margin-inline-start: 0.2rem;
		color: var(--muted);
		font-weight: 500;
	}
	.sort {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin-block-end: 0.75rem;
	}
	.sort select {
		min-height: 40px;
		padding: 0 0.5rem;
		border: 2px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 1rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 0.5rem;
		border: 1px solid var(--hairline);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
	}
	.tile:hover {
		border-color: var(--accent);
	}
	.tile-link {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		color: var(--text);
		text-decoration: none;
	}
	.tile-link:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 3px;
		border-radius: var(--radius);
	}
	.title {
		font-weight: 650;
		font-size: 1rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.meta {
		color: var(--muted);
		font-size: 0.82rem;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
	}
	.acts {
		display: flex;
		gap: 0.2rem;
		flex: none;
	}
	.act {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 1px solid var(--hairline);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}
	.act:hover {
		background: var(--chip-bg);
	}
	.act:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	.rename {
		font: inherit;
		font-weight: 650;
		padding: 0.25rem 0.4rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--bg);
		color: var(--text);
	}
	/* The saved item's own screen: Back and Options at the top left, over the canvas. */
	.ed-bar {
		direction: ltr;
		position: absolute;
		inset-block-start: 0.75rem;
		left: 0.75rem;
		z-index: 22;
		display: flex;
		align-items: center;
		gap: 0.35rem;
		max-width: calc(100% - 26rem);
		padding: 0.2rem;
		border: 1px solid var(--hairline);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	/* What another tab did to the open item, under its bar. */
	.ed-note {
		position: absolute;
		inset-block-start: 4.1rem;
		left: 0.75rem;
		z-index: 18;
		max-width: min(26rem, calc(100% - 1.5rem));
		margin: 0;
		padding: 0.5rem 0.8rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	.ed-note:empty {
		display: none;
	}
	.ed-btn {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border: 2px solid transparent;
		border-radius: 999px;
		background: transparent;
		color: var(--text);
		cursor: pointer;
	}
	.ed-btn:hover,
	.ed-btn[aria-expanded='true'] {
		background: var(--chip-bg);
	}
	.ed-btn:focus-visible {
		outline: 3px solid var(--focus);
	}
	.ed-options {
		position: relative;
	}
	.ed-menu {
		position: absolute;
		inset-block-start: calc(100% + 0.4rem);
		left: 0;
		z-index: 30;
		display: flex;
		flex-direction: column;
		min-width: 15rem;
		padding: 0.35rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
	}
	.ed-menu button {
		min-height: 40px;
		padding: 0 0.75rem;
		border: 0;
		border-radius: 0.4rem;
		background: transparent;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-align: start;
		white-space: nowrap;
		cursor: pointer;
	}
	.ed-menu button:hover {
		background: var(--chip-bg);
	}
	.ed-title {
		margin: 0;
		padding-inline: 0.4rem 0.8rem;
		overflow: hidden;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ask {
		max-width: min(28rem, calc(100vw - 2rem));
		padding: 1.25rem 1.5rem;
		border: 1px solid var(--hairline);
		border-radius: calc(var(--radius) * 1.5);
		background: var(--surface);
		color: var(--text);
	}
	.ask::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.ask h2 {
		margin: 0 0 0.5rem;
		font-size: 1.15rem;
	}
	.boards h3 {
		margin: 1rem 0 0.4rem;
		color: var(--muted);
		font-size: 0.9rem;
	}
	.boards ul {
		display: grid;
		gap: 0.35rem;
		max-height: min(20rem, 45vh);
		margin: 0;
		padding: 0;
		overflow-y: auto;
		list-style: none;
	}
	.board {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 48px;
		padding: 0.4rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-align: start;
		cursor: pointer;
	}
	.board:hover {
		background: var(--chip-bg);
	}
	.board:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -2px;
	}
	.board .mini {
		flex: none;
		width: 5.5rem;
	}
	.board bdi {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ask-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block-start: 1rem;
	}
	@media (max-width: 640px) {
		.ed-bar {
			inset-block-start: auto;
			inset-block-end: 4.6rem;
			max-width: calc(100% - 1.5rem);
		}
		.ed-note {
			inset-block-start: auto;
			inset-block-end: 8rem;
		}
	}
	.empty {
		color: var(--muted);
	}
</style>
