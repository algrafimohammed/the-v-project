<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { choices } from '#lib/choices.svelte.ts';
	import { CONTACT_EMAIL } from '#lib/contact.ts';
	import { num, t, type Locale } from '#lib/i18n.ts';
	import { aboutSections } from '#lib/i18n-about.ts';
	import { CONTRIBUTE } from '#lib/i18n-contribute.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import { MANUAL } from '#lib/i18n-manual.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import { fourWords } from '#lib/pics.ts';
	import type { Manifest } from '#lib/types.ts';

	const base = siteBase();

	/** What the app is, where its words come from and how to reach its maker: a tab of the settings, and a page of its own. */
	let {
		locale,
		manifest,
		inWindow = false,
		onleave
	}: { locale: Locale; /** The numbers show once it is read. */ manifest: Manifest | null; inWindow?: boolean; /** A link of it was followed: the window it is in closes. */ onleave?: () => void } = $props();
	const m = $derived(t(locale));
	const x = $derived(LOOKS_TEXT[locale]);
	const counts = $derived(manifest?.counts);
	const rtl = $derived(locale === 'ar' || locale === 'fa');
	const sections = $derived(aboutSections(locale, counts));
	/** The window can be open over the page: their parts need names of their own. */
	const pre = $derived(inWindow ? 'w-' : '');
	const H = $derived(inWindow ? 'h2' : 'h1');
	const H2 = $derived(inWindow ? 'h3' : 'h2');
	/** The question whose answer shows, in the look with questions. */
	let q = $state(0);
	let copied = $state(false);
	async function copy() {
		try {
			await navigator.clipboard.writeText(CONTACT_EMAIL);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* the address is there to select */
		}
	}
	type Icon = 'pen' | 'list' | 'book' | 'tree' | 'scale' | 'mail' | 'check' | 'screen' | 'copy';
	const links = $derived<{ href: string; name: string; text: string; icon: Icon }[]>([
		{ href: 'help', name: x.help, text: x.helpText, icon: 'book' },
		{ href: 'contribute', name: x.contribute, text: CONTRIBUTE[locale].linkText, icon: 'pen' },
		{ href: 'words', name: x.allWords, text: x.allWordsText, icon: 'list' }
	]);
	const small = $derived<{ href: string; name: string }[]>([
		{ href: 'etymology', name: m.explainTitle },
		{ href: 'credits', name: m.creditsLink }
	]);
	const goal = $derived(MANUAL[locale].goal.replace(/^[^:]+: ?/, ''));
	const facts = $derived<[number, string][]>(counts ? [[counts.entries, x.factWords], [counts.concepts, x.factMeanings], [counts.links, x.factLinks]] : []);
</script>

