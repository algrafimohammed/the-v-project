<script lang="ts" module>
	import type { Entry, Sense } from '#lib/types.ts';
	import type { Lang } from '#lib/i18n.ts';
	import type { EtyState } from '#lib/etymology.ts';

	/** Everything on a canvas, as data: each meaning in full, whatever the canvas has room to draw. */
	export type ListItem = { concept: string; sides: { entry: Entry; sense: Sense }[] };
	export type ListCol = { key: string; words: Entry[]; items: ListItem[] };
	export type ListDiagram = { key: string; words: Entry[]; circles: { uid: string; x: number; y: number; r: number; color: string; name: string }[]; cols: ListCol[] };
	export type ListAcross = { uid: string; entry: Entry; l: Lang; pockets: { concept: string; sense: Sense; words: Entry[] }[] };
	export type ListMeaning = { uid: string; concept: string; /** Every word for it is one the person hides: its name is covered too. */ covered?: boolean; words: Entry[] };
	export type ListSentence = { uid: string; /** Its language; not known until its file is read. */ l: Lang | null; text: string; to: { l: Lang; texts: string[] }[] };
	export type ListEty = { uid: string; ety: EtyState };
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { displayLemma } from '#lib/data.ts';
	import { senseTagsByGroup } from '#lib/tags.ts';
	import type { EtymologySource } from '#lib/etymology.ts';
	import { fill, LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import type { Data } from '#lib/types.ts';
	import EtyList from './EtyList.svelte';
	import Gloss from './Gloss.svelte';
	import Marker from './Marker.svelte';
	import type { MarkerKind } from '#lib/markers.ts';

	/**
	 * The canvas as a list: each Venn diagram as its picture and one column for each of its parts, words
	 * across and meanings as tables, etymologies step by step, and the notes.
	 */
	let {
		locale,
		data,
		diagrams,
		across,
		meanings,
		sentences,
		etymologies,
		notes,
		langs,
		source,
		rootWords,
		glossOf,
		covers = () => false,
		onuncover = () => {},
		meaningHref,
		onmeaning,
		onback
	}: {
		locale: Locale;
		data: Data;
		diagrams: ListDiagram[];
		across: ListAcross[];
		meanings: ListMeaning[];
		sentences: ListSentence[];
		etymologies: ListEty[];
		notes: { uid: string; text: string }[];
		/** The languages shown, in the person's order. */
		langs: Lang[];
		source: EtymologySource;
		/** The app's words from an Arabic root, by id. */
		rootWords: (root: string) => Promise<string[]>;
		glossOf: (id: string) => { text: string; lang?: string; marks?: MarkerKind[] };
		/** Whether a meaning is covered, by its links; a press shows it. */
		covers?: (concept: string, senses: (Sense | undefined)[]) => boolean;
		onuncover?: (concept: string) => void;
		meaningHref: (id: string) => string;
		onmeaning: (id: string) => void;
		onback: () => void;
	} = $props();

	/** Shows a covered meaning; the focus passes from its button to what was under it. */
	async function uncover(id: string, button: Element) {
		const place = button.closest<HTMLElement>('li, td, h2');
		onuncover(id);
		await tick();
		const next = place?.querySelector<HTMLElement>('a, button');
		if (place && !next) place.tabIndex = -1;
		(next ?? place)?.focus({ preventScroll: true });
	}
	const m = $derived(t(locale));
	const rtl = $derived(LOCALE_DIR[locale] === 'rtl');
	const comma = $derived(rtl ? '، ' : ', ');
	const AND = $derived(rtl ? ' و' : ' & ');
	const names = (es: Entry[]) => es.map(displayLemma).join(AND);
	const tagsOf = (it: ListItem) => [
		...new Set(
			it.sides.flatMap((sd) => {
				const g = senseTagsByGroup(data, sd.sense, locale);
				return [...g.grammar, ...g.usage, ...g.field].map((x) => x.label);
			})
		)
	];
	const view = (d: ListDiagram) => {
		const x0 = Math.min(...d.circles.map((c) => c.x - c.r)) - 8;
		const y0 = Math.min(...d.circles.map((c) => c.y - c.r)) - 8;
		return { x0, y0, w: Math.max(...d.circles.map((c) => c.x + c.r)) - x0 + 8, h: Math.max(...d.circles.map((c) => c.y + c.r)) - y0 + 8 };
	};
</script>

{#snippet cover(id: string)}<button type="button" class="btn li-cover" aria-label={m.coveredHelp} title={m.coveredHelp} onclick={(ev) => uncover(id, ev.currentTarget)}>{m.covered}</button>{/snippet}
{#snippet gl(id: string, senses: Sense[])}
	{@const g = glossOf(id)}
	{#if covers(id, senses)}{@render cover(id)}{:else}<a
		class="li-gloss"
		href={meaningHref(id)}
		onclick={(ev) => {
			if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
			ev.preventDefault();
			onmeaning(id);
		}}><Gloss text={g.text} {locale} lang={g.lang} /></a
	>{#each g.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} />{/each}{/if}
{/snippet}
{#snippet wordList(ws: Entry[], empty: string, id: string)}
	{#if ws.length}
		{#each ws as w, i (w.id)}{#if i}{comma}{/if}{#if covers(id, [w.senses.find((s) => s.concept === id)])}{@render cover(id)}{:else}<bdi class="hw" lang={w.lang}>{displayLemma(w)}</bdi>{/if}{/each}
	{:else}
		<span class="muted">{empty}</span>
	{/if}
{/snippet}

{#snippet named(es: Entry[], between: string)}{#each es as e, i (i)}{i ? between : ''}<bdi lang={e.lang}>{displayLemma(e)}</bdi>{/each}{/snippet}

<div class="list-view" dir={LOCALE_DIR[locale]} data-scroll>
	<p class="list-top">
		<button type="button" class="btn back" aria-label={m.listBack} title={m.listBack} onclick={onback}>
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" style={rtl ? 'transform: scaleX(-1)' : undefined}
				><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg
			>
		</button>
	</p>
	{#each diagrams as d (d.key)}
		{@const v = view(d)}
		<section class="list-row" aria-labelledby="lr-{d.key}">
			<div class="list-title">
				<h2 id="lr-{d.key}" class="list-head">{@render named(d.words, ' · ')}</h2>
				{#if d.circles.length > 1}
					<svg class="mini" viewBox="{v.x0} {v.y0} {v.w} {v.h}" role="img" aria-label={fill(m.listDiagram, { a: names(d.words) })}>
						{#each d.circles as c (c.uid)}
							<circle cx={c.x} cy={c.y} r={c.r} style="--c: {c.color}" />
							<text x={c.x} y={c.y} font-size={v.w / 16} text-anchor="middle" dominant-baseline="middle">{c.name}</text>
						{/each}
					</svg>
				{/if}
			</div>
			<div class="list-cols" class:one={d.cols.length === 1} style="--cols: {d.cols.length}">
				{#each d.cols as col (col.key)}
					<section class="list-col" class:shared={col.words.length > 1} aria-labelledby="lc-{col.key}">
						<h3 id="lc-{col.key}">
							{#each (col.words.length > 1 ? m.sharedBy : m.onlyInWord).split('{a}') as part, i (i)}{#if i}{@render named(col.words, AND)}{/if}{part}{/each} <span class="count">{num(locale, col.items.length)}</span>
						</h3>
						{#if col.items.length}
							<ul>
								{#each col.items as it (it.concept)}
									{@const tags = tagsOf(it)}
									<li>
										{@render gl(it.concept, it.sides.map((x) => x.sense))}
										{#if tags.length}<span class="li-tags">{#each tags as tg (tg)}<span class="li-tag">{tg}</span>{/each}</span>{/if}
									</li>
								{/each}
							</ul>
						{:else}
							<p class="muted">{m.none}</p>
						{/if}
					</section>
				{/each}
			</div>
		</section>
	{/each}

	{#each across as a (a.uid)}
		<section class="list-row" aria-labelledby="lw-{a.uid}">
			<h2 id="lw-{a.uid}" class="list-head"><bdi class="hw" lang={a.entry.lang}>{displayLemma(a.entry)}</bdi> <span class="muted">→ {m.langName[a.l]}</span></h2>
			<table class="list-table">
				<thead><tr><th scope="col">{m.listMeaning}</th><th scope="col">{m.listWords}</th></tr></thead>
				<tbody>
					{#each a.pockets as pk (pk.concept)}
						<tr><td>{@render gl(pk.concept, [pk.sense])}</td><td>{#if covers(pk.concept, [pk.sense])}{@render cover(pk.concept)}{:else}{@render wordList(pk.words, m.pocketEmpty, pk.concept)}{/if}</td></tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/each}

	{#each meanings as c (c.uid)}
		{@const g = glossOf(c.concept)}
		<section class="list-row" aria-labelledby="lw-{c.uid}">
			<h2 id="lw-{c.uid}" class="list-head">{#if c.covered}{@render cover(c.concept)}{:else}<Gloss text={g.text} {locale} lang={g.lang} />{/if} <span class="muted">· {m.thisMeaning}</span></h2>
			<table class="list-table">
				<thead><tr><th scope="col">{m.language}</th><th scope="col">{m.listWords}</th></tr></thead>
				<tbody>
					{#each langs as l (l)}
						<tr><th scope="row">{m.langName[l]}</th><td>{@render wordList(c.words.filter((w) => w.lang === l), m.noneYet, c.concept)}</td></tr>
					{/each}
				</tbody>
			</table>
		</section>
	{/each}

	{#each sentences as s (s.uid)}
		<section class="list-row" aria-labelledby="lw-{s.uid}">
			<h2 id="lw-{s.uid}" class="list-head"><bdi lang={s.l}>{s.text}</bdi> <span class="muted">· {m.addKindSentence}</span></h2>
			{#if s.to.length}
				<table class="list-table">
					<thead><tr><th scope="col">{m.language}</th><th scope="col">{m.addKindSentence}</th></tr></thead>
					<tbody>
						{#each s.to as x, i (i)}
							<tr><th scope="row">{m.langName[x.l]}</th><td>{#each x.texts as text (text)}<p class="said" lang={x.l} dir={LOCALE_DIR[x.l]}>{text}</p>{/each}</td></tr>
						{/each}
					</tbody>
				</table>
			{/if}
		</section>
	{/each}

	{#each etymologies as e (e.uid)}
		<section class="list-row" aria-labelledby="lw-{e.uid}">
			<h2 id="lw-{e.uid}" class="list-head">{fill(m.listEtymology, { a: e.ety.title })} <span class="muted">· {(m.langName as Record<string, string>)[e.ety.lang] ?? ''}</span></h2>
			<div class="list-col"><EtyList ety={e.ety} {source} {rootWords} {locale} /></div>
		</section>
	{/each}

	{#if notes.length}
		<section class="list-row" aria-labelledby="lw-notes">
			<h2 id="lw-notes" class="list-head">{m.listNotes}</h2>
			{#each notes as n (n.uid)}<p class="list-col note" dir="auto">{n.text}</p>{/each}
		</section>
	{/if}
</div>

<style>
	.list-top {
		margin: 0 0 1rem;
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.list-title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-block-end: 0.5rem;
	}
	.mini {
		width: 11rem;
		height: 5.5rem;
		flex: none;
	}
	.mini circle {
		fill: color-mix(in srgb, var(--c) 14%, transparent);
		stroke: var(--c);
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
	}
	.mini text {
		fill: var(--text);
		font-weight: 700;
	}
	.li-cover {
		min-height: 0;
		padding: 0.1rem 0.7rem;
		border-style: dashed;
		color: var(--muted);
	}
	.said {
		margin: 0;
	}
	.note {
		margin: 0 0 0.6rem;
		white-space: pre-wrap;
	}
</style>
