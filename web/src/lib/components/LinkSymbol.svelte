<script lang="ts">
	/** The symbol for linking things so that they move and resize together. */
	let { size = 20, w = 2 }: { size?: number; w?: number } = $props();
</script>

<svg class="c-ic" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
</svg>
