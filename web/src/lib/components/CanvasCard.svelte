<script lang="ts">
	import { tick } from 'svelte';
	import { senseOf } from '#lib/data.ts';
	import { LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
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
		covers = () => false,
		onuncover = () => {},
		linkState,
		onreach,
		onchange,
		holdBack = (_, f) => f,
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
		/** Whether its meaning is covered: a press shows the card. */
		covers?: (concept: string, senses: (Sense | undefined)[]) => boolean;
		onuncover?: (concept: string) => void;
		linkState: 'none' | 'linked' | 'picked';
		/** Something in it took the focus. */
		onreach: (el: Element) => void;
		onchange: (uid: string, patch: Partial<Extra>) => void;
		/** The nearest factor to f that what is linked with it can take. */
		holdBack?: (uid: string, f: number) => number;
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

	const m = $derived(t(locale));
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

	/** The meaning it is about, or that its word was opened for, while that is covered. */
	const hid = $derived.by(() => {
		if (c.k === 'meaning') return covers(c.id, sides.map((x) => x.sense)) ? c.id : null;
		return c.c && covers(c.c, [entry?.senses.find((s) => s.concept === c.c)]) ? c.c : null;
	});

	/** The card takes the focus from the button that stood for it. */
	async function uncover(concept: string) {
		onuncover(concept);
		await tick();
		(shell ?? waiting)?.focus();
	}
	/** Stands for the card while what it says is still being read. */
	let waiting: HTMLElement | undefined = $state();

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
			const want = Math.min(Math.max(3 / k, from.s), Math.max(Math.min(0.5 / k, from.s), from.s * f));
			// A linked circle at its largest or smallest holds the card back too: they resize as one.
			const s = c.s * holdBack(e.uid, want / c.s);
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
	{#if hid}
		<div class="hcard world wait" style="width: {c.w}px" data-no-pan role="group" aria-label={m.covered}><p><button type="button" class="btn" title={m.coveredHelp} aria-label={m.coveredHelp} onclick={() => uncover(hid)}>{m.covered}</button></p></div>
	{:else if c.k === 'meaning' && data.concepts[c.id]}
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
		<div class="hcard world wait" style="width: {c.w}px" data-no-pan role="group" aria-label={label} tabindex="-1" bind:this={waiting}><p>{label}</p></div>
	{/if}
</div>

<style>
	.wait p {
		margin: 0;
		padding: 0.8rem;
		color: var(--muted);
	}
</style>
