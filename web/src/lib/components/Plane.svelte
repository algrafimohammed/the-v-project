<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { isPinch, pageZoom } from '#lib/pagezoom.svelte.ts';
	import { clampZoom, fitView, zoomAt, type Bounds, type View } from '#lib/layout.ts';

	/**
	 * An endless dotted plane that can be dragged, zoomed with the wheel or two
	 * fingers, and driven from the keyboard. World content is drawn inside
	 * `children` with plain CSS pixels; `overlay` stays fixed over the plane.
	 */
	let {
		bounds,
		fitKey,
		label,
		helpId,
		view = $bindable({ x: 0, y: 0, k: 1 }),
		insetTop = 0,
		insetBottom = 0,
		held = null,
		onpress = () => false,
		children,
		overlay
	}: {
		/** Space kept free at the top and bottom for the floating controls when fitting. */
		insetTop?: number;
		insetBottom?: number;
		bounds: Bounds | null;
		/** When this changes, the plane fits its content to the screen again. */
		fitKey: string;
		/** A view to go back to instead of fitting, when the content is again what it was then (same key). */
		held?: { key: string; view: View } | null;
		/** A press on the empty plane, before it pans: true when something else took it (a picked circle being moved). */
		onpress?: (ev: PointerEvent) => boolean;
		label: string;
		helpId: string;
		view?: View;
		children: Snippet;
		overlay?: Snippet;
	} = $props();

	let viewport: HTMLDivElement | undefined = $state();
	let animate = $state(false);
	let dragging = $state(false);
	const pointers = new Map<number, { x: number; y: number }>();
	let pinchDist = 0;
	let moved = 0;
	/** The first finger, while something else moves with it (a picked circle): when a second one comes down, the two zoom. */
	let given: { id: number; x: number; y: number } | null = null;

	const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	function size() {
		const r = viewport?.getBoundingClientRect();
		// Its own size, not that on the screen: a window it is in may still be growing into its place.
		return { w: viewport?.clientWidth ?? 800, h: viewport?.clientHeight ?? 600, left: r?.left ?? 0, top: r?.top ?? 0 };
	}

	function setView(v: View, smooth = false) {
		animate = smooth && !reduceMotion();
		view = v;
	}

	export function fit(smooth = true) {
		const { w, h } = size();
		fitted = bounds ? fitView(bounds, w, h, 24, insetTop, insetBottom) : { x: w / 2, y: h / 2, k: 1 };
		setView({ ...fitted }, smooth);
	}
	/** What fitting last gave: the person hasn't moved the plane since while the view is still that. */
	let fitted: View | null = null;
	const untouched = () => !!fitted && view.x === fitted.x && view.y === fitted.y && view.k === fitted.k;

	export function zoomBy(factor: number) {
		const { w, h } = size();
		setView(zoomAt(view, factor, w / 2, h / 2), true);
	}

	export function panBy(dx: number, dy: number, smooth = true) {
		setView({ ...view, x: view.x + dx, y: view.y + dy }, smooth);
	}

	/** Puts a point in the middle at zoom k. */
	export function lookAt(x: number, y: number, k: number) {
		const { w, h } = size();
		const z = clampZoom(k);
		setView({ x: w / 2 - x * z, y: insetTop + (h - insetTop - insetBottom) / 2 - y * z, k: z }, true);
	}

	/** Pans just enough to show a box, at the zoom there is; one larger than the screen is put in its middle. */
	export function ensure(b: Bounds) {
		const { w, h } = size();
		const by = (lo: number, hi: number, from: number, to: number) => (hi - lo > to - from ? (from + to) / 2 - (lo + hi) / 2 : lo < from ? from - lo : hi > to ? to - hi : 0);
		const dx = by(view.x + b.x0 * view.k, view.x + b.x1 * view.k, 16, w - 16);
		const dy = by(view.y + b.y0 * view.k, view.y + b.y1 * view.k, insetTop + 8, h - insetBottom - 8);
		if (dx || dy) panBy(dx, dy);
	}

	/** Brings an element inside the world into view, e.g. a meaning reached with Tab. */
	export function reveal(el: Element) {
		// Only for keyboard focus: panning under a pressed pointer would move the
		// target away before the click lands, and the click would be lost.
		if (!viewport || !el.matches(':focus-visible')) return;
		const r = el.getBoundingClientRect();
		const v = viewport.getBoundingClientRect();
		const margin = 72;
		let dx = 0;
		let dy = 0;
		if (r.left < v.left + margin) dx = v.left + margin - r.left;
		else if (r.right > v.right - margin) dx = v.right - margin - r.right;
		if (r.top < v.top + margin) dy = v.top + margin - r.top;
		else if (r.bottom > v.bottom - margin) dy = v.bottom - margin - r.bottom;
		if (dx || dy) panBy(dx, dy);
	}

	// Fit when the content first shows (see fitKey), never for what is added or removed later.
	let lastKey = '';
	$effect(() => {
		const key = fitKey;
		if (!viewport || key === lastKey) return;
		const first = lastKey === '';
		lastKey = key;
		// The same circles as when this canvas was last seen: stay where the person left it.
		if (held && held.key === key) setView(held.view);
		else fit(!first);
	});

	onMount(() => {
		// When the plane's own size changes (a window resized, the menu opened or closed), what was in the
		// middle stays in the middle, at the same zoom. The first report is only its starting size.
		// When a strip under the plane comes or goes (AdStrip.svelte), the window staying as it is, everything
		// stays where it is, or is fitted to the new room if the person hasn't moved it: a view kept for the
		// next visit would otherwise slide a little further each time.
		let last: { w: number; h: number; window: number } | null = null;
		const ro = new ResizeObserver(() => {
			const { w, h } = size();
			if (last && !last.w) fit(false);
			else if (last && w === last.w && h !== last.h && innerHeight === last.window) {
				if (untouched()) fit(false);
			} else if (last && (w !== last.w || h !== last.h)) {
				// Moved by the window and not by the person: a strip that comes with it, or later, still has it fitted to the room.
				const asFitted = untouched();
				if (asFitted && Math.abs(innerHeight - h - (last.window - last.h)) > 2) fit(false);
				else {
					setView({ ...view, x: view.x + (w - last.w) / 2, y: view.y + (h - last.h) / 2 });
					if (asFitted) fitted = { ...view };
				}
			}
			last = { w, h, window: innerHeight };
		});
		if (viewport) ro.observe(viewport);
		return () => ro.disconnect();
	});

	function isControl(t: EventTarget | null, touch: boolean) {
		// A control that covers much of the canvas (data-pan) still lets a drag move it; one that a mouse drags itself ("touch"), a finger's only.
		const own = touch ? 'button:not([data-pan])' : 'button:not([data-pan]), button[data-pan="touch"]';
		return t instanceof Element && !!t.closest(`${own}, a, input, select, textarea, label, [data-no-pan]`);
	}

	function onwheel(ev: WheelEvent) {
		// The page itself is enlarged: the pinch goes to the browser, which can make it smaller again.
		if (pageZoom.on && isPinch(ev)) return;
		// A card or list that scrolls takes the wheel while it still has room to scroll that way.
		const box = ev.target instanceof Element ? ev.target.closest<HTMLElement>('[data-scroll]') : null;
		if (box && !ev.ctrlKey && box.scrollHeight > box.clientHeight) {
			const down = ev.deltaY > 0;
			if (down ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0) return;
		}
		ev.preventDefault();
		const { left, top } = size();
		// Trackpad pinch arrives as ctrlKey + wheel; give it a stronger response.
		const factor = Math.exp(-ev.deltaY * (ev.ctrlKey ? 0.01 : 0.0015));
		setView(zoomAt(view, factor, ev.clientX - left, ev.clientY - top));
	}

	/** Forgets every pointer: one whose release was missed (it ended over a dialog, outside the window…) would otherwise hold the plane still. */
	function reset() {
		pointers.clear();
		given = null;
		pinchDist = 0;
		dragging = false;
	}

	function onpointerdown(ev: PointerEvent) {
		if (isControl(ev.target, ev.pointerType === 'touch') || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
		// The page itself is enlarged: a second finger is for the browser, which can make it smaller again.
		if (pageZoom.on && ev.pointerType === 'touch' && !ev.isPrimary) return reset();
		// A mouse is one pointer, and a first finger starts a new touch: anything still held from
		// before is stale (its release was missed), and would hold the plane still or make one
		// finger zoom instead of drag.
		if (ev.pointerType === 'mouse' || ev.isPrimary) reset();
		if (ev.isPrimary && onpress(ev)) {
			moved = 0;
			given = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
			return;
		}
		if (given && !pointers.size) pointers.set(given.id, { x: given.x, y: given.y });
		given = null;
		// Capturing would send the click to the plane, so a press on such a control captures only once it moves.
		if (!(ev.target instanceof Element && ev.target.closest('[data-pan]'))) viewport?.setPointerCapture(ev.pointerId);
		pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
		moved = 0;
		dragging = true;
		animate = false;
		if (pointers.size === 2) {
			const [p, q] = [...pointers.values()];
			pinchDist = Math.hypot(p.x - q.x, p.y - q.y);
		}
	}

	function onpointermove(ev: PointerEvent) {
		if (given?.id === ev.pointerId) given = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
		const prev = pointers.get(ev.pointerId);
		if (!prev) return;
		// The button was let go where the plane didn't hear it.
		if (ev.pointerType === 'mouse' && ev.buttons === 0) {
			onpointerup(ev);
			return;
		}
		const next = { x: ev.clientX, y: ev.clientY };
		pointers.set(ev.pointerId, next);
		if (pointers.size === 1) {
			moved += Math.abs(next.x - prev.x) + Math.abs(next.y - prev.y);
			if (moved > 6 && viewport && !viewport.hasPointerCapture(ev.pointerId)) viewport.setPointerCapture(ev.pointerId);
			view = { ...view, x: view.x + next.x - prev.x, y: view.y + next.y - prev.y };
		} else if (pointers.size === 2) {
			const [p, q] = [...pointers.values()];
			const dist = Math.hypot(p.x - q.x, p.y - q.y);
			const { left, top } = size();
			if (pinchDist > 0) view = zoomAt(view, dist / pinchDist, (p.x + q.x) / 2 - left, (p.y + q.y) / 2 - top);
			pinchDist = dist;
		}
	}

	/** Also when the plane loses the pointer. A button that hands it over to the plane, as a drag begins on it, loses it too: that drag goes on. */
	function onpointerup(ev: PointerEvent) {
		pointers.delete(ev.pointerId);
		if (given?.id === ev.pointerId) given = null;
		if (pointers.size < 2) pinchDist = 0;
		if (pointers.size === 0) dragging = false;
	}

	function onkeydown(ev: KeyboardEvent) {
		// Only when the plane itself has focus, so arrow keys still work in fields and menus.
		if (ev.target !== viewport) return;
		// The browser's own: it puts the page back to its usual size, as the app itself says to.
		if (ev.key === '0' && (ev.ctrlKey || ev.metaKey)) return;
		const step = ev.shiftKey ? 240 : 80;
		const k = ev.key;
		if (k === 'ArrowLeft') panBy(step, 0);
		else if (k === 'ArrowRight') panBy(-step, 0);
		else if (k === 'ArrowUp') panBy(0, step);
		else if (k === 'ArrowDown') panBy(0, -step);
		else if (k === '+' || k === '=') zoomBy(1.25);
		else if (k === '-' || k === '_') zoomBy(0.8);
		else if (k === '0') fit();
		else return;
		ev.preventDefault();
	}

	/** An older browser (one without overflow: clip) scrolls the plane itself to show what gets the focus out of view: that becomes a pan. */
	function unscroll() {
		if (!viewport) return;
		const { scrollLeft: x, scrollTop: y } = viewport;
		if (!x && !y) return;
		viewport.scrollTo(0, 0);
		setView({ ...view, x: view.x - x, y: view.y - y }, false);
	}

	// Dot grid in world space: spacing follows the zoom, with a coarser grid every fifth dot to show scale.
	// Zoomed out, every other dot drops (and again), so the dots never crowd together.
	const GRID = 32;
	const MIN_GAP = 28;
	const fine = $derived(GRID * view.k * 2 ** Math.max(0, Math.ceil(Math.log2(MIN_GAP / (GRID * view.k)))));
	const coarse = $derived(fine * 5);
	// The dots layer is a little larger than the screen and only moves (by the view's offset modulo
	// one coarse cell), so a drag never has the browser draw the dots again.
	const mod = (a: number, n: number) => ((a % n) + n) % n;
	const gridStyle = $derived(
		`--fine:${fine}px;--coarse:${coarse}px;--dot:${clampZoom(view.k) < 0.5 ? 1 : 1.5}px;transform:translate(${mod(view.x, coarse)}px, ${mod(view.y, coarse)}px)`
	);
</script>

<svelte:window onblur={reset} />

<!-- The plane is a focusable region: arrow keys pan, + and − zoom, 0 fits. Help text is linked with aria-describedby. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
	class="plane"
	class:dragging
	class:page-zoomed={pageZoom.on}
	bind:this={viewport}
	role="region"
	aria-label={label}
	aria-describedby={helpId}
	tabindex="0"
	{onwheel}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	onpointercancel={onpointerup}
	onlostpointercapture={(ev) => ev.target === viewport && onpointerup(ev)}
	{onkeydown}
	onscroll={unscroll}
	onpointerdowncapture={(ev) => {
		// A finger's drag ends without a click, so the next press, on a control too, must not count as its end.
		if (ev.isPrimary) moved = 0;
	}}
	onclickcapture={(ev) => {
		// A drag that ends over a meaning should not also open it. (A click from the keyboard ends no drag.)
		if (moved > 6 && ev.detail > 0) {
			ev.stopPropagation();
			ev.preventDefault();
			moved = 0;
		}
	}}
>
	<!-- The dots live on their own layer: their position changes at every step of a drag, and
	     on the plane itself that change would make the browser restyle everything inside it. -->
	<div class="dots" style={gridStyle} aria-hidden="true"></div>
	<div
		class="world"
		class:animate
		style="transform: translate({view.x}px, {view.y}px) scale({view.k})"
		ontransitionend={() => (animate = false)}
	>
		{@render children()}
	</div>
</div>
{#if overlay}{@render overlay()}{/if}

<style>
	.plane {
		position: absolute;
		inset: 0;
		overflow: hidden;
		/* Where the browser knows it: nothing can scroll the plane from the inside, so only the view moves it. */
		overflow: clip;
		touch-action: none;
		cursor: grab;
		/* Dragging across text on the canvas moves things; it never selects the text. */
		user-select: none;
		-webkit-user-select: none;
		background-color: var(--plane-bg);
	}
	.plane.page-zoomed {
		touch-action: pinch-zoom;
	}
	.dots {
		position: absolute;
		inset: calc(-1 * var(--coarse)) auto auto calc(-1 * var(--coarse));
		width: calc(100% + 2 * var(--coarse));
		height: calc(100% + 2 * var(--coarse));
		pointer-events: none;
		will-change: transform;
		background-image:
			radial-gradient(circle, var(--dot-strong) calc(var(--dot) + 0.6px), transparent calc(var(--dot) + 1px)),
			radial-gradient(circle, var(--dot-soft) var(--dot), transparent calc(var(--dot) + 0.5px));
		background-size:
			var(--coarse) var(--coarse),
			var(--fine) var(--fine);
		background-position:
			calc(var(--coarse) / 2) calc(var(--coarse) / 2),
			calc(var(--fine) / 2) calc(var(--fine) / 2);
	}
	.plane :global(textarea),
	.plane :global(input) {
		user-select: text;
		-webkit-user-select: text;
	}
	.plane.dragging {
		cursor: grabbing;
	}
	.plane:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: -3px;
	}
	.world {
		position: absolute;
		inset-block-start: 0;
		left: 0;
		width: 0;
		height: 0;
		transform-origin: 0 0;
		/* Left to right as CSS, not as a dir attribute: the attribute is written again at every
		   step of a drag, and each write restyles everything on the canvas. */
		direction: ltr;
	}
	.world.animate {
		transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	@media (prefers-reduced-motion: reduce) {
		.world.animate {
			transition: none;
		}
	}
	@media (forced-colors: active) {
		.dots {
			background-image: none;
		}
	}
</style>
