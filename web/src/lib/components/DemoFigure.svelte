<script lang="ts">
	import { fill, num, type Locale } from '#lib/i18n.ts';
	import { DEMO } from '#lib/i18n-demo.ts';
	import DemoBoard, { type DemoPart, type DemoWord } from './DemoBoard.svelte';

	/** A small working canvas with numbers on its parts, and what each number is beside it. A number, on either, lights its part. */
	let { locale, start, parts, names, label, zoom = false, stop = false, height = 330 }: { locale: Locale; start: DemoWord[]; parts: DemoPart[]; names: [string, string][]; label: string; zoom?: boolean; /** The names are sentences of their own. */ stop?: boolean; height?: number } = $props();
	const d = $derived(DEMO[locale]);
	// svelte-ignore state_referenced_locally
	let words = $state(start);
	let board: DemoBoard | undefined = $state();
	let changed = $state(false);
	function again() {
		words = start;
		changed = false;
		board?.reset();
	}
</script>

<div class="figure">
	<div>
		<DemoBoard bind:this={board} {locale} bind:words {label} {parts} partNames={names.map(([n]) => n)} {zoom} {height} onact={(what) => what !== 'press' && what !== 'pick' && (changed = true)} />
		<p class="under"><span>{d.press}</span><button type="button" class="btn" disabled={!changed} onclick={again}>{d.again}</button></p>
	</div>
	<ol class="parts still">
		{#each names as [name, text], i (i)}
			<li><button type="button" class="no" aria-label={fill(d.number, { n: num(locale, i + 1), a: name })} onclick={() => board?.light(i)}>{num(locale, i + 1)}</button><span><strong>{name}{stop ? '.' : ''}</strong> {text}</span></li>
		{/each}
	</ol>
</div>

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
	.figure {
		display: grid;
		grid-template-columns: minmax(0, 31rem) minmax(15rem, 1fr);
		gap: 1rem 1.6rem;
		align-items: start;
	}
	.under {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin: 0.45rem 0 0;
		color: var(--muted);
		font-size: 0.92rem;
	}
	.under .btn:disabled {
		visibility: hidden;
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
		line-height: 1.45;
	}
	.no {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		font: inherit;
		font-size: 0.88rem;
		font-weight: 700;
		cursor: pointer;
	}
	.no::after {
		content: '';
		position: absolute;
		inset: -0.45rem;
	}
	.no:hover {
		filter: brightness(1.15);
	}
	@media (max-width: 820px) {
		.figure {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
