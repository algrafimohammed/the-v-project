<script lang="ts">
	import { senseOf } from '#lib/data.ts';
	import { LOCALE_DIR, type Locale } from '#lib/i18n.ts';
	import type { Data, Entry, Sense } from '#lib/types.ts';
	import type { Extra } from './Extras.svelte';
	import { cardSize, cardZoom, roomy, type CardItem } from '#lib/cards.svelte.ts';
	import WordCard from './WordCard.svelte';
	import MeaningCard from './MeaningCard.svelte';
	import StepCard from './StepCard.svelte';
	import type { EtymologySource } from '#lib/etymology.ts';

	/**
	 * A card the person pressed open: a thing of the canvas like a note, which moves and zooms with it
	 * and stays until it is deleted, with or without the circle it was opened from.
	 */
	let {
		e,
		data,
		also,
		locale,
		k,
		front = false,
		label,
		linkState,
		onreach,
		onchange,
		onmeasure,
		oncommit,
		onremove,
		onback,
		onlink,
		onunlink,
		onadd,
		onsaveword,
		wordSaved,
		onety,
		source,
		onstep,
		href,
		onsavemeaning,
		meaningSaved,
		onaddmeaning,
		onwords
	}: {
		e: Extra & { card: CardItem };
		data: Data;
		/** For a meaning: the words on the canvas now that have it, beside those it was opened from. */
		also: string[];
		locale: Locale;
		/** Zoom of the plane, to turn pointer moves into world units. */
		k: number;
		/** The card pressed last lies over the others. */
		front?: boolean;
		label: string;
		linkState: 'none' | 'linked' | 'picked';
		/** Something in it took the focus. */
		onreach: (el: Element) => void;
		onchange: (uid: string, patch: Partial<Extra>) => void;
		/** Its size as drawn, in world units; no change of the person's. */
		onmeasure: (uid: string, w: number, h: number) => void;
		oncommit: () => void;
		onremove: (uid: string) => void;
		/** Escape: the focus goes back to where the card was opened from. The card stays. */
		onback: (uid: string) => void;
		onlink?: (uid: string) => void;
		onunlink: (uid: string) => void;
		onadd?: (e: Entry) => void;
		onsaveword: (e: Entry) => void;
		wordSaved: (id: string) => boolean;
		onety: (e: Entry) => void;
		source: EtymologySource;
		/** Opens the tree of a step of an etymology. */
		onstep: (id: string, title: string) => void;
		href: string | null;
		onsavemeaning: (concept: string) => void;
		meaningSaved: (id: string) => boolean;
		onaddmeaning?: (concept: string) => void;
		onwords: (concept: string) => void;
	} = $props();

	const c = $derived(e.card);
	const entry = $derived(c.k === 'word' ? data.entries.get(c.id) : undefined);
	const sides = $derived(
		c.k === 'meaning'
			? [...new Set([...(c.words ?? []), ...also])].flatMap((id) => {
					const w = data.entries.get(id);
					const sense: Sense | undefined = w && senseOf(data, w, c.id);
					return w && sense ? [{ entry: w, sense }] : [];
				})
			: []
	);

	let node: HTMLElement | null = $state(null);
	let shell: { focus: () => void } | undefined = $state();
	export function focus() {
		shell?.focus();
	}

	$effect(() => {
		const el = node;
		const s = c.s;
		if (!el || typeof ResizeObserver === 'undefined') return;
		const look = () => el.offsetWidth && onmeasure(e.uid, Math.round(el.offsetWidth * s), Math.round(el.offsetHeight * s));
		const ro = new ResizeObserver(look);
		ro.observe(el);
		return () => ro.disconnect();
	});

	/** Where it was when a drag began. */
	let from = { x: 0, y: 0, s: 1 };
	const host = $derived({
		px: k * c.s,
		w: c.w,
		h: roomy() ? undefined : c.h,
		grab: () => (from = { x: e.x, y: e.y, s: c.s }),
		move: (dx: number, dy: number) => onchange(e.uid, { x: Math.round(from.x + dx * c.s), y: Math.round(from.y + dy * c.s) }),
		scale: (f: number) => {
			// Between half and three times its usual size on the screen, whatever the zoom.
			const s = Math.min(Math.max(3 / k, from.s), Math.max(Math.min(0.5 / k, from.s), from.s * f));
			// The next one of its kind opens as large.
			cardSize.set(c.k, (s * k) / cardZoom(k));
			onchange(e.uid, { x: Math.round(LOCALE_DIR[locale] === 'rtl' ? from.x + c.w * (from.s - s) : from.x), card: { ...c, s } });
		},
		drop: oncommit,
		remove: () => onremove(e.uid),
		onlink: onlink ? () => onlink(e.uid) : undefined,
		link: linkState,
		onunlink: () => onunlink(e.uid)
	});
	const shared = $derived({ id: `card-${e.uid}`, item: e.uid, data, locale, pinned: true, x: 0, y: 0, host, onclose: () => onback(e.uid) });
</script>

<!-- What Tab reaches comes into view; its title takes the focus only as the card opens, which shows it whole. -->
<div class="card-host" class:front data-pick="x:{e.uid}" onfocusin={(ev) => (ev.target as Element).matches('.hc-title') || onreach(ev.target as Element)} style="transform: translate({e.x}px, {e.y}px) scale({c.s})">
	{#if c.k === 'meaning' && data.concepts[c.id]}
		<MeaningCard
			bind:this={shell}
			bind:card={node}
			{...shared}
			concept={c.id}
			{sides}
			{href}
			onsave={onsavemeaning}
			isSaved={meaningSaved(c.id)}
			onadd={onaddmeaning}
			{onwords}
		/>
	{:else if c.k === 'step' && c.step}
		<StepCard bind:this={shell} bind:card={node} {...shared} step={c.step} {source} onety={onstep} />
	{:else if entry}
		<WordCard
			bind:this={shell}
			bind:card={node}
			{...shared}
			{entry}
			sense={c.c ? senseOf(data, entry, c.c) : undefined}
			{onadd}
			onsave={onsaveword}
			isSaved={wordSaved(entry.id)}
			{onety}
		/>
	{:else}
		<!-- Its word is still being read, or its dictionary isn't on this device: it keeps its place. -->
		<div class="hcard world wait" style="width: {c.w}px" data-no-pan role="group" aria-label={label}><p>{label}</p></div>
	{/if}
</div>

<style>
	.wait p {
		margin: 0;
		padding: 0.8rem;
		color: var(--muted);
	}
</style>
