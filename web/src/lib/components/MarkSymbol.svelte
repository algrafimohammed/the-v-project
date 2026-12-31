<script lang="ts">
	import type { Locale } from '#lib/i18n.ts';
	/** The symbol for text a machine translated: a letter of the app's own script, for text, with a spark, for AI. */
	let { locale, size = '1em' }: { locale: Locale; size?: string } = $props();
	const rtl = $derived(locale === 'ar' || locale === 'fa');
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
	{#if rtl}<path d="M14.500 9.500c-1.200-1.700-3-2.400-4.900-1.900C7 8.300 6 10.300 7 11.800c.7 1 2 1.300 4.200 1.100-4.700.7-7.700 2.600-7.700 5.200 0 2.900 4 4.300 9.500 2.900" stroke-width="2.500" />{:else}<path d="M2.500 21L8.300 6h1.400l5.800 15M5 16h8" stroke-width="2.300" />{/if}
	<path d="M18.500 1c.5 3.200 1.600 4.300 4.800 4.800-3.200.5-4.300 1.600-4.800 4.800-.5-3.200-1.600-4.300-4.800-4.800 3.200-.5 4.300-1.600 4.800-4.800z" fill="currentColor" stroke="none" />
</svg>
