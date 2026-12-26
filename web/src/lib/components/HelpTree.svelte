<script lang="ts">
	import { choices } from '#lib/choices.svelte.ts';
	import { num, t, type Locale } from '#lib/i18n.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';

	/** How a tree folds: its older steps under one button, and a branch under three dots. The words are real ones, a few steps left out. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const n = (i: number) => num(locale, i);
	let older = $state(true);
	let branch = $state(true);
	const uid = $props.id();
	/** On a phone the tree is wider than its frame: it opens at the word itself, where the first button is. */
	const atWord = (el: HTMLElement) => void (el.scrollLeft = el.scrollWidth);

	function press(what: 'older' | 'branch') {
		if (what === 'branch') branch = !branch;
		else {
			older = !older;
			if (older) branch = true;
		}
	}
	const key = (ev: KeyboardEvent, what: 'older' | 'branch') => {
		if (ev.key !== 'Enter' && ev.key !== ' ') return;
		ev.preventDefault();
		press(what);
	};
	type Hot = { live: boolean; what: 'older' | 'branch'; name: string };
</script>

{#snippet step(cx: number, cy: number, r: number, word: string, lang: string, cls = '')}
	<g class="st {cls}"><circle {cx} {cy} {r} /><text class="w" lang="en" x={cx} y={cy + (r > 40 ? 7 : 5)} style="font-size: {r > 40 ? 21 : word.length > 7 ? 12.4 : 15}px">{word}</text><text class="l" x={cx} y={cy - r - 7} lang={locale}>{lang}</text></g>
{/snippet}
{#snippet arrow(d: string)}<path class="a" {d} marker-end="url(#{uid}-tip)" />{/snippet}
{#snippet hot(h: Hot, body: import('svelte').Snippet)}
	{#if h.live}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<g class="hot" role="button" tabindex="0" aria-label={h.name} onclick={() => press(h.what)} onkeydown={(ev) => key(ev, h.what)}>{@render body()}</g>
	{:else}{@render body()}{/if}
{/snippet}
{#snippet no(i: number, cx: number, cy: number, on: boolean)}{#if on}<g class="no"><circle {cx} {cy} r="11.5" /><text x={cx} y={cy + 4.5}>{n(i)}</text></g>{/if}{/snippet}

{#snippet tree(old: boolean, br: boolean, live: boolean)}
	<svg class="tree" viewBox="0 0 610 262" role={live ? 'group' : 'img'} aria-label={live ? x.tryTree : old && br ? x.open : old ? x.branchFolded : x.olderFolded}>
		<defs><marker id="{uid}-tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0 0L10 5 0 10z" class="mh" /></marker></defs>
		{@render arrow('M367 72H397')}{@render arrow('M471 72H509')}
		{@render step(330, 72, 36, 'hēafod', x.old[2])}
		{@render step(434, 72, 36, 'heed', x.old[3])}
		{@render step(555, 72, 45, 'head', m.langName.en, 'en word')}
		{#if old}
			{@render arrow('M75 72H105')}{@render arrow('M171 72H199')}{@render arrow('M263 72H292')}
			{@render step(42, 72, 32, '*kap-', x.old[0], 'root')}
			{@render step(138, 72, 32, '*káput', x.old[0])}
			{@render step(231, 72, 32, '*haubudą', x.old[1])}
			{#if br}
				{@render arrow('M153 101L184 150')}{@render arrow('M236 180L268 184')}{@render arrow('M338 189L372 191')}
				{@render step(202, 176, 33, 'caput', x.old[4])}
				{@render step(303, 186, 34, '*capus', x.old[5])}
			{:else}
				{@render arrow('M153 101L212 158')}{@render arrow('M259 178L371 189')}
				{#snippet dots()}<rect class="pill" x="213" y="158" width="46" height="28" rx="14" /><text class="dots" x="236" y="175">…</text>{/snippet}
				{@render hot({ live, what: 'branch', name: x.unfoldBranch }, dots)}
				{@render no(3, 236, 144, !live)}
			{/if}
			{@render step(412, 192, 38, 'capo', m.langName.it, 'it')}
			{#if br}
				{#snippet foldBr()}<circle class="btn" cx="412" cy="230" r="12" /><path class="ch" d="M409.5 225l5 5-5 5" />{/snippet}
				{@render hot({ live, what: 'branch', name: x.foldBranch }, foldBr)}
				{@render no(4, 440, 238, !live)}
			{/if}
		{:else}
			{@render arrow('M258 72H292')}
			{#snippet stub()}<rect class="pill" x="70" y="57" width="188" height="30" rx="15" /><text class="pt" x="164" y="76.5" lang={locale}>{x.olderSteps}</text>{/snippet}
			{@render hot({ live, what: 'older', name: x.olderSteps }, stub)}
			{@render no(2, 164, 40, !live)}
		{/if}
		{#snippet foldOld()}<circle class="btn" class:on={!old} cx="330" cy="108" r="12" /><path class="ch" class:on={!old} d={old ? 'M327.5 103l5 5-5 5' : 'M332.5 103l-5 5 5 5'} />{/snippet}
		{@render hot({ live, what: 'older', name: old ? x.foldOlder : x.unfoldOlder }, foldOld)}
		{@render no(1, 358, 116, !live && old && br)}
	</svg>
{/snippet}

{#if choices.tree === 'A'}
	<div class="states">
		<figure><figcaption>{x.open}</figcaption>{@render tree(true, true, false)}</figure>
		<figure><figcaption>{x.branchFolded}</figcaption>{@render tree(true, false, false)}</figure>
		<figure><figcaption>{x.olderFolded}</figcaption>{@render tree(false, false, false)}</figure>
		<ol class="parts still">
			{#each x.foldParts as [name, text], i (i)}<li><span class="nb" aria-hidden="true">{n(i + 1)}</span><span><strong>{name}</strong> {text}</span></li>{/each}
		</ol>
	</div>
{:else}
	<p>{x.tryTree}</p>
	<div class="live" {@attach atWord}>{@render tree(older, branch, true)}</div>
	<p class="say" role="status">{!older ? x.sayFolded : !branch ? x.sayBranch : x.sayOpen}</p>
{/if}

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	.tree {
		display: block;
		width: 100%;
		direction: ltr;
	}
	.states {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		align-items: center;
	}
	figure,
	.live {
		margin: 0;
		padding: 0.7rem;
		border: 1px solid var(--hairline);
		border-radius: 1rem;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 26px 26px;
	}
	.live {
		max-width: 48rem;
		padding: 1rem;
	}
	figcaption {
		color: var(--muted);
		font-size: 0.9rem;
	}
	text {
		fill: var(--text);
		text-anchor: middle;
	}
	.w {
		font-weight: 700;
	}
	.l {
		fill: var(--muted);
		font-size: 11.5px;
	}
	.st circle {
		fill: var(--surface);
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.root circle {
		fill: var(--ety-root-bg);
		stroke: var(--ety-root);
		stroke-width: 2;
	}
	.en circle {
		stroke: var(--l-en);
		stroke-width: 2.6;
	}
	.it circle {
		stroke: var(--l-it);
		stroke-width: 2.4;
	}
	.word circle {
		filter: drop-shadow(0 0 5px var(--l-en));
	}
	.a {
		fill: none;
		stroke: var(--muted);
		stroke-width: 1.6;
	}
	.mh {
		fill: var(--muted);
	}
	.pill {
		fill: var(--surface-2);
		stroke: var(--border);
		stroke-width: 1.5;
		stroke-dasharray: 4 3;
	}
	.dots {
		font-size: 20px;
		font-weight: 700;
	}
	.pt {
		font-size: 13px;
		font-weight: 600;
	}
	.btn {
		fill: var(--surface);
		stroke: var(--border);
		stroke-width: 1.5;
	}
	.ch {
		fill: none;
		stroke: var(--text);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.btn.on {
		fill: var(--accent);
		stroke: var(--accent);
	}
	.ch.on {
		stroke: var(--accent-text);
	}
	.hot {
		cursor: pointer;
		outline: none;
	}
	.hot .btn,
	.hot .pill {
		stroke: var(--accent);
		stroke-width: 2;
	}
	.hot:hover .btn:not(.on),
	.hot:hover .pill {
		fill: var(--chip-bg);
	}
	.hot:focus-visible .btn,
	.hot:focus-visible .pill {
		stroke-width: 4;
	}
	.no circle {
		fill: var(--accent);
	}
	.no text {
		fill: var(--accent-text);
		font-size: 13px;
		font-weight: 700;
	}
	.parts {
		display: grid;
		gap: 0.6rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.parts li {
		display: flex;
		gap: 0.6rem;
	}
	.nb {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 0.88rem;
		font-weight: 700;
	}
	.say {
		min-height: 3.2em;
		margin-block-start: 0.6rem;
	}
	@media (max-width: 720px) {
		.states {
			grid-template-columns: minmax(0, 1fr);
		}
		/* Wide enough to read and press: it scrolls sideways inside its frame. */
		.live {
			overflow-x: auto;
		}
		.live .tree {
			width: 30rem;
			max-width: none;
		}
	}
</style>
