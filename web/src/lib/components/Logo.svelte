<script lang="ts">
	import { inApp } from '#lib/logo-colors.ts';
	import { ICONS, paintOf } from '#lib/logo-icons.ts';
	import { logoTrial, type AnyIcon } from '#lib/logo-trial.svelte.ts';

	/** The small icon, as large as what it stands in. `pick` shows one of the trial's icons whatever is chosen. */
	let { pick }: { pick?: AnyIcon } = $props();
	const shown = $derived(pick ?? logoTrial.icon);
</script>

<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	{#if shown === '0'}
		<circle cx="12" cy="16" r="9" style:fill="var(--a)" opacity=".85" /><circle cx="20" cy="16" r="9" style:fill="var(--b)" opacity=".85" />
	{:else}
		{#each ICONS[shown].parts as [paint, d], i (i)}
			{@const { color, opacity } = paintOf(paint, logoTrial.colors)}
			<path {d} style:fill={inApp(color)} {opacity} />
		{/each}
	{/if}
</svg>

<style>
	.logo {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
