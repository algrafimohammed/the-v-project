<script lang="ts">
	import { inApp } from '#lib/logo-colors.ts';
	import { logoTrial } from '#lib/logo-trial.svelte.ts';
	import { WORDMARK, type Drawing, type Script } from '#lib/wordmarks.ts';

	/**
	 * The app's name as its logo (wordmarks.ts), in the colours of logo-colors.ts. `size` is the font size it stands
	 * for, in CSS units; every alphabet comes out equally large. `small` is the more open drawing, for a menu.
	 */
	let { script = 'la', size = '1em', small = false, other }: { script?: Script; size?: string; small?: boolean; other?: Drawing } = $props();
	const drawing = $derived(other ?? WORDMARK[small ? 'small' : 'large'][script]);
	const order = $derived(logoTrial.colors[script]);
</script>

<svg
	class="wordmark"
	viewBox="0 {-drawing.up} {drawing.w} {drawing.up + drawing.down}"
	style:height="calc({size} * {(drawing.up + drawing.down) / 100})"
	style:margin-bottom="calc({size} * {-drawing.down / 100})"
	aria-hidden="true"
	focusable="false"
>
	<path d={drawing.ink} />
	{#each drawing.circles as [cx, cy, r], i (i)}<circle {cx} {cy} {r} style:fill={inApp(order[i % order.length])} />{/each}
</svg>

<style>
	/* It stands on the text line: what goes below the line hangs under it. */
	.wordmark {
		display: inline-block;
		flex: none;
		vertical-align: baseline;
		overflow: visible;
		fill: currentColor;
	}
</style>
