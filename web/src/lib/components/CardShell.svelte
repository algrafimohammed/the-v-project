<script lang="ts" module>
	/** What a card on the canvas asks of it. Lengths are in the card's own pixels, counted from where a drag began. */
	export interface CardHost {
		/** Screen pixels for each of the card's own. */
		px: number;
		w: number;
		h?: number;
		grab: () => void;
		move: (dx: number, dy: number) => void;
		/** Its size times f, text and all, counted from when it was grabbed; the corner across from the one held stays. */
		scale: (f: number) => void;
		drop: () => void;
		remove: () => void;
		/** While things are being linked: a press picks it. */
		onlink?: () => void;
		link: 'none' | 'linked' | 'picked';
		onunlink: () => void;
	}
</script>

<script lang="ts">
	import { flushSync, type Snippet } from 'svelte';
	import { fill, LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { cardSize, type CardKind } from '#lib/cards.svelte.ts';
	import { ms, pop } from '#lib/motion.ts';

	/**
	 * The one template of every card in the app: a word, a meaning, an Arabic root. A head that can be
	 * dragged, with the title, what belongs to it and Close; the card's own parts under it; and a corner
	 * that resizes it, what it says along with it. The size a person gives a card is kept, for that kind of
	 * card, on this device.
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
		z = 1,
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
		/** How large it is drawn, 1 as built; a card on the canvas has its own. */
		z?: number;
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
		ondrop?: (at: { x: number; y: number }, z: number, sized?: boolean) => void;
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
	/** The size it is being given, until the canvas takes it over. */
	let grown = $state<{ item: string; z: number } | null>(null);
	const zoom = $derived(host ? 1 : grown && grown.item === item ? grown.z : fixed ? cardSize.z(kind) : z);

	type Drag = { mode: 'move' | 'size'; pid: number; sx: number; sy: number; x: number; y: number; w: number; h: number; z: number; px: number };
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
		drag = { mode, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: at.x, y: at.y, w: card.offsetWidth * zoom, h: card.offsetHeight * zoom, z: zoom, px: host?.px ?? 1 };
	}
	function placeAt(px: number, py: number) {
		const b = bounds();
		// The head never leaves the screen, so the card can always be taken hold of again.
		moved = { item, x: Math.max(8 - (card?.offsetWidth ?? 0) * zoom + 80, Math.min(px, b.w - 80)), y: Math.max(4, Math.min(py, b.h - 44)) };
	}
	/** A new size for a card not on the canvas yet, or never on it: f times what it was, from where it was. */
	function sizeTo(f: number, d: Pick<Drag, 'x' | 'y' | 'w' | 'z'>) {
		const to = Math.min(3, Math.max(0.5, d.z * f));
		grown = { item, z: to };
		if (fixed) cardSize.set(kind, to);
		// The corner is at the end of the line, so in a right-to-left card it is the left one and the right side stays.
		// Its width follows once it is drawn: on a phone a larger one has less room for its text, and is no wider.
		flushSync();
		placeAt(dir === 'rtl' ? d.x + d.w - (card ? card.offsetWidth * to : (d.w * to) / d.z) : d.x, d.y);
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
		if (drag.mode === 'move') return host ? host.move(dx / host.px, dy / host.px) : placeAt(drag.x + dx, drag.y + dy);
		// How far along its diagonal the corner went, against its size when the drag began.
		const [w, h] = host ? [drag.w * drag.px, drag.h * drag.px] : [drag.w, drag.h];
		const f = Math.max(0.1, 1 + ((dir === 'rtl' ? -dx : dx) * w + dy * h) / (w * w + h * h));
		if (host) host.scale(f);
		else sizeTo(f, drag);
	}
	function end(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		const sized = drag.mode === 'size';
		if (sized) cardSize.keep();
		drag = null;
		if (host) host.drop();
		else if (dragged) ondrop?.(at, zoom, sized);
		setTimeout(() => (dragged = false));
	}
	const STEP: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
	function keys(mode: Drag['mode'], ev: KeyboardEvent) {
		const d = STEP[ev.key];
		if (!d || !card) return;
		ev.preventDefault();
		const by = ev.shiftKey ? 80 : 20;
		const f = 1 + ((d[0] * (dir === 'rtl' ? -1 : 1) + d[1]) * by) / 320;
		if (host) {
			host.grab();
			if (mode === 'move') host.move(d[0] * by, d[1] * by);
			else {
				host.scale(f);
				cardSize.keep();
			}
			return host.drop();
		}
		if (mode === 'move') placeAt(at.x + d[0] * by, at.y + d[1] * by);
		else {
			sizeTo(f, { x: at.x, y: at.y, w: card.offsetWidth * zoom, z: zoom });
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
	style="left: {at.x}px; top: {at.y}px{host ? `; width: ${host.w}px${host.h ? `; height: ${host.h}px` : ''}` : zoom === 1 ? '' : `; --z: ${zoom}; transform: scale(${zoom})`}"
	{dir}
	transition:pop={{ from: '0 0', duration: ms(quick || host ? 0 : 150) }}
	onkeydown={(ev) => {
		if (ev.key !== 'Escape') return;
		ev.preventDefault();
		ev.stopPropagation();
		onclose(true);
	}}
	onclick={(ev) => {
		if (dragged || (ev.target as Element).closest('a, button, form, .hc-head, .hc-size')) return;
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
