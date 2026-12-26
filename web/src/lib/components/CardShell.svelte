<script lang="ts" module>
	/** What a card on the canvas asks of it. Lengths are in the card's own pixels, counted from where a drag began. */
	export interface CardHost {
		/** Screen pixels for each of the card's own. */
		px: number;
		w: number;
		h?: number;
		grab: () => void;
		move: (dx: number, dy: number) => void;
		/** A new size; dx is how far its left side went, in a card written from the right. */
		size: (w: number, h: number, dx: number) => void;
		drop: () => void;
		remove: () => void;
		/** While things are being linked: a press picks it. */
		onlink?: () => void;
		link: 'none' | 'linked' | 'picked';
		onunlink: () => void;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fill, LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { cardSize, type CardKind } from '#lib/cards.svelte.ts';
	import { ms, pop } from '#lib/motion.ts';

	/**
	 * The one template of every card in the app: a word, a meaning, an Arabic root. A head that can be
	 * dragged, with the title, what belongs to it and Close; the card's own parts under it; and a corner
	 * that resizes it. The size a person gives a card is kept, for that kind of card, on this device.
	 * With a host it is a thing on the canvas: the host places it, moves it and keeps its size.
	 */
	let {
		id,
		kind,
		label,
		locale,
		pinned,
		x,
		y,
		item,
		fixed = false,
		addable = false,
		card = $bindable(null),
		host,
		quick = false,
		onclose,
		onpin,
		ondrop,
		onbody,
		onpointerenter,
		onpointerleave,
		title,
		children
	}: {
		id: string;
		kind: CardKind;
		/** The card's name for screen readers. */
		label: string;
		locale: Locale;
		pinned: boolean;
		x: number;
		y: number;
		/** What the card is about: another one starts from its own place again. */
		item: string;
		/** Placed on the window rather than on the canvas. */
		fixed?: boolean;
		/** A click on the card's body adds it to the canvas. */
		addable?: boolean;
		card?: HTMLElement | null;
		host?: CardHost;
		/** Comes and goes at once: the canvas takes it over. */
		quick?: boolean;
		onclose: (returnFocus: boolean) => void;
		/** Taking hold of a preview keeps it open. */
		onpin?: () => void;
		/** A preview the person dragged or resized was let go there. */
		ondrop?: (at: { x: number; y: number }) => void;
		/** A click on the body, outside its links and buttons. */
		onbody?: () => void;
		onpointerenter?: () => void;
		onpointerleave?: () => void;
		title: Snippet;
		children: Snippet;
	} = $props();

	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);
	let heading: HTMLElement | undefined = $state();
	export function focus() {
		// The canvas brings the card into view itself: the browser scrolling it there would shift the whole plane.
		heading?.focus({ preventScroll: !!host });
	}

	/** Where the person dragged it to; until then it sits beside what it is about. */
	let moved = $state<{ item: string; x: number; y: number } | null>(null);
	const at = $derived(host ? { x: 0, y: 0 } : moved && moved.item === item ? moved : { x, y });
	$effect(() => cardSize.load());
	const size = $derived(host ? { w: host.w, h: host.h } : cardSize.of[kind]);

	type Drag = { mode: 'move' | 'size'; pid: number; sx: number; sy: number; x: number; y: number; w: number; h: number };
	let drag = $state<Drag | null>(null);
	/** A drag that ends over the body is not a click on it. */
	let dragged = false;
	function bounds() {
		const p = fixed ? null : (card?.offsetParent as HTMLElement | null);
		return p ? { w: p.clientWidth, h: p.clientHeight } : { w: innerWidth, h: innerHeight };
	}
	function start(mode: Drag['mode'], ev: PointerEvent) {
		if (!card || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
		if (mode === 'move' && (ev.target as Element).closest('button:not(.hold), a, input, select')) return;
		ev.preventDefault();
		if (host?.onlink) return host.onlink();
		host?.grab();
		(ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
		dragged = false;
		drag = { mode, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: at.x, y: at.y, w: card.offsetWidth, h: card.offsetHeight };
	}
	function placeAt(px: number, py: number) {
		const b = bounds();
		// The head never leaves the screen, so the card can always be taken hold of again.
		moved = { item, x: Math.max(8 - (card?.offsetWidth ?? 0) + 80, Math.min(px, b.w - 80)), y: Math.max(4, Math.min(py, b.h - 44)) };
	}
	/** A card on the canvas given a new size: the next one of its kind opens as large. */
	function hostSize(w: number, h: number, w0: number) {
		const to = { w: Math.round(Math.max(240, Math.min(w, 900))), h: Math.round(Math.max(140, Math.min(h, 1200))) };
		cardSize.set(kind, to.w, to.h);
		host?.size(to.w, to.h, dir === 'rtl' ? w0 - to.w : 0);
	}
	function sizeTo(w: number, h: number) {
		const b = bounds();
		cardSize.set(kind, Math.round(Math.max(240, Math.min(w, b.w - 16))), Math.round(Math.max(140, Math.min(h, b.h - 16))));
	}
	function move(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		const dx = ev.clientX - drag.sx;
		const dy = ev.clientY - drag.sy;
		if (!dragged && Math.hypot(dx, dy) < 4) return;
		if (!dragged) {
			dragged = true;
			if (!pinned) onpin?.();
		}
		if (host) {
			const px = dx / host.px;
			const py = dy / host.px;
			if (drag.mode === 'move') host.move(px, py);
			else hostSize(drag.w + (dir === 'rtl' ? -px : px), drag.h + py, drag.w);
			return;
		}
		if (drag.mode === 'move') placeAt(drag.x + dx, drag.y + dy);
		else {
			// The corner is at the end of the line, so in a right-to-left card it is the left one and the right side stays.
			const wide = dir === 'rtl' ? -dx : dx;
			sizeTo(drag.w + wide, drag.h + dy);
			placeAt(dir === 'rtl' ? drag.x + drag.w - cardSize.of[kind]!.w : drag.x, drag.y);
		}
	}
	function end(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		if (drag.mode === 'size') cardSize.keep();
		drag = null;
		if (host) host.drop();
		else if (dragged) ondrop?.(at);
		setTimeout(() => (dragged = false));
	}
	const STEP: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	function keys(mode: Drag['mode'], ev: KeyboardEvent) {
		const d = STEP[ev.key];
		if (!d || !card) return;
		ev.preventDefault();
		const by = ev.shiftKey ? 80 : 20;
		if (host) {
			host.grab();
			if (mode === 'move') host.move(d[0] * by, d[1] * by);
			else {
				hostSize(card.offsetWidth + d[0] * by * (dir === 'rtl' ? -1 : 1), card.offsetHeight + d[1] * by, card.offsetWidth);
				cardSize.keep();
			}
			return host.drop();
		}
		if (mode === 'move') placeAt(at.x + d[0] * by, at.y + d[1] * by);
		else {
			const w = card.offsetWidth;
			const x0 = at.x;
			sizeTo(w + d[0] * by * (dir === 'rtl' ? -1 : 1), card.offsetHeight + d[1] * by);
			placeAt(dir === 'rtl' ? x0 + w - cardSize.of[kind]!.w : x0, at.y);
			cardSize.keep();
		}
	}
</script>

<svelte:window onpointermove={move} onpointerup={end} onpointercancel={end} />

<!-- Non-modal: the canvas stays usable while it is open. A click on the body does what one of its buttons does, so keyboard users use the button. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
	{id}
	class="hcard"
	class:pinned
	class:fixed
	class:addable
	class:held={drag !== null}
	class:world={!!host}
	class:picked={host?.link === 'picked'}
	bind:this={card}
	role={host ? 'group' : pinned ? 'dialog' : undefined}
	aria-label={pinned ? label : undefined}
	style="left: {at.x}px; top: {at.y}px{size ? `; width: ${size.w}px${size.h ? `; height: ${size.h}px` : ''}` : ''}"
	{dir}
	transition:pop={{ duration: ms(quick || host ? 0 : 150) }}
	onkeydown={(ev) => {
		if (ev.key !== 'Escape') return;
		ev.preventDefault();
		ev.stopPropagation();
		onclose(true);
	}}
	onclick={(ev) => {
		if (dragged || (ev.target as Element).closest('a, button, .hc-head, .hc-size')) return;
		onbody?.();
	}}
	{onpointerenter}
	{onpointerleave}
	data-no-pan
>
	<!-- Dragging anywhere on the head is for the pointer; the keyboard moves the card from its handle. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="hc-head" onpointerdown={(ev) => start('move', ev)}>
		<button type="button" class="hold" tabindex={pinned ? 0 : -1} aria-label={m.cardMove} title={m.cardMove} aria-pressed={host?.onlink ? host.link === 'picked' : undefined} onclick={(ev) => ev.detail === 0 && host?.onlink?.()} onkeydown={(ev) => !host?.onlink && keys('move', ev)}>
			<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
				><path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" /></svg
			>
		</button>
		<div class="hc-title" tabindex="-1" bind:this={heading}>{@render title()}</div>
		{#if pinned}
			{#if host?.link === 'linked'}
				<button type="button" class="hc-x" aria-label={fill(m.unlinkOne, { a: label })} title={fill(m.unlinkOne, { a: label })} onclick={host.onunlink}>
					<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
				</button>
			{/if}
			<button type="button" class="hc-x" aria-label={host ? fill(m.removeCard, { a: label }) : m.close} title={host ? fill(m.removeCard, { a: label }) : undefined} onclick={() => (host ? host.remove() : onclose(true))}>
				<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
			</button>
		{/if}
	</div>
	<div class="hc-body" data-scroll>{@render children()}</div>
	<button type="button" class="hc-size" tabindex={pinned ? 0 : -1} aria-label={m.cardResize} title={m.cardResize} onpointerdown={(ev) => start('size', ev)} onkeydown={(ev) => !host?.onlink && keys('size', ev)}>
		<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M11 3L3 11M11 7L7 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
	</button>
</div>
