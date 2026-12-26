<script lang="ts" module>
	import type { EtyState } from '#lib/etymology.ts';
	import type { CardItem } from '#lib/cards.svelte.ts';
	/** A note, a shape, a tree or a card on the canvas, in world units. A line runs from (x, y) by (w, h). */
	export interface Extra {
		uid: string;
		kind: 'note' | 'square' | 'circle' | 'line' | 'ety' | 'card';
		x: number;
		y: number;
		w: number;
		h: number;
		text?: string;
		/** An etymology tree: the user's own copy and what they changed. Its (x, y) is the top-left corner. */
		ety?: EtyState;
		/** A word's or a meaning's card the person pressed open: it stays until they delete it. Its (x, y) is the top-left corner. */
		card?: CardItem;
		/** Things linked together share a group id: they move and resize as one. */
		g?: string;
	}
	export const EXTRA_SIZE: Record<Extra['kind'], { w: number; h: number }> = {
		note: { w: 240, h: 150 },
		square: { w: 220, h: 220 },
		circle: { w: 220, h: 220 },
		line: { w: 260, h: 0 },
		ety: { w: 320, h: 220 },
		card: { w: 320, h: 220 }
	};
	/** Placed by its top-left corner and measured once drawn; everything else but a line is placed by its middle. */
	export const byCorner = (e: Pick<Extra, 'kind'>) => e.kind === 'ety' || e.kind === 'card';
	/** A box around an extra, for fitting the canvas to the screen. */
	export function extraBox(e: Extra): { x: number; y: number; r: number } {
		if (byCorner(e)) return { x: e.x + e.w / 2, y: e.y + e.h / 2, r: Math.hypot(e.w, e.h) / 2 + 40 };
		if (e.kind === 'line') return { x: e.x + e.w / 2, y: e.y + e.h / 2, r: Math.hypot(e.w, e.h) / 2 + 20 };
		return { x: e.x, y: e.y, r: Math.hypot(e.w, e.h) / 2 };
	}
</script>

