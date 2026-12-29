<script lang="ts">
	import { onMount } from 'svelte';
	import { LOCALE_DIR, fill, t, type Locale } from '#lib/i18n.ts';
	import { isPinch, pageZoom, watchCtrl } from '#lib/pagezoom.svelte.ts';

	/**
	 * Keeps a pinch on a canvas screen from enlarging the page itself; and when the page is enlarged all the
	 * same, a line in the part of it that is in view says how to get back.
	 */
	let { locale, canvas }: { locale: Locale; canvas: boolean } = $props();
	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);
	let mac = $state(false);
	let touch = $state(false);

	onMount(() => {
		mac = /mac/i.test(navigator.platform);
		touch = matchMedia('(pointer: coarse)').matches;
		const read = () => pageZoom.read();
		read();
		const v = window.visualViewport;
		v?.addEventListener('resize', read);
		v?.addEventListener('scroll', read);
		// Beside the canvas too (the menu, a card, the buttons): there a pinch would enlarge the page.
		const wheel = (ev: WheelEvent) => {
			if (canvas && !pageZoom.on && isPinch(ev) && ev.cancelable) ev.preventDefault();
		};
		// Safari's own pinch events.
		const gesture = (ev: Event) => canvas && !pageZoom.on && ev.preventDefault();
		window.addEventListener('wheel', wheel, { passive: false });
		window.addEventListener('gesturestart', gesture, { passive: false });
		const unwatch = watchCtrl();
		return () => {
			v?.removeEventListener('resize', read);
			v?.removeEventListener('scroll', read);
			window.removeEventListener('wheel', wheel);
			window.removeEventListener('gesturestart', gesture);
			unwatch();
		};
	});
</script>

{#if pageZoom.on}
	<p
		class="zoomed"
		role="status"
		{dir}
		style="left: {pageZoom.box.x + pageZoom.box.w / 2}px; top: {pageZoom.box.y + pageZoom.box.h - 14 / pageZoom.scale}px; max-width: {(pageZoom.box.w - 16) * pageZoom.scale}px; transform: scale({1 / pageZoom.scale}) translate(-50%, -100%)"
	>
		{touch ? m.pageZoomedTouch : fill(m.pageZoomed, { a: mac ? '⌘ + 0' : 'Ctrl + 0' })}
	</p>
{/if}

<style>
	/* It keeps its size, whatever the page's, and lies in the part of the page that is in view. */
	.zoomed {
		position: fixed;
		z-index: 60;
		width: max-content;
		margin: 0;
		padding: 0.5rem 0.9rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 20px var(--shadow);
		font-size: 0.92rem;
		line-height: 1.45;
		pointer-events: none;
		transform-origin: 0 0;
	}
</style>
