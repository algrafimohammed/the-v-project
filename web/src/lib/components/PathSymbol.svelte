<script lang="ts">
	/** The symbol for etymologies that show only the way to their own word: two circles in a line, and the branch off the first crossed out. */
	let { size = 20 }: { size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
	<circle cx="4.400" cy="19.200" r="3" /><path d="M7.400 19.200h9.200" /><circle cx="19.600" cy="19.200" r="3" />
	<path d="M6.200 15.700L7.700 13.100M12.600 4.600L14.200 1.800" stroke-width="1.900" /><path d="M7.900 6.700l4.400 4.400M12.300 6.700l-4.400 4.400" stroke-width="2.200" />
</svg>