<script lang="ts">
	import { knobSize } from '#lib/canvas.ts';
	import { fill, t, type Locale } from '#lib/i18n.ts';

	/**
	 * Notes and shapes on the Canvas screen. Each has a grip that moves it (drag, or arrow keys),
	 * a knob that resizes it (or moves a line's end) and a button that removes it. Shapes let
	 * pointers through to what is under them, except at their handles.
	 */
	let {
		items,
		locale,
		k,
		onchange,
		oncommit,
		onremove,
		onsave,
		isSaved = () => false,
		onlink,
		onunlink,
		linkOf = () => 'none',
		selected = null
	}: {
		items: Extra[];
		locale: Locale;
		/** Zoom of the plane, to turn pointer moves into world units. */
		k: number;
		onchange: (uid: string, patch: Partial<Extra>) => void;
		oncommit: () => void;
		onremove: (uid: string) => void;
		/** Keeps a note on the Saved screen. */
		onsave?: (uid: string) => void;
		isSaved?: (e: Extra) => boolean;
		/** Pick this to link with other things, or unlink it. */
		onlink?: (uid: string) => void;
		/** Takes this thing out of its links. */
		onunlink?: (uid: string) => void;
		linkOf?: (e: Extra) => 'none' | 'linked' | 'picked';
		/** The shape picked with a press on its body: dragging it from anywhere moves it. */
		selected?: string | null;
	} = $props();

	const m = $derived(t(locale));
	const name = (e: Extra) =>
		e.kind === 'note' ? m.note : e.kind === 'square' ? m.shapeSquare : e.kind === 'circle' ? m.shapeCircle : m.shapeLine;

	type Drag = { uid: string; mode: 'move' | 'size'; /** Which edges are held: -1 left or top, 1 right or bottom. */ ex: number; ey: number; pid: number; sx: number; sy: number; o: Extra; /** Held by its body, where a second finger zooms the canvas. */ body?: boolean };
	let drag: Drag | null = null;
	const EDGES: [string, number, number][] = [
		['n', 0, -1],
		['s', 0, 1],
		['w', -1, 0],
		['e', 1, 0],
		['nw', -1, -1],
		['ne', 1, -1],
		['sw', -1, 1]
	];

	function start(e: Extra, mode: Drag['mode'], ev: PointerEvent, ex = 1, ey = 1) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element | null)?.setPointerCapture?.(ev.pointerId);
		drag = { uid: e.uid, mode, ex, ey, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, o: { ...e } };
	}
	/** Starts moving a shape from a press anywhere on it. */
	export function grab(uid: string, ev: PointerEvent) {
		const e = items.find((x) => x.uid === uid);
		if (!e) return;
		start(e, 'move', ev);
		if (drag) drag.body = true;
	}
	/** A second finger came down while one was moving a shape by its body: the two zoom instead, and nothing has moved. */
	function second(ev: PointerEvent) {
		if (!drag?.body || ev.pointerId === drag.pid) return;
		onchange(drag.uid, { x: drag.o.x, y: drag.o.y });
		end();
	}
	/** An edge or a corner dragged: that side follows the pointer, and the side across from it stays. */
	function sized(o: Extra, ex: number, ey: number, dx: number, dy: number): Partial<Extra> {
		const w = ex ? Math.max(60, Math.round(o.w + dx * ex)) : o.w;
		const h = ey ? Math.max(40, Math.round(o.h + dy * ey)) : o.h;
		return { w, h, x: Math.round(o.x + ((w - o.w) / 2) * ex), y: Math.round(o.y + ((h - o.h) / 2) * ey) };
	}
	function move(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		if (ev.pointerType === 'mouse' && ev.buttons === 0) return end();
		const dx = (ev.clientX - drag.sx) / k;
		const dy = (ev.clientY - drag.sy) / k;
		const o = drag.o;
		if (drag.mode === 'move') onchange(drag.uid, { x: Math.round(o.x + dx), y: Math.round(o.y + dy) });
		else if (o.kind === 'line') onchange(drag.uid, { w: Math.round(o.w + dx), h: Math.round(o.h + dy) });
		else onchange(drag.uid, sized(o, drag.ex, drag.ey, dx, dy));
	}
	function end() {
		if (!drag) return;
		drag = null;
		oncommit();
	}

	function keys(e: Extra, mode: Drag['mode'], ev: KeyboardEvent) {
		const step = ev.shiftKey ? 80 : 20;
		const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
		const v = d[ev.key];
		if (!v) return;
		ev.preventDefault();
		if (mode === 'move') onchange(e.uid, { x: e.x + v[0], y: e.y + v[1] });
		else if (e.kind === 'line') onchange(e.uid, { w: e.w + v[0], h: e.h + v[1] });
		else onchange(e.uid, sized(e, 1, 1, v[0], v[1]));
		oncommit();
	}
</script>

<svelte:window onpointerdown={second} onpointermove={move} onpointerup={end} onpointercancel={end} />

