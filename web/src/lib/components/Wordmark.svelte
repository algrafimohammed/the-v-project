<script lang="ts">
	import { WORDMARKS, type Script } from '#lib/wordmarks.ts';

	/** The app's name as a drawn logo (wordmarks.ts). `size` is the font size it stands for, in CSS units; every alphabet comes out equally large. */
	let { style, script, size = '1em' }: { style: keyof typeof WORDMARKS; script: Script; size?: string } = $props();
	const drawing = $derived(WORDMARKS[style][script]);
</script>

<svg
	class="wordmark"
	viewBox="0 {-drawing.up} {drawing.w} {drawing.up + drawing.down}"
	style:height="calc({size} * {(drawing.up + drawing.down) / 100})"
	style:margin-bottom="calc({size} * {-drawing.down / 100})"
	aria-hidden="true"
	focusable="false"
>
	{#each drawing.parts as [paint, d], i (i)}<path class="p{paint}" {d} />{/each}
</svg>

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
	/* The languages' colours, as on the canvas, so they follow the theme and the colours chosen in the settings. */
	.p1,
	.p1s {
		fill: var(--l-ar);
	}
	.p2,
	.p2s {
		fill: var(--l-en);
	}
	.p3,
	.p3s {
		fill: var(--l-it);
	}
	.p4,
	.p4s {
		fill: var(--l-fa);
	}
	/* The inside of a circle: seen through, so two that overlap show their shared part. */
	.p1s,
	.p2s,
	.p3s,
	.p4s {
		fill-opacity: 0.3;
	}
	/* One colour: whatever stands around it sets data-one. */
	:global([data-one]) path {
		fill: currentColor;
	}
</style>
