<script lang="ts">
	import { siteBase } from '#lib/base.ts';
	import { t, type Locale } from '#lib/i18n.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import AboutCanvas from '#lib/components/AboutCanvas.svelte';
	import CanvasTitle from '#lib/components/CanvasTitle.svelte';

	/** The About tab of the settings, as a page of its own: links from outside, and search engines, come here. */
	let { data: pd } = $props();
	const base = siteBase();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
</script>

<svelte:head>
	<title>{m.aboutTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.tagline} />
</svelte:head>

{#key locale}
	<AboutCanvas {locale} manifest={pd.manifest}>
		{#snippet chrome()}<CanvasTitle {locale} title={m.aboutTitle} back={CIRCLE_CANVAS[locale].back} href="{base}/{locale}/" />{/snippet}
	</AboutCanvas>
{/key}
