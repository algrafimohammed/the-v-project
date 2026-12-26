<script lang="ts">
	import { percent, t, type Locale } from '#lib/i18n.ts';
	import { look } from '#lib/look.svelte.ts';

	/**
	 * Zoom out, zoom in and recenter, small, at the bottom corner of a canvas. At its fullest (a
	 * choice in the settings) it also shows the zoom level and Recenter's name.
	 */
	let { locale, k = 1, onzoom, onfit }: { locale: Locale; k?: number; onzoom: (f: number) => void; onfit: () => void } = $props();
	const m = $derived(t(locale));
	const full = $derived(look.navLevel === 'full');
	const level = $derived(percent(locale, k));
</script>

<div class="cluster zoom" class:full role="group" aria-label={full ? m.zoomLevel(level) : m.zoomLabel} data-no-pan dir="ltr">
	<button type="button" class="ctl icon sm" onclick={() => onzoom(0.8)} title={m.zoomOut}>
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
			<path d="M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
		</svg>
		<span class="sr-only">{m.zoomOut}</span>
	</button>
	{#if full}<span class="zoom-level" aria-hidden="true">{level}</span>{/if}
	<button type="button" class="ctl icon sm" onclick={() => onzoom(1.25)} title={m.zoomIn}>
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
			<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
		</svg>
		<span class="sr-only">{m.zoomIn}</span>
	</button>
	<button type="button" class="ctl icon sm fit" onclick={onfit} title={full ? undefined : m.recenter}>
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
			<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2" />
			<circle cx="12" cy="12" r="1.8" fill="currentColor" />
			<path d="M12 2.5v3.5M12 18v3.5M2.5 12h3.5M18 12h3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
		</svg>
		{#if full}<span class="fit-name">{m.recenter}</span>{:else}<span class="sr-only">{m.recenter}</span>{/if}
	</button>
</div>
