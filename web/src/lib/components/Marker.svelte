<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import type { MarkerKind } from '#lib/markers.ts';
	import MarkSymbol from './MarkSymbol.svelte';

	/** A marker: a faint symbol beside a meaning's text. Screen readers hear its name. */
	let { kind, locale, quiet = false }: { kind: MarkerKind; locale: Locale; /** Its name shows elsewhere when pointed at (the canvas says it in its corner). */ quiet?: boolean } = $props();
	const m = $derived(t(locale));
</script>

<span class="marker" data-mark={kind} title={settings.markHelp && !quiet ? m.markers[kind].label : undefined}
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
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
