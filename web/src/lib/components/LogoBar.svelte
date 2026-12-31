<script lang="ts">
	import { onMount } from 'svelte';
	import { LOGOS, logoTrial, SYMBOLS, TEXT_PICKS, TEXTS } from '#lib/logo-trial.svelte.ts';
	import { siteBase } from '#lib/base.ts';
	import Logo from './Logo.svelte';
	import Wordmark from './Wordmark.svelte';
	import { WORDMARKS, type Script } from '#lib/wordmarks.ts';

	const OTHERS: Script[] = ['cy', 'el', 'hi'];

	/**
	 * TRIAL ONLY (see logo-trial.svelte.ts): the yellow tab that switches between the numbered logos in the running
	 * app, the icon in the browser's tab included, and shows the chosen one large, on a phone and in one colour.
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
		if (icon) icon.href = logoTrial.symbol === '0' ? `${base}/favicon.svg` : `${base}/logos/${logoTrial.symbol}.svg`;
	});
</script>

<div class="trial" class:hidden dir="ltr" lang="en">
	{#if open}
		<div class="list">
			<p><b>Logos to compare</b><button type="button" onclick={() => (open = false)} aria-label="Close">×</button></p>
			<small>The name as the logo</small>
			<div class="row">{#each TEXT_PICKS as v (v)}<button type="button" class:on={logoTrial.pick === v} aria-pressed={logoTrial.pick === v} onclick={() => logoTrial.set(v)}>{v}</button>{/each}</div>
			<small>Symbols, set aside</small>
			<div class="row">{#each SYMBOLS as v (v)}<button type="button" class:on={logoTrial.pick === v} aria-pressed={logoTrial.pick === v} onclick={() => logoTrial.set(v)}>{v === '0' ? 'Today' : v}</button>{/each}</div>
			{#if logoTrial.text}
				{@const style = logoTrial.text}
				<b>{TEXTS[style]}</b>
				<div class="names">
					{#each ['dark', 'light', 'one-dark', 'one-light'] as ground (ground)}
						<span class={ground} data-one={ground.startsWith('one') ? '' : undefined}><Wordmark {style} script="ar" size="2.1rem" /><Wordmark {style} script="la" size="2.1rem" /></span>
					{/each}
				</div>
				<small>The same style in other alphabets, in our own spelling</small>
				<div class="names">
					{#each OTHERS as script (script)}
						{#if WORDMARKS[style][script]}<span class="dark"><Wordmark {style} {script} size="1.9rem" /></span>{/if}
					{/each}
				</div>
			{:else}
				<b>{LOGOS[logoTrial.symbol].name}</b>
				<div class="shows">
					<span class="big dark"><Logo /></span>
					<span class="big light"><Logo /></span>
					<span class="big one-dark" data-one><Logo /></span>
					<span class="big one-light" data-one><Logo /></span>
					<span class="phone dark"><Logo /></span>
					<span class="phone light"><Logo /></span>
				</div>
			{/if}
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
	small {
		font-weight: 400;
	}
	.shows {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.4rem;
		margin-block: 0.5rem 0.2rem;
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
	.big {
		padding: 1.1rem;
		border-radius: 0.6rem;
	}
	.phone {
		justify-self: center;
		width: 60px;
		height: 60px;
		padding: 11px;
		border-radius: 14px;
	}
	/* The app's own colours of each theme (app.css), so both show whichever theme is on. */
	.dark {
		--a: #79aefc;
		--b: #f2a865;
		color: #ececf0;
		background: #1b1c20;
	}
	.light {
		--a: #1f63c4;
		--b: #b4530b;
		color: #1c1b1f;
		background: #fff;
	}
	.one-dark {
		color: #fff;
		background: #000;
	}
	.one-light {
		color: #000;
		background: #fff;
	}
</style>
