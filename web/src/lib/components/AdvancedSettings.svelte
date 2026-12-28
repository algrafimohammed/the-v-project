<script lang="ts">
	import { tick } from 'svelte';
	import { LOCALE_DIR, type Locale } from '#lib/i18n.ts';
	import type { TabKey } from '#lib/settings-canvas.ts';
	import SettingsCanvas from './SettingsCanvas.svelte';

	/** The settings over the whole screen, as a canvas of their own; the arrow at the top goes back to the app. */
	let { locale, onclosed }: { locale: Locale; /** Puts focus back where it belongs once the settings close. */ onclosed: () => void } = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	let canvas: SettingsCanvas | undefined = $state();
	let shown = $state(false);

	export async function open(at?: TabKey) {
		shown = true;
		dialog?.showModal();
		await tick();
		dialog?.querySelector<HTMLElement>('#settings-back')?.focus();
		if (at) canvas?.go(at);
	}
	const close = () => dialog?.close();
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="adv-title"
	dir={LOCALE_DIR[locale]}
	oncancel={(ev) => {
		if (canvas?.escape()) ev.preventDefault();
	}}
	onclose={() => ((shown = false), onclosed())}
>
	{#if shown}<SettingsCanvas bind:this={canvas} {locale} onleave={close} />{/if}
</dialog>

<style>
	dialog {
		width: 100vw;
		max-width: none;
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: 0;
		overflow: hidden;
		border: 0;
		background: var(--plane-bg);
		color: var(--text);
	}
</style>
