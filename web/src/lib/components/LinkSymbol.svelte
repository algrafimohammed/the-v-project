<script lang="ts">
	import { choices } from '#lib/choices.svelte.ts';
	/** The symbol for linking things so that they move and resize together. */
	let { size = 20, w = 2 }: { size?: number; w?: number } = $props();
</script>

<svg class="c-ic" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	{#if choices.link === 'A'}
		<circle cx="6.5" cy="17.5" r="4" /><circle cx="17.5" cy="6.5" r="4" /><path d="M9.7 14.3l4.600-4.600" stroke-width="3.2" />
	{:else if choices.link === 'B'}
		<rect x="1.500" y="4.500" width="21" height="15" rx="4" stroke-dasharray="2.600 2.600" stroke-linecap="butt" stroke-width="1.7" /><circle cx="8.200" cy="12" r="2.900" /><circle cx="15.800" cy="12" r="2.900" />
	{:else if choices.link === 'C'}
		<path d="M4.500 3.500V12a7.500 7.500 0 0 0 15 0V3.500h-5V12a2.500 2.500 0 0 1-5 0V3.500zM4.500 8h5M14.500 8h5" />
	{:else}
		<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
	{/if}
</svg>
