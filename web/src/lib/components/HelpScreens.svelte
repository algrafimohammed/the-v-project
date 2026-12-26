<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { choices } from '#lib/choices.svelte.ts';
	import { num, t, type Locale } from '#lib/i18n.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import type { ScreenKey } from '#lib/i18n-manual.ts';
	import { helpPanel } from '#lib/pics.ts';

	const base = siteBase();

	/** Each screen step by step, in pictures with a short line under each. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const rtl = $derived(locale === 'ar' || locale === 'fa');
	const n = (i: number) => num(locale, i + 1);
	const SCREENS = $derived<[ScreenKey, string, string][]>([
		['compare', m.navCompare, `/${locale}/`],
		['across', m.navAcross, `/${locale}/across/`],
		['canvas', m.navCanvas, `/${locale}/canvas/`],
		['saved', m.navSaved, `/${locale}/saved/`],
		['languages', m.navLanguages, `/${locale}/languages/`]
	]);

	let screen = $state<ScreenKey>('compare');
	let step = $state(0);
	const caps = $derived(x.caps[screen]);
	const open = (k: ScreenKey) => ((screen = k), (step = 0));

	/* The moving look: every picture goes to its next step together. Still for people who ask for less motion, who get buttons. */
	let beat = $state(0);
	let playing = $state(false);
	onMount(() => {
		playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
	});
	$effect(() => {
		if (!playing || choices.screens !== 'C') return;
		const id = setInterval(() => beat++, 2800);
		return () => clearInterval(id);
	});
</script>

{#snippet picture(k: ScreenKey, i: number)}<span class="pic" aria-hidden="true">{@html helpPanel(k, i, x, rtl)}</span>{/snippet}

{#if choices.screens === 'A'}
	{#each SCREENS as [k, name, href] (k)}
		<section aria-labelledby="man-{k}">
			<h4 id="man-{k}"><a href="{base}{href}">{name}</a></h4>
			<ol class="strip">
				{#each x.caps[k] as cap, i (i)}<li>{@render picture(k, i)}<span class="cap"><span class="no" aria-hidden="true">{n(i)}</span>{cap}</span></li>{/each}
			</ol>
		</section>
	{/each}
{:else if choices.screens === 'B'}
	<div class="player">
		<div class="pick" role="group" aria-label={m.navLabel}>
			{#each SCREENS as [k, name] (k)}<button type="button" class:on={screen === k} aria-pressed={screen === k} onclick={() => open(k)}>{name}</button>{/each}
		</div>
		<div class="stage">
			{@render picture(screen, step)}
			<p class="line" aria-live="polite"><span class="no" aria-hidden="true">{n(step)}</span>{caps[step]}</p>
			<div class="go">
				<button type="button" class="btn" disabled={step === 0} onclick={() => step--}>{x.back}</button>
				<span class="dots" aria-hidden="true">{#each caps as _, i (i)}<i class:on={i === step}></i>{/each}</span>
				<button type="button" class="btn btn-primary" disabled={step === caps.length - 1} onclick={() => step++}>{x.next}</button>
			</div>
		</div>
	</div>
{:else}
	<ul class="moving">
		{#each SCREENS as [k, name, href] (k)}
			{@const at = beat % x.caps[k].length}
			<li>
				{#key at}{@render picture(k, at)}{/key}
				<h4><a href="{base}{href}">{name}</a></h4>
				<p>{x.caps[k][at]}</p>
				{#if !playing}<button type="button" class="btn" onclick={() => beat++}>{x.next}</button>{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	:global([dir='rtl'] .steady) h4 {
		max-width: none;
	}
	h4 {
		margin: 0 0 0.45rem;
		font-size: 1.02rem;
	}
	h4 a {
		color: var(--text);
		text-decoration-color: var(--accent);
	}
	section + section {
		margin-block-start: 1.3rem;
	}
	.pic {
		display: block;
		overflow: hidden;
		border: 1px solid var(--hairline);
		border-radius: 1rem;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 22px 22px;
	}
	.pic :global(svg) {
		display: block;
		width: 100%;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.cap,
	.line {
		display: flex;
		align-items: baseline;
		gap: 0.55rem;
		margin-block-start: 0.5rem;
		line-height: 1.45;
	}
	.no {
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
	.player {
		display: grid;
		grid-template-columns: 13rem minmax(0, 1fr);
		gap: 1.2rem;
		max-width: 52rem;
	}
	.pick {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.pick button {
		min-height: 48px;
		padding: 0 1rem;
		border: 0;
		border-radius: var(--radius);
		background: none;
		font-weight: 600;
		text-align: start;
		cursor: pointer;
	}
	.pick button:hover {
		background: var(--chip-bg);
	}
	.pick .on {
		background: var(--chip-bg);
		box-shadow: inset 0 0 0 2px var(--accent);
		color: var(--accent);
	}
	.line {
		min-height: 3.2rem;
		font-size: 1.1rem;
	}
	.go {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.go .btn {
		border-radius: 999px;
		padding-inline: 1.3rem;
	}
	.go .btn:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.dots {
		display: flex;
		gap: 0.5rem;
	}
	.dots i {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: var(--border);
	}
	.dots .on {
		background: var(--accent);
	}
	.moving {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 1.2rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.moving h4 {
		margin: 0.6rem 0 0;
	}
	.moving p {
		min-height: 3.2em;
		margin: 0;
		color: var(--muted);
		line-height: 1.5;
	}
	@media (prefers-reduced-motion: no-preference) {
		.moving .pic :global(svg) {
			animation: step-in 0.45s ease-out;
		}
	}
	@keyframes step-in {
		from {
			opacity: 0.15;
		}
	}
	@media (max-width: 720px) {
		/* On a phone the steps go sideways, the next one peeking in. */
		.strip {
			display: flex;
			gap: 0.7rem;
			margin-inline: -1rem;
			padding-inline: 1rem;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			scroll-padding-inline: 1rem;
			scrollbar-width: none;
		}
		.strip li {
			flex: 0 0 82%;
			scroll-snap-align: start;
		}
		.player {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.8rem;
		}
		.pick {
			flex-direction: row;
			flex-wrap: wrap;
		}
		.pick button {
			min-height: 44px;
			padding: 0 0.8rem;
			background: var(--chip-bg);
		}
	}
</style>
