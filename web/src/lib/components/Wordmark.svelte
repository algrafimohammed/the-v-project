<script lang="ts">
	import { CIRCLE_ORDER, LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { WORDMARK, type Script } from '#lib/wordmarks.ts';

	/**
	 * The app's name as its logo (wordmarks.ts), in the more open drawing made for a menu. Its circles have the colours
	 * of this visit, or the standard logo's where none were chosen. `size` is the font size it stands for, in CSS units;
	 * both scripts come out equally large.
	 */
	type Props = { script?: Script; size?: string };
	let { script = 'la', size = '1em' }: Props = $props();
	const drawing = $derived(WORDMARK.small[script]);
	const fill = (circle: number) => {
		const place = CIRCLE_ORDER[script][circle];
		return `var(--logo-${place}, var(--l-${LOGO_STANDARD[place]}))`;
	};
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
	{#each drawing.circles as [cx, cy, r], i (i)}<circle {cx} {cy} {r} style:fill={fill(i)} />{/each}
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
