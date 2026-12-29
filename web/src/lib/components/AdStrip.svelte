<script lang="ts">
	import { browser } from '$app/env';
	import { LOCALE_DIR, fill, t, type Locale } from '#lib/i18n.ts';
	import { ADS_TEXT } from '#lib/i18n-ads.ts';
	import { ADS, sizeFor, type Place } from '#lib/ads.ts';
	import { ads } from '#lib/ads.svelte.ts';
	import AdsAbout from './AdsAbout.svelte';

	/**
	 * The place an ad has on a screen (ads.ts says which screens). It holds, in turn: the question, until
	 * someone answers it; what their answer does; and the ad, for those who said yes. It covers nothing,
	 * and with no ad to show it takes no room.
	 */
	let { locale, place, path }: { locale: Locale; place: Place; path: string } = $props();
	const m = $derived(t(locale));
	const a = $derived(ADS_TEXT[locale]);
	const dir = $derived(LOCALE_DIR[locale]);
	const names = $derived({ settings: m.advancedTitle, tab: m.tabPreferences });

	/** Answered here just now: what that does stays until they close it or go to another page. */
	let said = $state('');
	let okBtn: HTMLButtonElement | undefined = $state();
	let about: AdsAbout | undefined = $state();
	async function answer(yes: boolean) {
		said = path;
		await ads.set(yes ? 'yes' : 'no');
		okBtn?.focus();
	}
	function done() {
		said = '';
		document.getElementById('main')?.focus({ preventScroll: true });
	}

	let online = $state(!browser || navigator.onLine);
	let row: HTMLElement | undefined = $state();
	let room = $state(0);
	const size = $derived(sizeFor(place, room));
	/** The page whose ad didn't come: nothing to show, or stopped by an ad blocker. */
	let empty = $state('');

	/** How long an ad may take before its place closes, in milliseconds. */
	const PATIENCE = 10_000;
	/** Asks for the ad once its <ins> is on the page, and closes the place if none comes. */
	function slot(ins: HTMLElement) {
		const here = path;
		const none = () => (empty = here);
		const status = () => ins.dataset.adStatus;
		const seen = new MutationObserver(() => status()?.startsWith('unfill') && none());
		seen.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
		const late = setTimeout(() => status() !== 'filled' && none(), PATIENCE);
		void ads.ask(ins);
		return {
			destroy() {
				seen.disconnect();
				clearTimeout(late);
			}
		};
	}

	const asking = $derived(ads.ready && online && ads.answer === null);
	const showing = $derived(ads.ready && online && ads.answer === 'yes' && ads.open && !ads.failed && empty !== path && !!ADS[place]);
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

{#if said === path && ads.answer}
	<aside class="ask {place}" aria-label={a.title} {dir}>
		<p role="status">{fill(ads.answer === 'yes' ? a.saidYes : a.saidNo, names)}</p>
		<button type="button" class="btn" bind:this={okBtn} onclick={done}>{a.ok}</button>
	</aside>
{:else if asking}
	<aside class="ask {place}" aria-label={a.title} {dir}>
		<p>
			<strong>{a.question}</strong>
			{a.short}
			<button type="button" class="more" onclick={() => about?.show()}>{a.more}</button>
		</p>
		<!-- The two answers look the same, so neither is pushed. -->
		<div class="answers">
			<button type="button" class="btn" onclick={() => answer(true)}>{a.yes}</button>
			<button type="button" class="btn" onclick={() => answer(false)}>{a.no}</button>
		</div>
	</aside>
	<AdsAbout bind:this={about} {locale} />
{:else if showing}
	<!-- With no ad small enough for the screen it only watches how wide it is, and nothing of it shows. -->
	<aside class="ad {place}" class:none={!size} aria-label={a.label} bind:this={row} bind:clientWidth={room}>
		{#if size}
			<p {dir}>{a.label}</p>
			{#key path}
				<ins
					class="adsbygoogle"
					style="display:inline-block;width:{size.width}px;height:{size.height}px"
					data-ad-client={ADS.client}
					data-ad-slot={ADS[place]}
					use:slot
				></ins>
			{/key}
		{/if}
	</aside>
{/if}

<style>
	aside {
		flex: none;
		background: var(--surface);
		color: var(--text);
	}
	.canvas {
		border-block-start: 1px solid var(--hairline);
		padding: 0.4rem 1rem;
	}
	.page {
		margin-block-start: 2.5rem;
		border: 1px solid var(--hairline);
		border-radius: var(--radius);
		padding: 0.75rem 1rem;
	}
	.none {
		visibility: hidden;
		height: 0;
		margin-block: 0;
		border-block: 0;
		padding-block: 0;
		overflow: hidden;
	}
	.ask {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1.25rem;
	}
	.ask p {
		flex: 1 1 26rem;
		margin: 0;
		max-width: none;
		font-size: 0.95rem;
	}
	.answers {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.more {
		padding: 0.2rem 0;
		border: 0;
		background: none;
		color: var(--link);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.ad {
		display: grid;
		justify-items: center;
		gap: 0.2rem;
	}
	.ad p {
		margin: 0;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.ad.canvas {
		padding: 0.4rem 0 0.6rem;
	}
	/* As wide as the page itself, over its side padding: a phone beside the icon rail has just enough for the smallest ad. */
	.ad.page {
		margin-inline: -1rem;
		padding-inline: 0;
		border-inline: 0;
		border-radius: 0;
	}
	ins {
		text-decoration: none;
	}
</style>
