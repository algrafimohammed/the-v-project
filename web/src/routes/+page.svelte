<script lang="ts">
	import { onMount } from 'svelte';
	import { siteBase } from '#lib/base.ts';
	import ShareTags from '#lib/components/ShareTags.svelte';
	import { AUTONYM, LOCALES, LOCALE_DIR, deviceLocale, isLocale } from '#lib/i18n.ts';
	import { NAME_AR, NAME_LATIN } from '#lib/name.ts';
	import '../app.css';

	const base = siteBase();

	// app.html sends the visitor on before anything is drawn; this is for when its script couldn't run.
	// The language chosen before, or the device's, or English.
	onMount(() => {
		let pick: string | null = null;
		try {
			pick = localStorage.getItem('locale');
		} catch {
			pick = null;
		}
		if (!isLocale(pick)) pick = deviceLocale(navigator.languages);
		location.replace(`${base}/${pick}/${location.search}`);
	});
</script>

<svelte:head>
	<title>{NAME_AR} · {NAME_LATIN}</title>
	<meta name="front-page" content={LOCALES.join(',')} />
	{#each LOCALES as l (l)}
		<link rel="alternate" hreflang={l} href="{base}/{l}/" />
	{/each}
</svelte:head>
<ShareTags name="{NAME_AR} · {NAME_LATIN}" />

<!-- Only seen without JavaScript: everyone else is already on their way to the app. -->
<noscript>
	<main id="main" class="root-picker">
		<h1><span lang="ar">{NAME_AR}</span> · <span lang="en">{NAME_LATIN}</span></h1>
		<ul class="root-langs">
			{#each LOCALES as l (l)}
				<li><a href="{base}/{l}/" lang={l} dir={LOCALE_DIR[l]} hreflang={l}>{AUTONYM[l]}</a></li>
			{/each}
		</ul>
	</main>
</noscript>
