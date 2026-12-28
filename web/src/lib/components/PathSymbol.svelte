<script lang="ts">
	/** The symbol for etymologies that show only the way to their own word: two circles in a line, and the branch off the first crossed out. */
	let { size = 20 }: { size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false">
	<circle cx="4.6" cy="17.6" r="3.2" /><path d="M7.8 17.6h8.4" /><circle cx="19.4" cy="17.6" r="3.2" />
	<path d="M6.5 15L15.8 2.4" stroke-width="1.7" /><path d="M7.7 6.100l7.2 5.2" stroke-width="2.3" />
</svg>
