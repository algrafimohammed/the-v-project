<script lang="ts">
	import { choices } from '#lib/choices.svelte.ts';
	/** The symbol for etymologies that show only the way to their own word. */
	let { size = 18 }: { size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	{#if choices.path === 'A'}
		<circle cx="4.200" cy="12" r="2.500" fill="currentColor" stroke="none" /><path d="M6.300 10.900l8.900-4.100" stroke-width="2.600" /><circle cx="18.400" cy="5.600" r="3.300" /><path d="M6.500 13.300l5.200 2.500" /><path d="M15.300 15.300l5.200 5.200M20.500 15.300l-5.200 5.200" stroke-width="2.200" />
	{:else if choices.path === 'B'}
		<circle cx="4.500" cy="19" r="2.500" fill="currentColor" stroke="none" /><path d="M7 19h7.500a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h5" stroke-width="2.200" /><circle cx="18" cy="5" r="3.300" />
	{:else}
		<circle cx="4.500" cy="12" r="2.300" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="2.300" fill="currentColor" stroke="none" /><circle cx="19.500" cy="12" r="2.300" fill="currentColor" stroke="none" />
		<path d="M6.500 12h11" /><path d="M12 9.500L16 5M12 14.500l4 4.500" stroke-width="1.500" stroke-dasharray="1.600 2" />
	{/if}
</svg>