<div class="extras" data-no-pan>
	{#each items as e (e.uid)}
		{#if e.kind === 'line'}
			{@const x0 = Math.min(e.x, e.x + e.w) - 12}
			{@const y0 = Math.min(e.y, e.y + e.h) - 12}
			<svg
				class="line"
				class:picked={linkOf(e) === 'picked'}
				style="transform: translate({x0}px, {y0}px); width: {Math.abs(e.w) + 24}px; height: {Math.abs(e.h) + 24}px"
				aria-hidden="true"
			>
				{#if linkOf(e) === 'picked'}<line class="halo" x1={e.x - x0} y1={e.y - y0} x2={e.x + e.w - x0} y2={e.y + e.h - y0} />{/if}
				<line x1={e.x - x0} y1={e.y - y0} x2={e.x + e.w - x0} y2={e.y + e.h - y0} />
			</svg>
			<div class="handles" data-pick="x:{e.uid}" style="transform: translate({e.x}px, {e.y}px)">
				<button
					type="button"
					class="grip"
					aria-label={fill(m.moveItem, { a: name(e) })}
					onpointerdown={(ev) => (onlink ? (ev.preventDefault(), onlink(e.uid)) : start(e, 'move', ev))}
					onclick={(ev) => onlink && ev.detail === 0 && onlink(e.uid)}
					aria-pressed={onlink ? linkOf(e) === 'picked' : undefined}
					onkeydown={(ev) => !onlink && keys(e, 'move', ev)}
				>
					<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"
						><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg
					>
				</button>
				<button type="button" class="remove" aria-label={fill(m.removeItem, { a: name(e) })} onclick={() => onremove(e.uid)}>
					<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
						><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg
					>
				</button>
			</div>
			<button
				type="button"
				class="knob"
				style="transform: translate({e.x + e.w}px, {e.y + e.h}px) translate(-50%, -50%); --kn: {knobSize(k, Math.hypot(e.w, e.h))}px"
				aria-label={fill(m.lineEnd, { a: name(e) })}
				onpointerdown={(ev) => start(e, 'size', ev)}
				onkeydown={(ev) => keys(e, 'size', ev)}
			></button>
		{:else}
			<div
				class="box {e.kind}"
				data-pick="x:{e.uid}"
				class:picked={linkOf(e) === 'picked'}
				class:selected={selected === e.uid}
				style="transform: translate({e.x - e.w / 2}px, {e.y - e.h / 2}px); width: {e.w}px; height: {e.h}px"
			>
				<div class="handles top">
					<button
						type="button"
						class="grip"
						aria-label={fill(m.moveItem, { a: name(e) })}
						onpointerdown={(ev) => (onlink ? (ev.preventDefault(), onlink(e.uid)) : start(e, 'move', ev))}
					onclick={(ev) => onlink && ev.detail === 0 && onlink(e.uid)}
					aria-pressed={onlink ? linkOf(e) === 'picked' : undefined}
						onkeydown={(ev) => !onlink && keys(e, 'move', ev)}
					>
						<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"
							><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg
						>
					</button>
					{#if e.kind === 'note' && onsave}
						{@const done = isSaved(e)}
						<button
							type="button"
							class="save"
							class:done
							aria-pressed={done}
							aria-label={done ? m.saved : m.saveNote}
							title={done ? m.saved : m.saveNote}
							disabled={!e.text?.trim()}
							onclick={() => onsave(e.uid)}
						>
							<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
								><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={done ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" /></svg
							>
						</button>
					{/if}
					{#if linkOf(e) === 'linked'}<button type="button" class="chain chain-btn" title={fill(m.unlinkOne, { a: name(e) })} aria-label={fill(m.unlinkOne, { a: name(e) })} onclick={() => onunlink?.(e.uid)}><svg class="c-ic" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg><svg class="c-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg></button>{/if}
					<button type="button" class="remove" aria-label={fill(m.removeItem, { a: name(e) })} onclick={() => onremove(e.uid)}>
						<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"
							><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg
						>
					</button>
				</div>
				{#if e.kind === 'note'}
					<textarea
						aria-label={m.note}
						placeholder={m.notePlaceholder}
						dir="auto"
						value={e.text ?? ''}
						oninput={(ev) => onchange(e.uid, { text: ev.currentTarget.value })}
						onchange={oncommit}
					></textarea>
				{/if}
				<!-- Its border resizes it, held anywhere; the knob is the keyboard way. -->
				{#each EDGES as [cls, ex, ey] (cls)}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<span class="edge {cls}" aria-hidden="true" onpointerdown={(ev) => start(e, 'size', ev, ex, ey)}></span>
				{/each}
				<button
					type="button"
					class="knob corner"
					style="--kn: {knobSize(k, Math.max(e.w, e.h))}px"
					aria-label={fill(m.resizeItem, { a: name(e) })}
					onpointerdown={(ev) => start(e, 'size', ev)}
					onkeydown={(ev) => keys(e, 'size', ev)}
				></button>
			</div>
		{/if}
	{/each}
</div>

<style>
	.extras {
		display: contents;
	}
	.box,
	.line,
	.handles,
	.knob {
		position: absolute;
		left: 0;
		top: 0;
	}
	.line {
		/* The layer has no width of its own, and a picture is never wider than what holds it. */
		max-width: none;
		overflow: visible;
		pointer-events: none;
	}
	.line line {
		stroke: var(--text);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.line .halo {
		stroke: color-mix(in srgb, var(--accent) 65%, transparent);
		stroke-width: 13;
	}
	.box {
		box-sizing: border-box;
		pointer-events: none;
	}
	.box.square,
	.box.circle {
		border: 3px solid var(--muted);
	}
	.box.circle {
		border-radius: 50%;
	}
	.box.note {
		display: flex;
		pointer-events: auto;
		padding: 0.4rem;
		background: color-mix(in srgb, var(--note-border) 16%, var(--surface));
		border: 1px solid var(--note-border);
		border-radius: var(--radius);
		box-shadow: 0 6px 18px var(--shadow);
	}
	textarea {
		flex: 1;
		min-width: 0;
		padding: 0.35rem 0.45rem;
		border: 0;
		background: transparent;
		color: var(--text);
		font: inherit;
		font-size: 15px;
		line-height: 1.45;
		resize: none;
	}
	textarea:focus-visible {
		outline: 3px solid var(--focus);
	}
	.handles {
		display: flex;
		gap: 0.2rem;
		pointer-events: auto;
		transform-origin: 0 0;
	}
	.handles.top {
		left: 50%;
		top: 0;
		transform: translate(-50%, -115%);
	}
	.grip,
	.remove {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		cursor: grab;
		touch-action: none;
	}
	.remove,
	.save {
		cursor: pointer;
	}
	.save {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		pointer-events: auto;
	}
	.save.done {
		color: var(--accent);
		border-color: var(--accent);
	}
	.box.picked {
		outline: 3px solid var(--accent);
		outline-offset: 4px;
	}
	.chain {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		color: var(--accent);
	}
	.save:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
	.grip:hover,
	.save:hover:not(:disabled),
	.remove:hover {
		background: var(--chip-bg);
	}
	.save:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.knob {
		width: var(--kn, 18px);
		height: var(--kn, 18px);
		padding: 0;
		border: calc(var(--kn, 18px) * 0.12) solid var(--text);
		border-radius: 50%;
		background: var(--surface);
		pointer-events: auto;
		cursor: nwse-resize;
		touch-action: none;
	}
	.box.selected {
		border-color: var(--accent);
	}
	.edge {
		position: absolute;
		pointer-events: auto;
		touch-action: none;
		--e: 12px;
	}
	/* A circle is only at the middle of its box's sides, so its edges are short there. */
	.edge.n,
	.edge.s {
		inset-inline: 8px;
		height: var(--e);
		cursor: ns-resize;
	}
	.edge.w,
	.edge.e {
		inset-block: 8px;
		width: var(--e);
		cursor: ew-resize;
	}
	.edge.n {
		top: calc(var(--e) / -2);
	}
	.edge.s {
		bottom: calc(var(--e) / -2);
	}
	.edge.w {
		left: calc(var(--e) / -2);
	}
	.edge.e {
		right: calc(var(--e) / -2);
	}
	.circle .edge.n,
	.circle .edge.s {
		inset-inline: 36%;
	}
	.circle .edge.w,
	.circle .edge.e {
		inset-block: 36%;
	}
	.edge.nw,
	.edge.ne,
	.edge.sw {
		width: 16px;
		height: 16px;
		cursor: nwse-resize;
	}
	.edge.nw {
		left: -8px;
		top: -8px;
	}
	.edge.ne {
		right: -8px;
		top: -8px;
		cursor: nesw-resize;
	}
	.edge.sw {
		left: -8px;
		bottom: -8px;
		cursor: nesw-resize;
	}
	.circle .edge.nw,
	.circle .edge.ne,
	.circle .edge.sw {
		display: none;
	}
	.knob.corner {
		left: auto;
		top: auto;
		right: calc(var(--kn, 18px) / -2);
		bottom: calc(var(--kn, 18px) / -2);
	}
	.grip:focus-visible,
	.remove:focus-visible,
	.knob:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
</style>
