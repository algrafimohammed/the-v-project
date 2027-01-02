<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import { LANGUAGE_COLORS } from '#lib/logo-colors.ts';
	import { iconFile } from '#lib/logo-icons.ts';
	import { IDEA_PICKS, IDEAS, ideaFile, type IdeaPick } from '#lib/logo-ideas.ts';
	import { SOLIDS, solidName, solidTab } from '#lib/logo-solids.ts';
	import { isIdea, isSolid, logoTrial, type AnyIcon } from '#lib/logo-trial.svelte.ts';
	import { look } from '#lib/look.svelte.ts';
	import { OTHER_ALPHABETS } from '#lib/wordmarks.ts';
	import Logo from './Logo.svelte';
	import Wordmark from './Wordmark.svelte';

	/**
	 * TRIAL ONLY (see logo-trial.svelte.ts): the yellow tab that gives the name its next colours and switches the small
	 * icon in the running app, the one in the browser's tab included, and shows each where it will be used.
	 */
	const ROWS = [
		[1, 'big one left, every overlap marked'],
		[2, 'big one left, only the middle marked, lines'],
		[3, 'big one on top, every overlap marked'],
		[4, 'big one on top, only the middle marked, lines']
	] as const;
	const TIPS = [
		['auto', 'White on dark, black on light'],
		['white', 'Always white'],
		['black', 'Always black']
	] as const;
	const nameOf = (v: IdeaPick) => `${v[0] === 'K' ? 'Sack ' : v[0] === 'P' ? 'Pomegranate ' : v[0] === 'H' ? 'Shadow ' : v[0] === 'T' ? 'Shadow 11.' : ''}${v.slice(1)} ${IDEAS[v].name}`;
	const STACKS = IDEA_PICKS.filter((v) => v[0] === 'T');
	const SHADOWS = IDEA_PICKS.filter((v) => v[0] === 'H');
	const POMEGRANATES = IDEA_PICKS.filter((v) => v[0] === 'P');
	const SACKS = IDEA_PICKS.filter((v) => v[0] === 'K');
	const number = (v: IdeaPick) => (v[0] === 'N' ? Number(v.slice(1)) : 0);
	const LETTERS = IDEA_PICKS.filter((v) => number(v) > 17);
	const DRAWN = IDEA_PICKS.filter((v) => number(v) > 9 && number(v) < 18);
	const SHAPES = IDEA_PICKS.filter((v) => number(v) > 0 && number(v) < 10);
	let open = $state(false);
	let hidden = $state(false);
	const base = siteBase();
	const names = new Intl.DisplayNames(['en'], { type: 'language' });
	onMount(() => {
		logoTrial.load();
		read();
		hidden = new URLSearchParams(location.search).has('nobar');
	});
	$effect(() => {
		const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
		const pick = logoTrial.icon;
		if (icon) icon.href = pick === '0' ? `${base}/favicon.svg` : isSolid(pick) ? solidTab(pick, look.dark ? 'dark' : 'light', logoTrial.tip) : isIdea(pick) ? `data:image/svg+xml,${encodeURIComponent(ideaFile(pick, look.dark ? 'dark' : 'light'))}` : `data:image/svg+xml,${encodeURIComponent(iconFile(pick))}`;
	});
	/** The page's four colours again, for the grounds below: each shows a theme of its own. */
	let four = $state('');
	const read = () => (four = [0, 1, 2, 3].map((i) => `--logo-${i}:${document.documentElement.style.getPropertyValue(`--logo-${i}`)}`).join(';'));
	function next() {
		(window as Window & { logoColors?: () => void }).logoColors?.();
		read();
	}
</script>

