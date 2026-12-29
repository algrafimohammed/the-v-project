<script lang="ts">
	import { t, type Locale } from '#lib/i18n.ts';
	import LanguagesPanel from '#lib/components/LanguagesPanel.svelte';

	let { data: pd } = $props();
	const locale = $derived(pd.locale as Locale);
	const m = $derived(t(locale));
</script>

<svelte:head>
	<title>{m.languagesTitle} — {m.titleSuffix}</title>
	<meta name="description" content={m.languagesIntro} />
</svelte:head>

<h1>{m.languagesTitle}</h1>
<LanguagesPanel {locale} />
