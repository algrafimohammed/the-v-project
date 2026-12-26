<script lang="ts">
	import { onMount } from 'svelte';
	import { fill, LOCALE_DIR, type Locale } from '#lib/i18n.ts';
	import { MIC_TEXT } from '#lib/i18n-mic.ts';
	import { BROWSERS, BROWSER_NAME, here, micGuide, SYSTEMS, SYSTEM_NAME, type Browser, type StepKey, type System } from '#lib/mic.ts';

	/**
	 * How to make speaking into a search box work: the steps for this browser on this device, both
	 * guessed from what the browser says and both changeable. Nothing here is sent or kept.
	 */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(MIC_TEXT[locale]);
	const dir = $derived(LOCALE_DIR[locale]);
	const uid = $props.id();
	let browser = $state<Browser>('chrome');
	let system = $state<System>('windows');
	onMount(() => {
		({ browser, system } = here());
	});
	const guide = $derived(micGuide(browser, system));
	const nameOf = (b: Browser) => (b === 'other' ? m.otherBrowser : BROWSER_NAME[b]);
	/** A step's text cut at its menu names, which stay in English. */
	const parts = (k: StepKey) => m.steps[k].split(/\[\[(.+?)\]\]/);
</script>

{#snippet list(keys: StepKey[], ordered: boolean)}
	<svelte:element this={ordered ? 'ol' : 'ul'}>
		{#each keys as k (k)}
			<li>{#each parts(k) as p, i (i)}{#if i % 2}<bdi class="path" lang="en" dir="ltr">{p}</bdi>{:else}{p}{/if}{/each}</li>
		{/each}
	</svelte:element>
{/snippet}

<section class="mic-help" {dir} aria-label={m.title}>
	<div class="pick">
		<label>
			<span>{m.browser}</span>
			<select bind:value={browser} id="{uid}-b">
				{#each BROWSERS as b (b)}<option value={b}>{nameOf(b)}</option>{/each}
			</select>
		</label>
		<label>
			<span>{m.system}</span>
			<select bind:value={system} id="{uid}-s">
				{#each SYSTEMS as s (s)}<option value={s}>{s === 'linux' ? m.otherLinux : SYSTEM_NAME[s]}</option>{/each}
			</select>
		</label>
	</div>
	<p class="small">{m.guessed}</p>
	<p class="verdict" role="status">{fill(m.verdict[guide.verdict], { b: nameOf(browser) })}</p>
	{#if guide.allow.length}
		<p class="head">{m.allow}</p>
		{@render list(guide.allow, true)}
	{/if}
	{#if guide.other.length}
		<p class="head">{m.other}</p>
		{@render list(guide.other, false)}
	{/if}
	{#if locale !== 'en'}<p class="small">{m.names}</p>{/if}
</section>

<style>
	.mic-help {
		font-size: 0.88rem;
		line-height: 1.5;
	}
	.pick {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}
	label {
		display: grid;
		gap: 0.15rem;
		font-size: 0.8rem;
		color: var(--muted);
	}
	select {
		width: 100%;
		min-height: 36px;
		padding: 0 0.4rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 0.88rem;
	}
	select:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	p {
		margin: 0.5rem 0 0;
	}
	.small {
		margin-top: 0.3rem;
		color: var(--muted);
		font-size: 0.78rem;
	}
	.head {
		font-weight: 650;
	}
	ol,
	ul {
		margin: 0.15rem 0 0;
		padding-inline-start: 1.2rem;
	}
	li + li {
		margin-top: 0.3rem;
	}
	.path {
		font-weight: 650;
	}
</style>
