<script lang="ts">
	import { LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { ICONS } from '#lib/logo-icons.ts';
	import { logoTrial } from '#lib/logo-trial.svelte.ts';

	/** The small icon, as large as what it stands in: in the standard logo's fixed colours, or in one colour. */
	let { mono = false }: { mono?: boolean } = $props();
</script>

<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	{#if logoTrial.icon === '0'}
		<circle cx="12" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--a)'} opacity=".85" /><circle cx="20" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--b)'} opacity=".85" />
	{:else if mono}
		<path d={ICONS[logoTrial.icon].mono} />
	{:else}
		{#each ICONS[logoTrial.icon].parts as [paint, d], i (i)}<path {d} style:fill={paint === 'ink' ? undefined : `var(--l-${LOGO_STANDARD[paint]})`} />{/each}
	{/if}
</svg>

<style>
	.logo {
		display: block;
		width: 100%;
		height: 100%;
		fill: currentColor;
	}
</style>
