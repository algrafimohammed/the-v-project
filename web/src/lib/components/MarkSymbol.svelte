<script lang="ts">
	import { choices } from '#lib/choices.svelte.ts';
	import type { Locale } from '#lib/i18n.ts';
	import { MARKER_LETTER } from '#lib/markers.ts';
	/** The symbol for text a machine translated. */
	let { locale, size = '1em' }: { locale: Locale; size?: string } = $props();
	const rtl = $derived(locale === 'ar' || locale === 'fa');
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	{#if choices.mt === 'A'}
		<!-- A letter of the page's script, for text, with a spark, for AI. -->
		{#if rtl}<path d="M14.500 9.500c-1.200-1.700-3-2.400-4.900-1.900C7 8.300 6 10.300 7 11.800c.7 1 2 1.300 4.200 1.100-4.700.7-7.700 2.600-7.700 5.200 0 2.900 4 4.300 9.500 2.900" stroke-width="2.500" />{:else}<path d="M2.500 21L8.300 6h1.400l5.800 15M5 16h8" stroke-width="2.300" />{/if}
		<path d="M18.500 1c.5 3.200 1.600 4.300 4.800 4.800-3.200.5-4.300 1.600-4.800 4.800-.5-3.200-1.600-4.300-4.800-4.800 3.200-.5 4.300-1.600 4.800-4.800z" fill="currentColor" stroke="none" />
	{:else if choices.mt === 'B'}
		<!-- From one script to the other. -->
		<path d="M1.500 12.500L5 3.500h1l3.500 9M3 9.500h5" stroke-width="1.900" /><path d="M21 13.200c-.8-1.100-2-1.500-3.200-1.200-1.700.4-2.300 1.700-1.700 2.700.5.7 1.400.9 2.800.7-3.100.5-5.100 1.700-5.100 3.400 0 1.900 2.700 2.900 6.400 1.900" stroke-width="1.900" /><path d="M13 4.500h4.500c1.400 0 2 .7 2 2V8M17.500 6.200l2 2 2-2" stroke-width="1.700" />
	{:else if choices.mt === 'C'}
		<rect x="4" y="8" width="16" height="12.500" rx="3.500" /><path d="M12 8V4.500M9.500 16.800h5M1.800 13v3M22.200 13v3" /><circle cx="12" cy="3.300" r="1.700" fill="currentColor" stroke="none" /><circle cx="9" cy="12.800" r="1.500" fill="currentColor" stroke="none" /><circle cx="15" cy="12.800" r="1.500" fill="currentColor" stroke="none" />
	{:else}
		<circle cx="12" cy="12" r="10.500" stroke-width="1.400" /><text x="12" y="16.500" text-anchor="middle" font-size="13" fill="currentColor" stroke="none">{MARKER_LETTER.mt[locale]}</text>
	{/if}
</svg>