{#snippet icon(k: Icon, size = 24)}
	<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
		{#if k === 'pen'}<path d="M4 20h4L19 9l-4-4L4 16v4zM13.500 6.500l4 4" />
		{:else if k === 'list'}<path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />
		{:else if k === 'book'}<path d="M12 6.200C10 4.600 6.800 4 3 4.300v14c3.800-.3 7 .3 9 1.900 2-1.600 5.200-2.200 9-1.900v-14c-3.800-.3-7 .3-9 1.900zM12 6.200v14" />
		{:else if k === 'mail'}<rect x="3" y="5.500" width="18" height="13" rx="2" /><path d="M3.500 7l8.500 6 8.500-6" />
		{:else if k === 'check'}<circle cx="8.500" cy="9.500" r="5.500" /><circle cx="15.500" cy="9.500" r="5.500" /><path d="M8.500 19.500l2.500 2.500 5-5" />
		{:else if k === 'screen'}<rect x="3" y="4" width="18" height="13" rx="2" /><path d="M9 21h6M12 17v4" /><circle cx="12" cy="10.500" r="3" />
		{:else if k === 'copy'}<rect x="8.500" y="8.500" width="11" height="11" rx="2" /><path d="M5 15.500V6a1.500 1.500 0 0 1 1.500-1.500H16" />{/if}
	</svg>
{/snippet}

{#snippet big(l: (typeof links)[number])}
	<a class="big" href="{base}/{locale}/{l.href}/" onclick={onleave}><span class="bi">{@render icon(l.icon)}</span><span><b>{l.name}</b><small>{l.text}</small></span></a>
{/snippet}

{#snippet contact()}
	<section class="contact" aria-labelledby="{pre}contact">
		<span class="bi">{@render icon('mail')}</span>
		<div>
			<svelte:element this={H2} id="{pre}contact" class="ct">{m.contactTitle}</svelte:element>
			<p>{m.contactText}</p>
			<a href="mailto:{CONTACT_EMAIL}" dir="ltr">{CONTACT_EMAIL}</a>
		</div>
		<button type="button" class="copy" onclick={copy} aria-label={x.copyEmail} title={x.copyEmail}>{@render icon('copy', 20)}<span role="status">{copied ? x.copied : ''}</span></button>
	</section>
{/snippet}

{#snippet foot()}
	<p class="smalls acts">{#each small as l (l.href)}<a class="pillb" href="{base}/{locale}/{l.href}/" onclick={onleave}>{l.name}</a>{/each}</p>
	<p class="fine muted">© 2026 {rtl ? NAME_AR : NAME_LATIN} · {m.licenseSmall}{#if manifest} · {m.dataVersion}: <code dir="ltr">{manifest.data_version}</code>{/if}</p>
{/snippet}

{#snippet fold(from: number)}
	<div class="folds">
		{#each sections.slice(from) as s (s.id)}
			<details id="{pre}{s.id}">
				<summary>{s.title}</summary>
				{#each s.body as p, i (i)}<p>{p}</p>{/each}
			</details>
		{/each}
	</div>
{/snippet}

<div class="about" data-look={choices.about} class:inWindow>
	{#if choices.about === 'A'}
		<div class="hero">
			<div>
				<svelte:element this={H} class="title">{m.aboutTitle}</svelte:element>
				<p class="goal">{sections[0].body[0]}</p>
				<div class="bigs">{#each links as l (l.href)}{@render big(l)}{/each}</div>
			</div>
			<div class="four" aria-hidden="true">{@html fourWords(x.shared)}</div>
		</div>
		<svelte:element this={H2} class="h">{x.from}</svelte:element>
		<ol class="flow still">
			{#each x.flow as [name, text], i (i)}
				<li><span class="ring r{i}">{@render icon((['book', 'check', 'screen'] as const)[i], 30)}</span><b>{name}</b><small>{text}</small></li>
			{/each}
		</ol>
		{@render contact()}
		{@render fold(1)}
		{@render foot()}
	{:else if choices.about === 'B'}
		<svelte:element this={H} class="title">{m.aboutTitle}</svelte:element>
		<div class="qa">
			{#each sections as s, i (s.id)}
				<svelte:element this={H2} class="qh"
					><button type="button" class:on={q === i} aria-expanded={q === i} aria-controls="{pre}ans-{i}" onclick={() => (q = q === i ? -1 : i)}
						>{x.asks[i]}<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></button
					></svelte:element
				>
				<div class="ans" id="{pre}ans-{i}" hidden={q !== i}>
					{#if i === 0}<div class="four" aria-hidden="true">{@html fourWords(x.shared)}</div>{/if}
					<div>{#each s.body as p, j (j)}<p>{p}</p>{/each}</div>
				</div>
			{/each}
		</div>
		<div class="bigs three">{#each links as l (l.href)}{@render big(l)}{/each}</div>
		{@render contact()}
		{@render foot()}
	{:else}
		<div class="mid">
			<svg class="mk" viewBox="0 0 32 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="var(--a)" opacity=".85" /><circle cx="20" cy="12" r="9" fill="var(--b)" opacity=".85" /></svg>
			<svelte:element this={H} class="title">{m.aboutTitle}</svelte:element>
			<p class="goal">{goal[0].toUpperCase() + goal.slice(1)}</p>
			<dl class="facts still">
				{#each facts as [n, name], i (name)}<div class="r{i}"><dd>{num(locale, n)}</dd><dt>{name}</dt></div>{/each}
			</dl>
		</div>
		<div class="bigs three">{#each links as l (l.href)}{@render big(l)}{/each}</div>
		{@render contact()}
		{@render fold(0)}
		{@render foot()}
	{/if}
</div>

<style>
	:global([dir='rtl'] .steady) .title,
	:global([dir='rtl'] .steady) .h,
	:global([dir='rtl'] .steady) .qh {
		max-width: none;
	}
	.about {
		max-width: 60rem;
		margin-inline: auto;
	}
	.title {
		margin: 0 0 0.4rem;
		font-size: 2rem;
	}
	.inWindow .title {
		font-size: 1.6rem;
	}
	.goal {
		font-size: 1.08rem;
		line-height: 1.6;
	}
	.h {
		margin: 1.6rem 0 0.8rem;
		font-size: 1.15rem;
	}
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		gap: 1.5rem;
		align-items: center;
	}
	.four :global(svg) {
		display: block;
		width: 100%;
		max-width: 26rem;
		margin-inline: auto;
	}
	.bigs {
		display: grid;
		gap: 0.6rem;
	}
	.bigs.three {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		margin-block: 1.2rem;
	}
	.big {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		padding: 0.6rem 0.8rem;
		border-radius: 1rem;
		background: var(--surface-2);
		color: var(--text);
		text-decoration: none;
		transition: background 0.15s, box-shadow 0.15s;
	}
	.big:hover {
		background: var(--chip-bg);
		box-shadow: inset 0 0 0 2px var(--accent);
	}
	.big b,
	.big small {
		display: block;
		line-height: 1.4;
	}
	.big small {
		color: var(--muted);
		font-size: 0.84rem;
	}
	.bi {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: color-mix(in srgb, var(--accent) 18%, transparent);
		color: var(--accent);
	}
	.flow {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
		text-align: center;
	}
	.flow li {
		position: relative;
	}
	/* The way from one step to the next. */
	.flow li + li::before {
		content: '';
		position: absolute;
		top: 2.2rem;
		right: calc(50% + 2.9rem);
		width: calc(100% - 4.8rem);
		border-block-start: 2px dashed var(--border);
	}
	.ring {
		--c: var(--a);
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		margin: 0 auto 0.5rem;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 14%, transparent);
	}
	.r1 {
		--c: var(--both);
	}
	.r2 {
		--c: var(--l-it);
	}
	.flow b,
	.flow small {
		display: block;
		line-height: 1.4;
	}
	.flow small {
		color: var(--muted);
		font-size: 0.86rem;
	}
	.contact {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin-block: 1.4rem 1rem;
		padding: 0.8rem;
		border-radius: 1rem;
		background: color-mix(in srgb, var(--accent) 9%, transparent);
	}
	.contact p {
		margin: 0;
		color: var(--muted);
		font-size: 0.9rem;
	}
	.contact div {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.ct {
		margin: 0;
		font-size: 1rem;
	}
	.copy {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-width: 44px;
		height: 44px;
		margin-inline-start: auto;
		padding-inline: 0.6rem;
		border: 0;
		border-radius: 999px;
		background: transparent;
		cursor: pointer;
	}
	.copy:hover {
		background: var(--chip-bg);
	}
	.folds {
		display: grid;
		gap: 0.15rem;
	}
	.folds summary {
		display: flex;
		color: var(--text);
		font-weight: 600;
		text-decoration: none;
	}
	.folds summary::before {
		content: '';
		width: 0.5rem;
		height: 0.5rem;
		margin-inline: 0.2rem 0.75rem;
		border: solid var(--accent);
		border-width: 0 2.5px 2.5px 0;
		rotate: -45deg;
		transition: rotate 0.15s;
	}
	.folds summary:dir(rtl)::before {
		rotate: 135deg;
	}
	.folds details[open] summary::before {
		rotate: 45deg;
	}
	.smalls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		max-width: none;
		margin-block: 1rem 0.6rem;
	}
	.pillb {
		display: inline-flex;
		align-items: center;
		min-height: 40px;
		padding-inline: 1rem;
		border: 1.5px solid var(--border);
		border-radius: 999px;
		color: var(--text);
		font-size: 0.92rem;
		text-decoration: none;
	}
	.pillb:hover {
		border-color: var(--accent);
		background: var(--chip-bg);
	}
	.fine {
		font-size: 0.8rem;
	}
	/* Questions */
	.qa {
		margin-block-start: 0.8rem;
	}
	.qh {
		margin: 0;
		font-size: 1.08rem;
	}
	.qh button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		width: 100%;
		min-height: 56px;
		padding: 0.5rem 0.3rem;
		border: 0;
		border-block-end: 1px solid var(--hairline);
		background: none;
		font-weight: 650;
		text-align: start;
		cursor: pointer;
	}
	.qh button:hover,
	.qh button.on {
		color: var(--accent);
	}
	.qh svg {
		flex: none;
		transition: rotate 0.18s;
	}
	.qh .on svg {
		rotate: 180deg;
	}
	.ans:not([hidden]) {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		padding: 0.9rem 0.3rem 0.4rem;
	}
	.ans .four {
		flex: 0 0 15rem;
	}
	/* One screen */
	.mid {
		display: grid;
		justify-items: center;
		text-align: center;
	}
	.mk {
		width: 6.5rem;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		margin: 0.2rem 0;
	}
	.facts > div {
		--c: var(--a);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 9.5rem;
		height: 9.5rem;
		margin-inline: -0.6rem;
		padding: 0.8rem;
		border: 2px solid var(--c);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 15%, transparent);
	}
	.facts .r1 {
		--c: var(--both);
	}
	.facts .r2 {
		--c: var(--l-it);
	}
	.facts dd {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 750;
		line-height: 1.3;
	}
	.facts dt {
		color: var(--muted);
		max-width: 5.4rem;
		font-size: 0.82rem;
		line-height: 1.3;
		text-align: center;
	}
	@media (max-width: 720px) {
		.hero,
		.bigs.three {
			grid-template-columns: minmax(0, 1fr);
		}
		.hero .four {
			order: -1;
		}
		.four :global(svg) {
			max-width: 17rem;
		}
		.flow {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.9rem;
			text-align: start;
		}
		.flow li {
			display: grid;
			grid-template-columns: 4rem minmax(0, 1fr);
			column-gap: 0.9rem;
			align-items: center;
		}
		.ring {
			grid-row: 1 / 3;
			width: 3.8rem;
			height: 3.8rem;
			margin: 0;
		}
		.flow b {
			align-self: end;
		}
		.flow small {
			align-self: start;
		}
		.flow li + li::before {
			top: -0.9rem;
			inset-inline: 1.85rem auto;
			right: auto;
			width: 0;
			height: 0.9rem;
			border-block-start: 0;
			border-inline-start: 2px dashed var(--border);
		}
		.ans:not([hidden]) {
			flex-direction: column;
		}
		.ans .four {
			flex: none;
		}
		.contact {
			gap: 0.6rem;
		}
		.contact a {
			font-size: 0.8rem;
			white-space: nowrap;
		}
		.facts > div {
			width: 7.2rem;
			height: 7.2rem;
			margin-inline: -0.5rem;
			padding: 0.4rem;
		}
		.facts dd {
			font-size: 1rem;
		}
		.facts dt {
			font-size: 0.72rem;
		}
	}
</style>
