<script lang="ts">
	import { CIRCLE_ORDER, LOGO_STANDARD } from '#lib/logo-colors.ts';
	import { logoTrial } from '#lib/logo-trial.svelte.ts';
	import { WORDMARK, type Drawing, type Script } from '#lib/wordmarks.ts';

	/**
	 * The app's name as its logo (wordmarks.ts). Its circles have the colours of this visit; `look` makes it the
	 * standard logo, with the fixed ones, or one colour throughout. `size` is the font size it stands for, in CSS
	 * units; every alphabet comes out equally large. `small` is the more open drawing, for a menu.
	 */
	type Props = { script?: Script; size?: string; small?: boolean; look?: 'visit' | 'standard' | 'mono'; other?: Drawing };
	let { script = 'la', size = '1em', small = false, look = 'visit', other }: Props = $props();
	const drawing = $derived(other ?? WORDMARK[small ? 'small' : 'large'][script]);
	const order = $derived(CIRCLE_ORDER[script]);
	function fill(circle: number) {
		const place = order[circle % order.length];
		const standard = `var(--l-${LOGO_STANDARD[place]})`;
		return look === 'mono' ? 'currentColor' : look === 'standard' ? standard : `var(--logo-${place}, ${standard})`;
	}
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
	{#if drawing.front && logoTrial.upright === 'front'}<path d={drawing.front} />{/if}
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
