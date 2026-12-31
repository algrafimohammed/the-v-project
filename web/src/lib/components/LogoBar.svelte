<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { COLOR_PICKS, LOGO_COLORS } from '#lib/logo-colors.ts';
	import { iconFile, ICONS } from '#lib/logo-icons.ts';
	import { ALL_ICONS, logoTrial } from '#lib/logo-trial.svelte.ts';
	import { OTHER_ALPHABETS } from '#lib/wordmarks.ts';
	import Logo from './Logo.svelte';
	import Wordmark from './Wordmark.svelte';

	/**
	 * TRIAL ONLY (see logo-trial.svelte.ts): the yellow tab that switches the colours of the logo's circles and the
	 * small icon in the running app, the one in the browser's tab included, and shows each where it will be used.
	 */
	let open = $state(false);
	let hidden = $state(false);
	const base = siteBase();
	onMount(() => {
		logoTrial.load();
		hidden = new URLSearchParams(location.search).has('nobar');
	});
	$effect(() => {
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		const pick = logoTrial.icon;
		if (icon) icon.href = pick === '0' ? `${base}/favicon.svg` : `data:image/svg+xml,${encodeURIComponent(iconFile(pick, logoTrial.colors))}`;
	});
</script>

<div class="trial" class:hidden dir="ltr" lang="en">
	{#if open}
		<div class="list">
			<p><b>Logo 12</b><button type="button" onclick={() => (open = false)} aria-label="Close">×</button></p>
			<b>Circle colors</b>
			<div class="row">{#each COLOR_PICKS as v (v)}<button type="button" class:on={logoTrial.colorPick === v} aria-pressed={logoTrial.colorPick === v} onclick={() => logoTrial.setColors(v)}>{LOGO_COLORS[v].name}</button>{/each}</div>
			<div class="names">
				{#each ['dark', 'light'] as ground (ground)}
					<span class={ground}><Wordmark script="ar" size="2.1rem" small /><Wordmark script="la" size="2.1rem" small /></span>
				{/each}
			</div>
			<b>Small icon</b>
			<div class="row">{#each ALL_ICONS as v (v)}<button type="button" class:on={logoTrial.icon === v} aria-pressed={logoTrial.icon === v} onclick={() => logoTrial.setIcon(v)}>{v === '0' ? 'Today' : v}</button>{/each}</div>
			<small>{logoTrial.icon === '0' ? 'Two overlapping circles' : ICONS[logoTrial.icon].name}</small>
			<div class="places">
				{#each ['dark', 'light'] as ground (ground)}
					<span class="tab {ground}"><i><Logo /></i>eye, occhio</span>
				{/each}
				<span class="phone round dark"><Logo /></span>
				<span class="phone light"><Logo /></span>
				<span class="link dark"><i><Logo /></i><em><Wordmark script="ar" size="1.7rem" small /><Wordmark script="la" size="1.7rem" small /></em></span>
			</div>
			<small>The browser’s tab, a round and a square phone icon, and the picture of a shared link</small>
			<b>In other alphabets</b>
			<div class="names">
				{#each OTHER_ALPHABETS as other, i (i)}<span class="dark"><Wordmark {other} size="1.7rem" /></span>{/each}
			</div>
		</div>
	{:else}
		<button type="button" class="pillx" onclick={() => (open = true)}>Logo</button>
	{/if}
</div>

<style>
	.trial {
		position: fixed;
		inset: 38% 0 auto auto;
		z-index: 60;
		color: #111;
		font: 600 14px/1.35 system-ui, sans-serif;
	}
	.hidden {
		display: none;
	}
	button {
		min-height: 34px;
		min-width: 34px;
		padding: 0 0.7rem;
		border: 0;
		border-radius: 999px;
		background: #fff;
		color: #111;
		font: inherit;
		cursor: pointer;
	}
	.pillx {
		min-height: 0;
		padding: 0.7rem 0.3rem;
		border-radius: 0.6rem 0 0 0.6rem;
		writing-mode: vertical-rl;
		background: #ffe14d;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.5);
	}
	.list {
		position: fixed;
		inset: 1rem 0.5rem auto auto;
		width: min(26rem, calc(100vw - 1rem));
		max-height: calc(100dvh - 2rem);
		overflow-y: auto;
		padding: 0.7rem 0.9rem;
		border-radius: 1rem;
		background: #ffe14d;
		box-shadow: 0 8px 30px rgb(0 0 0 / 0.6);
	}
	p {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 0 0 0.3rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin-block: 0.3rem;
	}
	.on {
		background: #111;
		color: #fff;
	}
	small,
	.list > b {
		display: block;
	}
	.list > b {
		margin-top: 0.5rem;
	}
	small {
		font-weight: 400;
	}
	.names {
		display: grid;
		gap: 0.4rem;
		margin-block: 0.4rem;
	}
	.names span {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.6rem 1.2rem;
		padding: 0.8rem 0.9rem 1.1rem;
		border-radius: 0.6rem;
	}
	.places {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: center;
		gap: 0.5rem;
		margin-block: 0.4rem 0.2rem;
	}
	.tab {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.7rem;
		border-radius: 0.6rem 0.6rem 0 0;
		font-size: 12px;
	}
	.tab i {
		width: 16px;
		height: 16px;
	}
	.phone {
		justify-self: center;
		width: 60px;
		height: 60px;
		padding: 14px;
		border-radius: 14px;
	}
	.round {
		border-radius: 50%;
	}
	/* 1200 by 630, the shape every app shows a shared link's picture in. */
	.link {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.8rem;
		aspect-ratio: 1200 / 630;
		border-radius: 0.6rem;
	}
	.link i {
		width: 5rem;
		height: 5rem;
	}
	.link em {
		display: grid;
		justify-items: start;
		gap: 1.5rem;
	}
	/* The app's own colours of each theme (app.css), so both show whichever theme is on. */
	.dark {
		--a: #79aefc;
		--b: #f2a865;
		--l-ar: #79aefc;
		--l-en: #f2a865;
		--l-it: #74cf98;
		--l-fa: #f290b3;
		color: #ececf0;
		background: #1b1c20;
	}
	.light {
		--a: #1f63c4;
		--b: #b4530b;
		--l-ar: #1f63c4;
		--l-en: #b4530b;
		--l-it: #1b7a43;
		--l-fa: #b02f68;
		color: #1c1b1f;
		background: #fff;
	}
</style>
