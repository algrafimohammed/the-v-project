<script lang="ts">
	import { WORDMARKS, type Script } from '#lib/wordmarks.ts';

	/** The app's name as a drawn logo (wordmarks.ts). `size` is the font size it stands for, in CSS units; every alphabet comes out equally large. */
	let { style, script, size = '1em' }: { style: keyof typeof WORDMARKS; script: Script; size?: string } = $props();
	const drawing = $derived(WORDMARKS[style][script]);
</script>

{#if drawing}
	{@const { w, up, down, parts } = drawing}
	<svg class="wordmark" viewBox="0 {-up} {w} {up + down}" style:height="calc({size} * {(up + down) / 100})" style:margin-bottom="calc({size} * {-down / 100})" aria-hidden="true" focusable="false">
		{#each parts as [paint, d], i (i)}<path class="p{paint}" {d} />{/each}
	</svg>
{/if}

<style>
	/* It stands on the text line: what goes below the line hangs under it. */
	.wordmark {
		display: inline-block;
		flex: none;
		vertical-align: baseline;
		overflow: visible;
	}
	.pt {
		fill: currentColor;
	}
	.p1 {
		fill: var(--a);
	}
	.p2 {
		fill: var(--b);
	}
	/* One colour: whatever stands around it sets data-one. Two colours meeting become two strengths of it. */
	:global([data-one]) .p1,
	:global([data-one]) .p2 {
		fill: currentColor;
	}
	:global([data-one]) .p1 ~ .p2,
	:global([data-one]) .p2:has(~ .p1) {
		opacity: 0.55;
	}
</style>
