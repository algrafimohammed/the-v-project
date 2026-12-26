<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import AboutPanel from '#lib/components/AboutPanel.svelte';

	/** The About tab of the settings, as a page of its own: links from outside, and search engines, come here. */
	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
</script>

<svelte:head>
	<title>{m.aboutTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.tagline} />
</svelte:head>

<!-- Its title is the panel's own. -->
<AboutPanel {locale} manifest={pd.manifest} />
