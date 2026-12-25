<script lang="ts">
	import { parts } from '#lib/i18n.ts';
	import { displayLemma } from '#lib/data.ts';
	import type { Entry } from '#lib/types.ts';

	/** Renders a message template, putting each {token} word in its own language and direction. */
	let { template, words }: { template: string; words: Record<string, Entry> } = $props();
</script>

{#each parts(template) as p, i (i)}{#if 'token' in p && words[p.token]}<bdi class="hw" lang={words[p.token].lang}
			>{displayLemma(words[p.token])}</bdi
		>{:else if 'text' in p}{p.text}{/if}{/each}
