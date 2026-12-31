<script lang="ts">
	import type { Locale } from '#lib/i18n.ts';
	import { DEMO } from '#lib/i18n-demo.ts';
	import { LOOKS_TEXT } from '#lib/i18n-looks.ts';
	import DemoFigure from './DemoFigure.svelte';

	/** What the title of a bubble says, on an open bubble and a closed one that opens up close. */
	let { locale }: { locale: Locale } = $props();
	const x = $derived(LOOKS_TEXT[locale]);
	const d = $derived(DEMO[locale]);
</script>

<p>{x.bubblesIntro}</p>
<DemoFigure
	{locale}
	zoom
	label={x.bubbles}
	start={[{ uid: 'en', lang: 'en', text: 'head', x: 0, y: 14, r: 285, own: ['body'], bubbles: [{ key: 'ends', title: d.ends, items: ['table', 'pool'] }, { key: 'far', title: d.places, items: ['dive', 'source'], far: true }] }]}
	height={380}
	parts={['title', 'count', 'closed']}
	names={x.bubbleParts}
/>

<style>
	:global([dir='rtl'] .steady) p {
		max-width: none;
	}
</style>
