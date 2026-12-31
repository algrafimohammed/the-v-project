<script lang="ts">
	import { LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { ICONS } from '#lib/logo-icons.ts';
	import { PEAKS } from '#lib/logo-peaks.ts';
	import { isPeak, logoTrial, type AnyIcon } from '#lib/logo-trial.svelte.ts';

	/** The small icon, as large as what it stands in: in the standard logo's fixed colours, or in one colour. `tab`: as the browser's tab shows it. */
	let { mono = false, tab = false, pick }: { mono?: boolean; tab?: boolean; pick?: AnyIcon } = $props();
	const icon = $derived(pick ?? logoTrial.icon);
</script>

<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	{#if icon === '0'}
		<circle cx="12" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--a)'} opacity=".85" /><circle cx="20" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--b)'} opacity=".85" />
	{:else if isPeak(icon)}
		{#if mono}<path d={PEAKS[icon].mono} />{:else}{#each (tab && PEAKS[icon].tiny) || PEAKS[icon].parts as [dark, light, d], i (i)}<path {d} class="part" style:--dark={dark} style:--light={light} />{/each}{/if}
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
	.part {
		fill: var(--dark);
	}
	:global(:root[data-theme='light']) .part,
	:global(.trial .light) .logo .part {
		fill: var(--light);
	}
	:global(.trial .dark) .logo .part {
		fill: var(--dark);
	}
	.logo {
		display: block;
		width: 100%;
		height: 100%;
		fill: currentColor;
	}
</style>
