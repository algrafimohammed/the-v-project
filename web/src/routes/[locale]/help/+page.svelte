<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import { MANUAL } from '#lib/i18n-manual.ts';
	import Manual from '#lib/components/Manual.svelte';

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
</script>

<svelte:head>
	<title>{MANUAL[locale].title} — {m.titleSuffix}</title>
	<meta name="description" content={MANUAL[locale].goal} />
</svelte:head>

<h1>{MANUAL[locale].title}</h1>
<Manual {locale} />
