<script lang="ts">
	import { LOGOS, logoTrial, type SymbolPick } from '#lib/logo-trial.svelte.ts';

	/** The app's symbol, as large as what it stands in. `pick` shows one of the trial's logos whatever is chosen. */
	let { pick }: { pick?: SymbolPick } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags (fixed drawings from logo-trial.svelte.ts) -->
<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">{@html LOGOS[pick ?? logoTrial.symbol].art}</svg>

<style>
	.logo {
		--logo-1: var(--a);
		--logo-2: var(--b);
		display: block;
		width: 100%;
		height: 100%;
	}
	/* One colour: whatever stands around it sets data-one. */
	:global([data-one]) .logo {
		--logo-1: currentColor;
		--logo-2: currentColor;
	}
</style>
