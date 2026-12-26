<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import CardShell, { type CardHost } from './CardShell.svelte';
	import type { StepInfo } from '#lib/cards.svelte.ts';
	import { ETY_SOURCES, glossesOf, keyOf, languageName, STEP_KINDS, wiktionaryUrl, type EtymologySource, type Meanings, type StepKind } from '#lib/etymology.ts';
	import { fill, t, type Locale } from '#lib/i18n.ts';

	const base = siteBase();

	/**
	 * The card of one step of an etymology: the form, what it meant, where it came from and what it became,
	 * and its source. A card like any other, on the canvas until it is deleted, with or without its tree.
	 */
	let {
		id,
		step,
		source,
		locale,
		pinned,
		x,
		y,
		z = 1,
		card = $bindable(null),
		item,
		onpin,
		ondrop,
		host,
		quick = false,
		onety,
		onclose,
		onpointerenter,
		onpointerleave
	}: {
		id: string;
		step: StepInfo;
		source: EtymologySource;
		locale: Locale;
		pinned: boolean;
		x: number;
		y: number;
		z?: number;
		card?: HTMLElement | null;
		item: string;
		onpin?: () => void;
		ondrop?: (at: { x: number; y: number }, z: number, sized?: boolean) => void;
		host?: CardHost;
		quick?: boolean;
		/** Opens the step's own tree on the canvas. */
		onety: (id: string, title: string) => void;
		onclose: (returnFocus: boolean) => void;
		onpointerenter?: () => void;
		onpointerleave?: () => void;
	} = $props();

	const m = $derived(t(locale));
	const tab = $derived(pinned ? 0 : -1);
	const f = $derived(step.form);
	const code = $derived(f.l.split('-')[0]);
	let shell: CardShell | undefined = $state();
	export function focus() {
		shell?.focus();
	}

	let names = $state.raw<Record<string, string>>({});
	let said = $state.raw<{ key: string; got: Meanings | undefined } | null>(null);
	$effect(() => {
		source.names().then((n) => (names = n)).catch(() => {});
	});
	$effect(() => {
		const key = keyOf(f);
		let gone = false;
		source
			.meanings(key)
			.catch(() => undefined)
			.then((got) => !gone && (said = { key, got }));
		return () => (gone = true);
	});
	const langName = (l: string) => languageName(l, locale, names);
	const g = $derived(glossesOf(said?.key === keyOf(f) ? said.got : undefined));
	const what = $derived(f.t || langName(f.l));
	const known = (kd: string) => (STEP_KINDS as readonly string[]).includes(kd);
	const kindText = (kd: string) => (known(kd) ? m.kinds[kd as StepKind].label : kd);
</script>

{#snippet list(name: string, items: StepInfo['ins'])}
	{#if items.length}
		<section class="hc-part">
			<h3>{name}</h3>
			<ul>
				{#each items as o, i (i)}
					<li>{#if o.t}<bdi dir="auto" lang={o.l.split('-')[0]} class="o">{o.t}</bdi> <span class="muted">{langName(o.l)}</span>{:else}{langName(o.l)}{/if}{#each o.kinds as kd (kd)}{' '}<a class="kind" href="{base}/{locale}/etymology#{known(kd) ? kd : 'der'}" tabindex={tab}>{kindText(kd)}</a>{/each}</li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

<CardShell bind:this={shell} bind:card kind="step" {id} label={what} {locale} {pinned} {x} {y} {z} {item} {onclose} {onpin} {ondrop} {host} {quick} {onpointerenter} {onpointerleave}>
	{#snippet title()}
		<p class="title">
			{#if f.t}<bdi class="hw" lang={code} dir="auto">{f.t}</bdi>{:else}<span class="blank">{m.etyNotWritten}</span>{/if}
			<span class="muted">{langName(f.l)}</span>
		</p>
		{#if f.r || f.b}<p class="muted sub">{#if f.r}<i>{f.r}</i>{/if}{#if f.r && f.b}{' · '}{/if}{#if f.b}<bdi lang={code} dir="auto">{f.b}</bdi>{/if}</p>{/if}
	{/snippet}
	{#if step.tree}
		<div class="hc-row"><button type="button" class="hc-btn main" tabindex={tab} aria-label={fill(m.etyShowTree, { w: what })} onclick={() => onety(step.tree!, f.t)}>{m.addKindEty}</button></div>
	{/if}
	<section class="hc-part">
		{#if g.list.length}
			<ol dir="auto" lang="en">{#each g.list as x, i (i)}<li>{x}</li>{/each}</ol>
		{:else if f.g}
			<p dir="auto" lang="en">{f.g}</p>
		{:else if f.t}
			<p class="muted">{m.etyNoMeaning}</p>
		{:else}
			<p class="muted">{m.etyNotWrittenWhy}</p>
		{/if}
	</section>
	{@render list(m.etyWentTo, step.outs)}
	{@render list(m.etyCameFrom, step.ins)}
	{#if f.t}
		<div class="hc-part hc-note">
			<p>{fill(m.etySourceEntry, { w: f.t, l: langName(f.l) })} {#if f.x}{m.etySourceEarlier} {/if}{m.etyLicense}.{#if ETY_SOURCES[step.src ?? '']}{' '}{ETY_SOURCES[step.src!].full}.{/if}</p>
			<p><a href={wiktionaryUrl(f, names[f.l] ?? langName(f.l))} target="_blank" rel="noopener noreferrer" tabindex={tab}>{m.etyOpenWikt}<span class="sr-only"> ({m.newTab})</span></a></p>
		</div>
	{/if}
</CardShell>

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.5rem;
		margin: 0;
	}
	.hw {
		font-size: 1.45em;
		font-weight: 700;
		line-height: 1.3;
	}
	.muted {
		color: var(--muted);
	}
	.blank {
		font-size: 1.05em;
		font-style: italic;
	}
	.sub {
		margin: 0;
	}
	h3 {
		margin: 0 0 0.3rem;
		font-size: 0.92em;
		font-weight: 650;
		color: var(--muted);
	}
	ol,
	ul {
		margin: 0;
		padding-inline-start: 1.2rem;
	}
	li + li {
		margin-block-start: 0.2rem;
	}
	p {
		margin: 0;
	}
	.o {
		font-weight: 600;
	}
	.kind {
		padding: 0 0.45rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		color: inherit;
		font-size: 0.85em;
		text-decoration: none;
	}
	.kind:hover {
		text-decoration: underline;
	}
</style>
