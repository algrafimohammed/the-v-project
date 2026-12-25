<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { MARKER_LETTER, type MarkerKind } from '#lib/markers.ts';

	/** A marker: a faint letter in a small circle beside a meaning's text. Screen readers hear its name. */
	let { kind, locale, quiet = false }: { kind: MarkerKind; locale: Locale; /** Its name shows elsewhere when pointed at (the canvas says it in its corner). */ quiet?: boolean } = $props();
	const m = $derived(t(locale));
</script>

<span class="marker" data-mark={kind} title={settings.markHelp && !quiet ? m.markers[kind].label : undefined}
	><span aria-hidden="true">{MARKER_LETTER[kind][locale]}</span><span class="sr-only">({m.markers[kind].label})</span></span
>

<style>
	.marker {
		display: inline-grid;
		place-items: center;
		width: 1.35em;
		height: 1.35em;
		margin-inline-start: 0.3em;
		border: 1px solid currentColor;
		border-radius: 50%;
		font-size: 0.78em;
		line-height: 1;
		vertical-align: 0.15em;
		opacity: 0.6;
		font-weight: 400;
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