{#snippet squares(picks: IdeaPick[])}
	{#each ['dark', 'light'] as const as ground (ground)}
		<div class="grid ideas">
			{#each picks as v (v)}
				<span><button type="button" class={ground} class:chosen={logoTrial.icon === v} aria-pressed={logoTrial.icon === v} aria-label="{nameOf(v)} on {ground}" onclick={() => logoTrial.set(v)}><Logo pick={v} {ground} /></button>{nameOf(v)}</span>
			{/each}
		</div>
	{/each}
{/snippet}

<div class="trial" class:hidden dir="ltr" lang="en">
	{#if open}
		<div class="list">
			<p><b>Logo 12</b><button type="button" onclick={() => (open = false)} aria-label="Close">×</button></p>
			<b>The ظ of the name</b>
			<small>Its circle stops at its stroke. Press one to see it in the app.</small>
			<div class="row">
				{#each [['edge', 'A: Edge to edge'], ['front', 'B: Stroke in front']] as const as [upright, about] (upright)}<button type="button" class:chosen={logoTrial.upright === upright} aria-pressed={logoTrial.upright === upright} onclick={() => (logoTrial.upright = upright)}>{about}</button>{/each}
			</div>
			<div class="names">
				{#each ['dark', 'light'] as ground (ground)}<span class={ground}><Wordmark script="ar" size="2.6rem" look="standard" /><Wordmark script="ar" size="1.85rem" small look="standard" /></span>{/each}
			</div>
			<b>Small icon: Shadow 11, ten more ways</b>
			<small>Press a square to see it in the app.</small>
			{@render squares(STACKS)}
			<b>Small icon: playing with the shadow</b>
			{@render squares(SHADOWS)}
			<b>Small icon: the pomegranate, ten ways</b>
			{@render squares(POMEGRANATES)}
			<b>Small icon: letters from many alphabets</b>
			{@render squares(LETTERS)}
			<b>Small icon: sacks</b>
			{@render squares(SACKS)}
			<b>Small icon: drawn by hand</b>
			{@render squares(DRAWN)}
			<small>Now: {logoTrial.icon === '0' ? 'today’s two circles' : isSolid(logoTrial.icon) ? solidName(logoTrial.icon) : isIdea(logoTrial.icon) ? nameOf(logoTrial.icon) : logoTrial.icon}</small>
			<div class="places">
				{#each ['dark', 'light'] as const as ground (ground)}
					<span class="tab {ground}"><i><Logo tab {ground} /></i>eye, occhio</span>
				{/each}
				<div class="phones"><span class="phone round dark"><Logo ground="dark" /></span><span class="phone light"><Logo ground="light" /></span>{#if !isSolid(logoTrial.icon) && !isIdea(logoTrial.icon)}<span class="phone dark"><Logo mono /></span><span class="phone light"><Logo mono /></span>{/if}</div>
				<span class="link dark"><i><Logo ground="dark" /></i><em><Wordmark script="ar" size="1.7rem" small look="standard" /><Wordmark script="la" size="1.7rem" small look="standard" /></em></span>
			</div>
			<small>The browser’s tab, phone icons and the picture of a shared link</small>
			<b>Earlier: nine ideas in simple shapes</b>
			{@render squares(SHAPES)}
			<b>Earlier: the six circles in the deep colors</b>
			{#each ['dark', 'light'] as const as ground (ground)}
				<div class="grid solids">
					{#each SOLIDS as v (v)}
						<span><button type="button" class={ground} class:chosen={logoTrial.icon === v} aria-pressed={logoTrial.icon === v} aria-label="{solidName(v)} on {ground}" onclick={() => logoTrial.set(v)}><Logo pick={v} {ground} /></button>{solidName(v)}</span>
					{/each}
				</div>
			{/each}
			<b>The tip</b>
			<div class="row">
				{#each TIPS as [tip, about] (tip)}<button type="button" class:chosen={logoTrial.tip === tip} aria-pressed={logoTrial.tip === tip} onclick={() => (logoTrial.tip = tip)}>{about}</button>{/each}
			</div>
			<b>Earlier: Icon 2 as a grid</b>
			<small>A1 is Icon 2 as it was.</small>
			<div class="grid">
				<i></i><b class="two">Small circles as they were</b><b class="two">Small circles bigger</b>
				<i></i>{#each ['small overlap', 'big overlap', 'small overlap', 'big overlap'] as over, i (i)}<span>{'ABCD'[i]}<br />{over}</span>{/each}
				{#each ROWS as [row, about] (row)}
					<span class="about"><b>{row}</b> {about}</span>
					{#each ['A', 'B', 'C', 'D'] as column (column)}
						{@const v = `${column}${row}` as AnyIcon}
						<button type="button" class="dark" class:chosen={logoTrial.icon === v} aria-pressed={logoTrial.icon === v} aria-label={v} onclick={() => logoTrial.set(v)}><Logo pick={v} /></button>
					{/each}
				{/each}
			</div>
			<b>In the menu: new colors each time the app opens</b>
			<div class="row"><button type="button" onclick={next}>Next colors</button></div>
			<div class="names">
				{#each ['dark', 'light'] as ground (ground)}
					<span class={ground} style={four}><Wordmark script="ar" size="2.1rem" small /><Wordmark script="la" size="2.1rem" small /></span>
				{/each}
			</div>
			<small>They come from these 12 languages. The last 8 aren’t in the app yet, and are only a proposal.</small>
			{#each ['dark', 'light'] as ground (ground)}
				<div class="langs {ground}">{#each LANGUAGE_COLORS as l (l)}<span><i style:background="var(--l-{l})"></i>{names.of(l)}</span>{/each}</div>
			{/each}
			<b>The standard logo: these colors never change</b>
			<div class="names">
				<span class="dark"><Wordmark script="ar" size="2.1rem" small look="standard" /><Wordmark script="la" size="2.1rem" small look="standard" /></span>
				<span class="light"><Wordmark script="ar" size="2.1rem" small look="standard" /><Wordmark script="la" size="2.1rem" small look="standard" /></span>
				<span class="light"><Wordmark script="ar" size="2.1rem" small look="mono" /><Wordmark script="la" size="2.1rem" small look="mono" /></span>
			</div>
			<b>In other alphabets</b>
			<div class="names">
				{#each OTHER_ALPHABETS as other, i (i)}<span class="dark"><Wordmark {other} size="1.7rem" look="standard" /></span>{/each}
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
	.phones {
		grid-column: 1 / -1;
		display: flex;
		justify-content: space-evenly;
	}
	.langs {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.35rem 0.5rem;
		margin-top: 0.4rem;
		padding: 0.6rem 0.8rem;
		border-radius: 0.6rem;
		font-size: 12px;
	}
	.langs span {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.langs i {
		width: 16px;
		height: 16px;
		border-radius: 50%;
	}
	.phone {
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
	.grid {
		display: grid;
		grid-template-columns: 6.2rem repeat(4, 1fr);
		align-items: center;
		gap: 0.35rem;
		margin-block: 0.4rem;
		font-size: 11px;
		line-height: 1.2;
		text-align: center;
	}
	.ideas,
	.solids {
		grid-template-columns: repeat(4, 1fr);
		align-items: start;
	}
	.ideas {
		grid-template-columns: repeat(4, 1fr);
	}
	.ideas button,
	.solids button {
		padding: 0.3rem;
		margin-bottom: 0.2rem;
	}
	.two {
		grid-column: span 2;
	}
	.about {
		text-align: start;
	}
	.grid button {
		width: 100%;
		padding: 0.5rem;
		aspect-ratio: 1;
		border-radius: 0.6rem;
	}
	.chosen {
		outline: 4px solid #c2185b;
	}
	/* The app's own colours of each theme (app.css), so both show whichever theme is on. */
	.dark {
		--a: #79aefc;
		--b: #f2a865;
		--l-ar: #79aefc;
		--l-en: #f2a865;
		--l-it: #74cf98;
		--l-fa: #f290b3;
		--l-tr: #fd7245;
		--l-es: #fbe387;
		--l-ur: #cad201;
		--l-ru: #45ada0;
		--l-el: #a9d2f5;
		--l-de: #bc9378;
		--l-fr: #f166d6;
		--l-hi: #fbbec2;
		--icon-white: #ececf0;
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
		--l-tr: #ac0001;
		--l-es: #7e6d15;
		--l-ur: #4f5700;
		--l-ru: #42656c;
		--l-el: #2938a6;
		--l-de: #764b3c;
		--l-fr: #871d82;
		--l-hi: #85023d;
		--icon-white: #ffffff;
		color: #1c1b1f;
		background: #fff;
	}
</style>
