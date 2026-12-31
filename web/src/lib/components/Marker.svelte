<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import { look } from '#lib/look.svelte.ts';
	import type { MarkerKind } from '#lib/markers.ts';
	import MarkSymbol from './MarkSymbol.svelte';

	/**
	 * A marker: a faint symbol beside a meaning's text. Screen readers hear its name.
	 * On a canvas the circle's head carries one for all its meanings, unless the settings ask for one beside each.
	 */
	let { kind, locale, quiet = false, always = false, title }: { kind: MarkerKind; locale: Locale; /** Its name shows elsewhere when pointed at (the canvas says it in its corner). */ quiet?: boolean; /** Where the words beside it are about the mark: it shows whatever the settings say. */ always?: boolean; /** What it says when pointed at, other than its name. */ title?: string } = $props();
	const m = $derived(t(locale));
</script>

<span class="marker" class:off={!always && look.aiMarks === 'none'} class:away={quiet && look.aiMarks === 'some'} data-mark={kind} title={title ?? (quiet ? undefined : m.markers[kind].label)}
	><MarkSymbol {locale} /><span class="sr-only">({m.markers[kind].label})</span></span
>

<style>
	.marker {
		display: inline-grid;
		place-items: center;
		margin-inline-start: 0.3em;
		line-height: 1;
		vertical-align: -0.12em;
		opacity: 0.75;
		font-weight: 400;
	}
	.off {
		display: none;
	}
	/* The canvas: only on the meaning pointed at or reached with the keyboard, without moving its text. */
	.away {
		position: absolute;
		visibility: hidden;
	}
	:global(:is(.meaning, .pk-item):is(:hover, :focus-visible)) .away {
		visibility: visible;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
