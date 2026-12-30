<script lang="ts">
	import { LOCALE_DIR, fill, t, type Locale } from '#lib/i18n.ts';
	import { ADS_TEXT, GOOGLE_USES } from '#lib/i18n-ads.ts';

	/** What allowing ads means, in full, in a window over the page. The privacy page says the same. */
	let { locale }: { locale: Locale } = $props();
	const m = $derived(t(locale));
	const a = $derived(ADS_TEXT[locale]);
	let dialog: HTMLDialogElement | undefined = $state();
	export const show = () => dialog?.showModal();
</script>

<!-- A click beside the window is a mouse shortcut: Escape and the button close it too. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-labelledby="ads-about" dir={LOCALE_DIR[locale]} onclick={(ev) => ev.target === dialog && dialog?.close()}>
	<div class="inner">
		<h2 id="ads-about">{a.title}</h2>
		{#each a.body as p, i (i)}<p>{fill(p, { settings: m.advancedTitle, tab: m.tabPreferences })}</p>{/each}
		<p><a href={GOOGLE_USES} target="_blank" rel="noopener noreferrer">{a.google}</a></p>
		<button type="button" class="btn" onclick={() => dialog?.close()}>{m.close}</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(40rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		overflow-y: auto;
		color: var(--text);
		background: var(--surface);
		border: 1px solid var(--hairline);
		border-radius: calc(var(--radius) * 1.5);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.inner {
		padding: 1.25rem 1.5rem 1.5rem;
	}
	p {
		margin-block: 0 0.8em;
	}
</style>
