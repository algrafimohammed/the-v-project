<script lang="ts">
	/**
	 * A meaning's gloss. Arabic-script letters inside Latin text are marked as Arabic for screen
	 * readers; a gloss written in another language than the page (most dictionary glosses are
	 * English) is marked with its language and kept in its own direction.
	 */
	let { text, locale, lang }: { text: string; locale: string; lang?: string } = $props();
	const runs = $derived(
		locale === 'ar' || locale === 'fa' || lang === 'ar' || lang === 'fa'
			? [{ text, ar: false }]
			: text.split(/([\u0600-\u06ff\u0750-\u077f]+)/).map((t, i) => ({ text: t, ar: i % 2 === 1 }))
	);
</script>

{#if lang && lang !== locale}<bdi {lang}>{#each runs as r, i (i)}{#if r.ar}<span lang="ar">{r.text}</span>{:else}{r.text}{/if}{/each}</bdi
	>{:else}{#each runs as r, i (i)}{#if r.ar}<span lang="ar">{r.text}</span>{:else}{r.text}{/if}{/each}{/if}
