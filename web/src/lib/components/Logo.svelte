<script lang="ts">
	import { LOGO, LOGO_COLORS } from '#lib/logo.ts';

	/** The small icon (logo.ts) in the closed menu, as large as what it stands in. */
	const { light, dark } = LOGO_COLORS.small;
</script>

<svg class="logo" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
	{#each LOGO.small as [paint, d] (paint)}<path {d} style:--light={light[paint]} style:--dark={dark[paint]} />{/each}
</svg>

<style>
	.logo {
		display: block;
		width: 100%;
		height: 100%;
	}
	path {
		fill: var(--dark);
	}
	:global(:root[data-theme='light']) path {
		fill: var(--light);
	}
</style>
