<script lang="ts">
	import { LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { ICONS } from '#lib/logo-icons.ts';
	import { logoTrial, type AnyIcon } from '#lib/logo-trial.svelte.ts';

	/** The small icon, as large as what it stands in: in the standard logo's fixed colours, or in one colour. */
	let { mono = false, pick }: { mono?: boolean; pick?: AnyIcon } = $props();
	const icon = $derived(pick ?? logoTrial.icon);
</script>

<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	{#if icon === '0'}
		<circle cx="12" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--a)'} opacity=".85" /><circle cx="20" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--b)'} opacity=".85" />
	{:else if mono}
		<path d={ICONS[icon].mono} />
	{:else}
		{#each ICONS[icon].parts as [paint, d], i (i)}<path {d} style:fill={paint === 'ink' ? undefined : typeof paint === 'number' ? `var(--l-${LOGO_STANDARD[paint]})` : 'var(--icon-white)'} />{/each}
	{/if}
</svg>

<style>
	/* TRIAL ONLY: ICON_WHITE (logo-icons.ts), for each theme. */
	:global(:root) {
		--icon-white: #ececf0;
	}
	:global(:root[data-theme='light']) {
		--icon-white: #ffffff;
	}
	.logo {
		display: block;
		width: 100%;
		height: 100%;
		fill: currentColor;
	}
</style>
