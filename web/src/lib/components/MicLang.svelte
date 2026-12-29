<script lang="ts" module>
	import { prefs } from '#lib/prefs.svelte.ts';
	import { LOCALES, type Lang, type Locale } from '#lib/i18n.ts';

	const KEY = 'mic-lang';
	let picked = $state<Lang | null>(null);
	/** The language the microphone listens for: the one picked last, or the app's own. */
	export function micLang(locale: Locale): Lang {
		const kept = picked ?? prefs.getJSON<Lang>(KEY);
		return kept && (LOCALES as readonly string[]).includes(kept) ? kept : locale;
	}
</script>

<script lang="ts">
	import { AUTONYM, t } from '#lib/i18n.ts';
	import { settings } from '#lib/settings.svelte.ts';

	/** A search reads every language at once, but a browser listens for one: which one is said here. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const id = $props.id();
</script>

{#if settings.voiceInput}
	<p class="ml">
		<label for={id}>{m.micListens}</label>
		<select
			{id}
			value={micLang(locale)}
			onchange={(ev) => {
				picked = ev.currentTarget.value as Lang;
				prefs.setJSON(KEY, picked);
			}}
		>
			{#each LOCALES as l (l)}<option value={l} lang={l}>{AUTONYM[l]}</option>{/each}
		</select>
	</p>
{/if}

<style>
	.ml {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0.35rem 0 0;
		color: var(--muted);
		font-size: 0.85rem;
	}
	select {
		width: auto;
		min-height: 32px;
		padding-block: 0;
		font-size: inherit;
	}
</style>
