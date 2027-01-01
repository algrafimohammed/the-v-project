<script lang="ts">
	import { LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { ICONS } from '#lib/logo-icons.ts';
	import { IDEA_COLORS, IDEAS } from '#lib/logo-ideas.ts';
	import { solidFile, solidTab, type Ground } from '#lib/logo-solids.ts';
	import { isIdea, isSolid, logoTrial, type AnyIcon } from '#lib/logo-trial.svelte.ts';
	import { look } from '#lib/look.svelte.ts';

	/** The small icon, as large as what it stands in: in the standard logo's fixed colours, or in one colour. `tab`: as the browser's tab shows it. */
	let { mono = false, tab = false, pick, ground = look.dark ? 'dark' : 'light' }: { mono?: boolean; tab?: boolean; pick?: AnyIcon; ground?: Ground } = $props();
	const icon = $derived(pick ?? logoTrial.icon);
</script>

{#if isSolid(icon)}
	<img class="logo" src={(tab ? solidTab : solidFile)(icon, ground, logoTrial.tip)} alt="" draggable="false" />
{:else if isIdea(icon)}
	<svg class="logo" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
		{#each IDEAS[icon].parts as [paint, d, width, fill], i (i)}
			{@const color = IDEA_COLORS[ground][paint]}
			<path {d} fill={width && !fill ? 'none' : color} stroke={width ? color : undefined} stroke-width={width} stroke-linecap="round" stroke-linejoin="round" />
		{/each}
	</svg>
{:else}
<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
	{#if icon === '0'}
		<circle cx="12" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--a)'} opacity=".85" /><circle cx="20" cy="16" r="9" style:fill={mono ? 'currentColor' : 'var(--b)'} opacity=".85" />
	{:else if mono}
		<path d={ICONS[icon].mono} />
	{:else}
		{#each ICONS[icon].parts as [paint, d], i (i)}<path {d} style:fill={paint === 'ink' ? undefined : typeof paint === 'number' ? `var(--l-${LOGO_STANDARD[paint]})` : 'var(--icon-white)'} />{/each}
	{/if}
</svg>
{/if}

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
