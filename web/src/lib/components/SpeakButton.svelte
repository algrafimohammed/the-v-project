<script lang="ts">
	import { onMount } from 'svelte';
	import { t, type Locale } from '#lib/i18n.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import { canSpeak, speak } from '#lib/speech.ts';

	/** A small speaker button that reads the text aloud; it shows only when Read aloud is on in the settings. */
	let { text, lang, locale, tab = 0 }: { text: string; lang: string; locale: Locale; tab?: number } = $props();
	const m = $derived(t(locale));
	let able = $state(false);
	onMount(() => (able = canSpeak()));
</script>

{#if able && settings.readAloud}
	<button
		type="button"
		class="speak"
		tabindex={tab}
		aria-label={m.speakIt}
		title={m.speakIt}
		onclick={(ev) => {
			ev.stopPropagation();
			speak(text, lang);
		}}
	>
		<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
			<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
			<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
		</svg>
	</button>
{/if}

<style>
	.speak {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1px solid var(--hairline);
		border-radius: 50%;
		background: transparent;
		color: var(--muted);
		cursor: pointer;
		vertical-align: middle;
	}
	.speak:hover {
		color: var(--text);
		background: var(--chip-bg);
	}
	.speak:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
</style>
