<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { LOCALES, LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import { MANUAL, type SymbolKey } from '#lib/i18n-manual.ts';
	import { DEMO } from '#lib/i18n-demo.ts';
	import DemoFigure from './DemoFigure.svelte';
	import HelpScreens from './HelpScreens.svelte';
	import HelpTree from './HelpTree.svelte';
	import HelpBubbles from './HelpBubbles.svelte';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import MarkSymbol from './MarkSymbol.svelte';
	import LinkSymbol from './LinkSymbol.svelte';

	const base = siteBase();

	/**
	 * The manual on the About page: the goal, two pictures with numbered parts, each screen step by step,
	 * and every symbol of the app drawn as it is on its button, with what it means.
	 */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(MANUAL[locale]);
	const y = $derived(LOOKS_TEXT[locale]);
	const dir = $derived(LOCALE_DIR[locale]);
	const d = $derived(DEMO[locale]);

</script>

{#snippet symbol(k: SymbolKey)}
	{#if k === 'add'}
		<span class="s-add">+</span>
	{:else if k === 'mark'}
		<MarkSymbol {locale} size="1.45rem" />
	{:else if k === 'link' || k === 'chain'}
		<LinkSymbol size={22} />
	{:else if k === 'analyzer'}
		<span class="s-dash">{m.analyzerMark}</span>
	{:else}
		<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
			{#if k === 'undo'}<path d="M9 5L5 9l4 4M5 9h10a5 5 0 0 1 0 10h-3" />
			{:else if k === 'redo'}<path d="M15 5l4 4-4 4M19 9H9a5 5 0 0 0 0 10h3" />
			{:else if k === 'save'}<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" />
			{:else if k === 'trash'}<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.5h9.4L17.5 7M10 10.5v5.5M14 10.5v5.5" />
			{:else if k === 'list'}<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
			{:else if k === 'sort'}<path d="M4 6h16l-6 7v5l-4 2v-7z" />
			{:else if k === 'zoom'}<path d="M2.5 12h7M14.5 12h7M18 8.5v7" />
			{:else if k === 'recenter'}<circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><path d="M12 2.5v3.5M12 18v3.5M2.5 12h3.5M18 12h3.5" />
			{:else if k === 'pointer'}<path d="M5 12h12M12 6l6 6-6 6" />
			{:else if k === 'move'}<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
			{:else if k === 'grip'}<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3.4" />
			{:else if k === 'corner'}<path d="M20 6L6 20M20 13l-7 7" />
			{:else if k === 'close'}<path d="M6 6l12 12M18 6L6 18" />
			{:else if k === 'mic'}<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
			{:else if k === 'speaker'}<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
			{:else if k === 'download'}<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
			{:else if k === 'rename'}<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
			{:else if k === 'toBoard'}<rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M12 8.5v7M8.5 12h7" />
			{:else if k === 'heading'}<circle cx="12" cy="14" r="8" stroke-dasharray="2.6 2.6" /><rect x="4.5" y="2.5" width="15" height="6" rx="3" fill="var(--surface)" /><path d="M8 5.5h8" />
			{:else if k === 'fold'}<circle cx="12" cy="10" r="7.5" /><circle cx="12" cy="18.5" r="4" fill="var(--surface)" /><path d="M13 16.9l-1.7 1.6 1.7 1.6" stroke-width="1.7" />
			{:else if k === 'folded'}<circle cx="4" cy="12" r="3" fill="var(--ety-root-bg)" /><circle cx="20" cy="12" r="3" /><path d="M9.5 12h.01M12 12h.01M14.5 12h.01" stroke-width="2.6" />
			{:else if k === 'turn'}<path d="M8 6l-6 6 6 6M16 6l6 6-6 6" />{/if}
		</svg>
	{/if}
{/snippet}

<p class="goal">{x.goal}</p>

<h3>{x.board}</h3>
<DemoFigure
	{locale}
	label={x.board}
	height={380}
	start={[
		{ uid: 'en', lang: 'en', text: 'head', x: -150, y: 0, r: 262, own: ['body', 'foam'], bubbles: [{ key: 'ends', title: d.ends, items: ['table', 'pool'], far: true }] },
		{ uid: 'ar', lang: 'ar', text: 'رأس', x: 180, y: 0, r: 205, own: ['body', 'leader', 'begin'] }
	]}
	parts={['word', 'meaning', 'shared', 'bubble', 'head', 'knob']}
	names={x.parts}
	stop
	zoom
/>

<h3>{x.screens}</h3>
<HelpScreens {locale} />

<h3 id="bubbles-h">{y.bubbles}</h3>
<HelpBubbles {locale} />

<h3>{x.tree}</h3>
<p>{x.treeIntro}</p>
<HelpTree {locale} />
<ul class="colors still">
	{#each LOCALES as l (l)}<li><span class="ring" style="--c: var(--l-{l})" aria-hidden="true"></span>{m.langName[l]}</li>{/each}
</ul>
<p><a href="{base}/{locale}/etymology/">{x.treeMore}</a></p>

<h3>{x.symbols}</h3>
{#each x.groups as g, i (i)}
	<h4 class="gh">{g.title}</h4>
	<dl class="symbols still">
		{#each g.keys as k (k)}
			<div>
				<dt><span class="sym">{@render symbol(k)}</span><span class="nm">{x.symbol[k][0]}</span></dt>
				<dd>{x.symbol[k][1]}</dd>
			</div>
		{/each}
	</dl>
{/each}

<h3>{x.moves}</h3>
<dl class="symbols keys still">
	{#each x.keys as [press, does] (press)}
		<div><dt><span class="nm">{press}</span></dt><dd>{does}</dd></div>
	{/each}
</dl>

<style>
	/* Here the pictures are wider than a line of text: headings end where the pictures do. */
	:global([dir='rtl'] .steady) h3,
	:global([dir='rtl'] .steady) h4,
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	h3 {
		margin: 1.8rem 0 0.6rem;
		font-size: 1.15rem;
	}
	h4 {
		margin: 0 0 0.3rem;
		font-size: 1rem;
	}
	.gh {
		margin-block: 1.1rem 0.3rem;
		color: var(--muted);
		font-size: 0.92rem;
	}
	.goal {
		font-size: 1.1rem;
		font-weight: 600;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		margin: 0.8rem 0;
		padding: 0;
		list-style: none;
	}
	.colors li {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.ring {
		width: 1rem;
		height: 1rem;
		border: 2.5px solid var(--c);
		border-radius: 50%;
	}
	.symbols {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: 0 1.5rem;
		margin: 0;
	}
	.symbols > div {
		padding-block: 0.55rem;
		border-block-end: 1px solid var(--hairline);
	}
	.symbols dt {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 650;
	}
	.symbols dd {
		margin: 0.15rem 0 0;
		color: var(--muted);
	}
	.symbols:not(.keys) dd {
		margin-inline-start: 3.1rem;
	}
	.sym {
		flex: none;
		display: grid;
		place-items: center;
		min-width: 2.5rem;
		height: 2.5rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
	}
	.sym:has(.s-dash) {
		border: 0;
		background: none;
	}
	.s-add {
		font-size: 1.3rem;
		font-weight: 700;
	}
	.s-dash {
		padding: 0 0.45rem;
		border: 1px dashed var(--border);
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 500;
	}
</style>
