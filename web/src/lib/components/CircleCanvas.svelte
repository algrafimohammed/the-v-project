<script lang="ts" module>
	/** One thing on such a canvas, by the key it has in the layout. */
	export interface CanvasItem {
		name: string;
		c: string;
		/** Filled, as something switched on; a circle that is off has only its edge. */
		on?: boolean;
		/** What a press does: the circle opens where it stands, a note opens beside it, it is a link, or it is chosen. */
		act: 'grow' | 'note' | 'link' | 'pick';
		href?: string;
		/** The note it opens, when it isn't its own. */
		note?: string;
		/** Its note is a long text, in a big note. */
		big?: boolean;
		dashed?: boolean;
	}
</script>

<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { between, boundsOf, push, relax, type Body, type Laid } from '#lib/circle-canvas.ts';
	import { fill, LOCALE_DIR, t, type Locale } from '#lib/i18n.ts';
	import { CIRCLE_CANVAS } from '#lib/i18n-circle-canvas.ts';
	import type { View } from '#lib/layout.ts';
	import { ms, pop } from '#lib/motion.ts';
	import { zoomStep } from '#lib/rings.ts';
	import Plane from './Plane.svelte';
	import ZoomBar from './ZoomBar.svelte';

	/**
	 * A canvas of circles and notes that say something about the app itself. Each circle can be pressed, moved by
	 * the symbol on its edge, resized by the dot and hidden by the ×; the others step aside, so that no two
	 * overlap. None of that is kept: the button at the top right, or coming back later, shows it as it was at first.
	 */
	let {
		locale,
		label,
		layout,
		items,
		fitKey = '',
		start,
		top = 64,
		bottom = 28,
		hiddenText,
		circle,
		note,
		sheet,
		plain,
		chrome,
		onleave,
		onpick
	}: {
		locale: Locale;
		label: string;
		/** Where everything stands at first in a room this large; the heights are those the notes' words take. */
		layout: (w: number, h: number, heights: Record<string, number>) => Laid;
		items: Record<string, CanvasItem>;
		/** When this changes, the canvas shows other things and is fitted to the screen again. */
		fitKey?: string;
		/** The circle whose note is open from the start. */
		start?: string;
		/** Room kept free for what floats at the top and the bottom. */
		top?: number;
		bottom?: number;
		/** Said after a circle is hidden. */
		hiddenText?: string;
		/** What a circle holds when it is d pixels wide on the screen. */
		circle: Snippet<[key: string, d: number, open: boolean]>;
		/** The words of the note a circle opens. */
		note?: Snippet<[key: string]>;
		/** The words of a note that is there from the start. */
		sheet?: Snippet<[key: string]>;
		/** Everything in plain text, for a browser without scripts and for search engines. */
		plain?: Snippet;
		/** What floats over the canvas. */
		chrome?: Snippet;
		/** A circle that is a link was followed. */
		onleave?: () => void;
		/** A circle that stands for a choice was pressed. */
		onpick?: (key: string) => void;
	} = $props();
	const m = $derived(t(locale));
	const w = $derived(CIRCLE_CANVAS[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	let stage = $state({ w: 0, h: 0 });
	let view = $state<View>({ x: 0, y: 0, k: 1 });
	let plane: Plane | undefined = $state();
	const k = $derived(zoomStep(view.k));

	/* ---- The first words, once ---- */
	const TIP = 'circle-canvas-tip';
	const first = () => {
		try {
			return typeof localStorage !== 'undefined' && localStorage.getItem(TIP) !== '1';
		} catch {
			return true;
		}
	};
	let tip = $state(first());
	/** On a phone the zoom buttons take the bottom; on a wide screen, only the first words do, which lie along it. */
	const low = $derived(tip || stage.w <= 700 ? Math.max(bottom, 58) : bottom);

	/* ---- Where everything stands ---- */
	let heights = $state<Record<string, number>>({});
	const laid = $derived(layout(Math.max(280, stage.w - 48), Math.max(240, stage.h - top - low - 48), heights));
	/** What the person changed: places, sizes, and what is hidden. */
	let put = $state<Record<string, { x: number; y: number }>>({});
	let sizes = $state<Record<string, number>>({});
	let gone = $state<string[]>([]);
	const changed = $derived(!!gone.length || !!Object.keys(put).length || !!Object.keys(sizes).length);
	const base = $derived<Body[]>(
		[...laid.discs, ...laid.sheets, ...laid.heads]
			.filter((b) => !gone.includes(b.key))
			.map((b) => ({ key: b.key, x: put[b.key]?.x ?? b.x, y: put[b.key]?.y ?? b.y, ...(b.r !== undefined ? { r: sizes[b.key] ?? b.r } : { w: b.w, h: b.h }) }))
	);
	/** What the pointer holds right now, where it is and as large as it is. */
	let held = $state<{ key: string; x: number; y: number; r?: number } | null>(null);
	const settled = $derived(held || changed ? relax(base.map((b) => (held?.key === b.key ? { ...b, x: held.x, y: held.y, ...(held.r ? { r: held.r } : {}) } : b)), new Set(held ? [held.key] : [])) : base);

	/** The circle opened where it stands, with the size it has then, and the open note. Neither is a change to the canvas. */
	let grown = $state<{ key: string; r: number } | null>(null);
	let open = $state<{ key: string; item: string; name: string; x: number; y: number; w: number; h: number; scale: number } | null>(null);
	const placed = $derived.by(() => {
		// An open note lies over the canvas, as a sheet of paper would: if everything made room for it, half would leave the screen.
		if (!grown) return settled;
		return relax(settled.map((b) => (b.key === grown!.key ? { ...b, r: Math.max(b.r!, grown!.r) } : b)), new Set([held?.key ?? '', grown.key]));
	});
	const at = $derived(Object.fromEntries(placed.map((b) => [b.key, b])));
	const shown = <T extends { key: string }>(list: T[]) => list.filter((d) => at[d.key]);

	/** Keeps where everything has come to stand. */
	const keep = (list: Body[]) => (put = { ...put, ...Object.fromEntries(list.map((b) => [b.key, { x: b.x, y: b.y }])) });

	/* ---- Moving and resizing ---- */
	let grip: { key: string; pid: number; x: number; y: number; from: Body; size: boolean } | null = null;
	function down(key: string, ev: PointerEvent, size = false) {
		if ((ev.pointerType === 'mouse' && ev.button !== 0) || (ev.target as Element).closest('.x')) return;
		(ev.currentTarget as Element).setPointerCapture(ev.pointerId);
		grip = { key, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, from: key === 'note:' ? { key, x: open!.x, y: open!.y } : at[key], size };
	}
	const least = 26;
	function move(ev: PointerEvent) {
		if (grip?.pid !== ev.pointerId) return;
		const dx = (ev.clientX - grip.x) / view.k;
		const dy = (ev.clientY - grip.y) / view.k;
		if (!held && Math.hypot(dx, dy) * view.k < 4) return;
		const { key, from } = grip;
		if (key === 'note:') return void (open = open && { ...open, x: from.x + dx, y: from.y + dy });
		// The size follows how far the dot is from the middle.
		if (grip.size) held = { key, x: from.x, y: from.y, r: clampR(from.r! + (dx + dy) * Math.SQRT1_2) };
		else held = { key, x: from.x + dx, y: from.y + dy };
		if (grown?.key === key && grip.size) grown = null;
	}
	const clampR = (r: number) => Math.max(least / Math.min(1, view.k), Math.min(420, r));
	function up(ev: PointerEvent) {
		if (grip?.pid !== ev.pointerId) return;
		const h = held;
		grip = null;
		if (h && ev.type === 'pointerup') {
			const now = settled.map((b) => ({ ...b }));
			if (h.r) sizes = { ...sizes, [h.key]: h.r };
			keep(now);
			told = '';
		}
		held = null;
	}
	function moveKey(key: string, ev: KeyboardEvent) {
		const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
		if (!by) return;
		ev.preventDefault();
		const step = (ev.shiftKey ? 80 : 20) / view.k;
		if (key === 'note:') return void (open = open && { ...open, x: open.x + by[0] * step, y: open.y + by[1] * step });
		keep(relax(settled.map((b) => (b.key === key ? { ...b, x: b.x + by[0] * step, y: b.y + by[1] * step } : b)), new Set([key])));
		told = '';
	}
	function sizeKey(key: string, ev: KeyboardEvent) {
		const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
		if (!by) return;
		ev.preventDefault();
		const now = at[key].r!;
		const r = clampR(now * (1 + by * (ev.shiftKey ? 0.3 : 0.1)));
		if (grown?.key === key) grown = null;
		sizes = { ...sizes, [key]: r };
		keep(relax(settled.map((b) => (b.key === key ? { ...b, r } : b)), new Set([key])));
		told = '';
	}
	/** Takes a circle or a note off the canvas; what it stands for is left as it is. */
	async function hide(key: string) {
		const order = [...laid.discs, ...laid.sheets].map((d) => d.key).filter((o) => !gone.includes(o));
		const next = order[order.indexOf(key) + 1] ?? order[order.indexOf(key) - 1];
		if (open?.item === key) open = null;
		if (grown?.key === key) grown = null;
		gone = [...gone, key];
		told = hiddenText ?? w.hidden;
		await tick();
		root?.querySelector<HTMLElement>(`[data-key="${next}"] :is(.whole, .x)`)?.focus({ preventScroll: true });
	}

	/* ---- The button that puts it all back ---- */
	let told = $state('');
	/** Its hint shows by itself for a while each time there is something new to put back. */
	let hinting = $state(false);
	let hintTimer: ReturnType<typeof setTimeout>;
	$effect(() => {
		void [put, sizes, gone];
		if (!changed) return;
		hinting = true;
		clearTimeout(hintTimer);
		hintTimer = setTimeout(() => (hinting = false), 6000);
		if (tip) tipDone();
	});
	export async function reset(smooth = true) {
		put = {};
		sizes = {};
		gone = [];
		open = grown = null;
		told = '';
		hinting = false;
		await tick();
		plane?.fit(smooth);
		if (start) openNote(start, undefined, false);
	}
	async function putBack() {
		await reset();
		// The button is gone: the keyboard goes on from the canvas.
		root?.querySelector<HTMLElement>('.plane')?.focus({ preventScroll: true });
	}

	/* ---- The view: fitted at first, and again when the room changes, as long as nothing was moved ---- */
	let fitted = '';
	let showing = '';
	let fittedAt = 0;
	$effect(() => {
		const key = `${fitKey}|${stage.w}|${stage.h}|${top}|${low}`;
		void laid.bounds;
		if (!stage.w || !plane) return;
		const first = key !== fitted;
		if (fitKey !== showing) {
			showing = fitKey;
			// Other things on the canvas: nothing of what was changed on it holds for them.
			untrack(() => {
				if (changed) (put = {}), (sizes = {}), (gone = []);
				grown = null;
				if (open && !laid.discs.some((d) => d.key === open?.item)) open = null;
			});
		}
		if (first) {
			fittedAt = performance.now();
			fitted = key;
			heightsKnown = false;
		}
		// The notes' heights are known only once they show.
		if (first || performance.now() - fittedAt < 500)
			tick().then(() => {
				if (changed) return;
				// Someone who already opened something is looking at it: the canvas stays there.
				if (grown || (open && open.item !== start)) return void (first && open && plane?.ensure(boundsOf([open])));
				plane?.fit(false);
			});
	});
	let heightsKnown = $state(false);
	$effect(() => {
		if (stage.w && !heightsKnown) requestAnimationFrame(() => requestAnimationFrame(() => (heightsKnown = true)));
	});

	/* ---- Opening ---- */
	let root: HTMLElement | undefined = $state();
	let noteEl: HTMLElement | undefined = $state();
	const room = $derived({ w: stage.w - 24, h: stage.h - top - Math.max(24, low - 8) });
	/** The notes' heights are measured and everything stands where it stays. */
	async function ready() {
		for (let i = 0; i < 40 && (!plane || !stage.w || !heightsKnown); i++) await new Promise((r) => setTimeout(r, 25));
		await tick();
	}
	async function press(key: string) {
		// A press before that would open a note where its circle no longer is.
		if (!heightsKnown) await ready();
		if (tip) tipDone();
		const it = items[key];
		if (it.act === 'pick') return onpick?.(key);
		if (it.act === 'grow') {
			open = null;
			if (grown?.key === key) return void (grown = null);
			grown = { key, r: Math.min(264, room.w, room.h) / 2 / view.k };
			await tick();
			const b = at[key];
			plane?.ensure(boundsOf([b], 22 / view.k));
		} else openNote(key);
	}
	/** Where the words on an arrow are, whose note they open. */
	const onArrow = (key: string): Body | undefined => {
		const l = links.find((x) => x.label && x.open === key);
		return l && { key, x: (l.x0 + l.x1) / 2, y: (l.y0 + l.y1) / 2, r: 16 };
	};
	async function openNote(key: string, as?: { key: string; name: string }, focus = true) {
		if (open && open.item === key && open.key === (as?.key ?? items[key].note ?? key)) return void close();
		if (!as) grown = null;
		const it = items[key];
		const z = view.k;
		const d = (as ? placed : settled).find((b) => b.key === key) ?? onArrow(key);
		if (!d) return;
		const wide = Math.min(it.big ? 760 : 360, room.w);
		const nw = wide / z;
		const r = d.r ?? 0;
		// Beside its circle, on the side where it covers least; on a phone under it.
		const beside = (side: number) => ({ key: '', x: d.x + side * (r + 26 / z + nw / 2), y: d.y, w: nw, h: Math.min(300, room.h) / z });
		const covers = (side: number) => settled.filter((b) => b.key !== key && push(beside(side), b, 0)).length;
		const side = stage.w < wide + r * z * 2 + 70 ? 0 : covers(1) === covers(-1) ? (view.x + d.x * z < stage.w / 2 ? 1 : -1) : covers(1) < covers(-1) ? 1 : -1;
		const x = side ? beside(side).x : Math.min(Math.max(d.x, (12 - view.x) / z + nw / 2), (stage.w - 12 - view.x) / z - nw / 2);
		open = { key: as?.key ?? it.note ?? key, item: key, name: as?.name ?? it.name, x, y: d.y, w: nw, h: 120 / z, scale: 1 / z };
		await tick();
		if (!open || !noteEl) return;
		const h = noteEl.offsetHeight / z;
		open.h = h;
		open.y = side ? d.y : d.y + r + 26 / z + h / 2;
		await tick();
		// Its circle stays in view with it where both fit; otherwise the whole note comes first.
		const both = boundsOf([{ ...open }, { ...d }]);
		const fits = (both.y1 - both.y0) * z <= stage.h - top - low - 16 && (both.x1 - both.x0) * z <= stage.w - 32;
		plane?.ensure(it.big || !fits ? boundsOf([{ ...open }]) : both);
		if (focus) noteEl?.focus({ preventScroll: true });
	}
	/** Another note beside a circle, asked for from inside it. */
	export const show = (key: string, note: string, name: string) => openNote(key, { key: note, name });
	function close() {
		const item = open?.item;
		open = null;
		if (item) root?.querySelector<HTMLElement>(`.disc[data-key="${item}"] .whole, [data-open="${item}"]`)?.focus({ preventScroll: true });
	}
	/** Escape closes what is open first. True when it did. */
	export function escape(): boolean {
		if (open) close();
		else if (grown) grown = null;
		else return false;
		return true;
	}
	/** Goes to a circle and opens what it opens. */
	export async function go(key: string) {
		await ready();
		const d = at[key];
		if (!d) return;
		plane?.ensure(boundsOf([d], 20));
		await new Promise((r) => setTimeout(r, ms(230)));
		if (open?.item !== key && grown?.key !== key) press(key);
	}
	let started = false;
	$effect(() => {
		if (!start || started || !heightsKnown || !plane) return;
		started = true;
		openNote(start, undefined, false);
	});
	/** A press beside everything closes what is open. */
	function away(ev: MouseEvent) {
		if (ev.target instanceof Element && ev.target.matches('.plane, .world, .dots')) open = grown = null;
	}

	function tipDone() {
		tip = false;
		try {
			localStorage.setItem(TIP, '1');
		} catch {
			/* private mode */
		}
	}

	/** The circle whose symbols the Tab key goes to: the one being used. */
	let used = $state('');
	const px = (v: number) => `${Math.round(v * 10) / 10}px`;
	const z = $derived(1 / k);
	const glide = (key: string) => (held?.key === key || grip?.key === key ? '' : 'glide');
	const links = $derived(
		laid.links.flatMap((l) => {
			const a = at[l.from];
			const b = at[l.to];
			const e = a && b ? between(a, b) : null;
			return e ? [{ ...l, ...e }] : [];
		})
	);
	const from = $derived(open ? (at[open.item] ?? onArrow(open.item)) : undefined);
	const tied = $derived(open && from ? between(from, { key: '', x: open.x, y: open.y, w: open.w, h: open.h }, 2) : null);
</script>

{#snippet cross(size: number)}<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>{/snippet}
{#snippet arrows()}<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}

{#snippet mover(key: string, name: string, tabs: boolean)}
	<button type="button" class="grip" tabindex={tabs ? 0 : -1} title={fill(w.move, { a: name })} aria-label={fill(w.move, { a: name })} onpointerdown={(ev) => down(key, ev)} onpointermove={move} onpointerup={up} onpointercancel={up} onkeydown={(ev) => moveKey(key, ev)}>{@render arrows()}</button>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="stage" dir="ltr" bind:this={root} bind:clientWidth={stage.w} bind:clientHeight={stage.h} onclick={away} style="--z: {z}">
	{#if plain}<noscript>{@render plain()}</noscript>{/if}
	{#if stage.w}
		<Plane bind:this={plane} bind:view bounds={laid.bounds} fitKey="{label}|{fitKey}" {label} helpId="cc-help" insetTop={top} insetBottom={low}>
			<svg class="lines" aria-hidden="true" focusable="false">
				<defs>
					<marker id="cc-end" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto"><path d="M2 1.500L10 6 2 10.500" fill="none" stroke="context-stroke" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" /></marker>
				</defs>
				{#each links as l (l.from + l.to)}<path class={l.kind} class:unsure={l.unsure} d="M{l.x0} {l.y0}L{l.x1} {l.y1}" style="--c: {l.c ?? 'var(--both)'}" marker-end={l.kind === 'arrow' ? 'url(#cc-end)' : undefined} />{/each}
				{#if tied}<path class="tie" d="M{tied.x0} {tied.y0}L{tied.x1} {tied.y1}" />{/if}
			</svg>
			{#each shown(laid.heads) as h (h.key)}
				{@const p = at[h.key]}
				<h3 class={glide(h.key)} {dir} style="transform: translate({px(p.x)}, {px(p.y)}) translate(-50%, -50%)">{h.text}</h3>
			{/each}
			{#each shown(laid.sheets) as s (s.key)}
				{@const p = at[s.key]}
				{@const name = items[s.key].name}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div role="group" class="note sheet {glide(s.key)}" class:held={held?.key === s.key} {dir} data-key={s.key} aria-label={name} bind:offsetHeight={heights[s.key]} onfocusin={(ev) => ((used = s.key), plane?.reveal(ev.target as Element))} style="transform: translate({px(p.x - s.w / 2)}, {px(p.y - p.h! / 2)}); width: {px(s.w)}; --c: {items[s.key].c}">
					<div class="n-top"><b>{name}</b><span class="n-tools">{@render mover(s.key, name, true)}<button type="button" class="x" title={fill(w.hide, { a: name })} aria-label={fill(w.hide, { a: name })} onclick={() => hide(s.key)}>{@render cross(15)}</button></span></div>
					{@render sheet?.(s.key)}
				</div>
			{/each}
			{#each shown(laid.discs) as d (d.key)}
				{@const it = items[d.key]}
				{@const p = at[d.key]}
				{@const r = p.r!}
				{@const D = r * 2 * k}
				{@const isOpen = grown?.key === d.key || (open?.item === d.key && it.act === 'note')}
				{@const tabs = used === d.key}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div
					class="disc {glide(d.key)}"
					class:on={it.on ?? true}
					class:open={isOpen}
					class:held={held?.key === d.key}
					class:dashed={it.dashed}
					class:under={!!open && open.item !== d.key}
					data-key={d.key}
					style="transform: translate({px(p.x - r)}, {px(p.y - r)}); width: {px(r * 2)}; height: {px(r * 2)}; --c: {it.c}"
					onfocusin={(ev) => ((used = d.key), plane?.reveal(ev.target as Element))}
				>
					{#if it.act === 'link'}
						<a class="whole" data-no-pan href={it.href} onclick={onleave} aria-label={it.name} title={D < 90 ? it.name : undefined}></a>
					{:else}
						<button type="button" class="whole" data-pan aria-label={it.name} aria-expanded={it.act === 'pick' ? undefined : isOpen} aria-pressed={it.act === 'pick' ? !!it.on : undefined} title={D < 90 ? it.name : undefined} onclick={() => press(d.key)}></button>
					{/if}
					<div class="in" {dir} style="width: {px(D)}; height: {px(D)}">{@render circle(d.key, D, grown?.key === d.key)}</div>
					<!-- What changes the circle is on its edge, as on the app's other canvases. -->
					<div class="tools" data-no-pan>
						{@render mover(d.key, it.name, tabs)}
						<button type="button" class="x" tabindex={tabs ? 0 : -1} title={fill(w.hide, { a: it.name })} aria-label={fill(w.hide, { a: it.name })} onclick={() => hide(d.key)}>{@render cross(15)}</button>
					</div>
					<div
						class="knob"
						role="slider"
						tabindex={tabs ? 0 : -1}
						title={fill(w.size, { a: it.name })}
						aria-label={fill(w.size, { a: it.name })}
						aria-valuemin="10"
						aria-valuemax="500"
						aria-valuenow={Math.round((r / d.r) * 100)}
						aria-valuetext="{Math.round((r / d.r) * 100)}%"
						data-no-pan
						onpointerdown={(ev) => down(d.key, ev, true)}
						onpointermove={move}
						onpointerup={up}
						onpointercancel={up}
						onkeydown={(ev) => sizeKey(d.key, ev)}
					></div>
				</div>
			{/each}
			{#each links.filter((l) => l.label) as l (l.from + l.to)}
				<button type="button" class="label glide" disabled={!l.open} class:unsure={l.unsure} {dir} data-open={l.open} aria-expanded={open?.item === l.open} style="transform: translate({px((l.x0 + l.x1) / 2)}, {px((l.y0 + l.y1) / 2)}) translate(-50%, -50%); max-width: {Math.max(84, Math.hypot(l.x1 - l.x0, l.y1 - l.y0) - 8)}px" onclick={() => l.open && openNote(l.open)}>{l.label}</button>
			{/each}
			{#if open}
				{@const o = open}
				{@const it = items[o.item]}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<div class="note out" class:big={it.big} bind:this={noteEl} tabindex="-1" role="group" aria-label={o.name} {dir} data-no-pan data-scroll style="transform: translate({px(o.x - o.w / 2)}, {px(o.y - o.h / 2)}) scale({o.scale}); width: {px(o.w / o.scale)}; max-height: {px(room.h - 16)}; --c: {it.c}">
					<div class="n-top"><b>{o.name}</b><span class="n-tools">{@render mover('note:', o.name, true)}<button type="button" class="x" aria-label={m.close} title={m.close} onclick={close}>{@render cross(15)}</button></span></div>
					{#key o.key}{@render note?.(o.key)}{/key}
				</div>
			{/if}
		</Plane>
	{/if}
	<p id="cc-help" class="sr-only" {dir}>{m.planeHelp}</p>

	{@render chrome?.()}
	{#if changed}
		<div class="controls back-to" data-no-pan transition:pop={{ from: 'top right' }}>
			<div class="cluster">
				<button type="button" class="ctl icon" aria-label={w.reset} aria-describedby={told ? 'cc-told' : undefined} onclick={putBack} onpointerenter={() => (hinting = true)} onpointerleave={() => (hinting = false)} onfocus={() => (hinting = true)} onblur={() => (hinting = false)}>
					<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" focusable="false"><path d="M19 12a7 7 0 1 1-2.300-5.200M19.500 3.500v4.500H15" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" /></svg>
				</button>
			</div>
			{#if hinting}<p class="hint-say" {dir} style="margin-top: {Math.max(0, top - 64)}px" transition:pop={{ from: 'top right' }}>{#if told}<span id="cc-told">{told}</span>{' '}{/if}<b>{w.reset}</b></p>{/if}
		</div>
	{/if}
	<p class="sr-only" role="status" {dir}>{told}</p>
	{#if tip && stage.w}
		<div class="note tip" {dir} transition:pop={{ from: 'bottom' }}>
			<p>{w.tip}</p>
			<button type="button" class="x" aria-label={m.dismissHint} onclick={tipDone}>{@render cross(15)}</button>
		</div>
	{/if}
	<ZoomBar {locale} k={view.k} onzoom={(f) => plane?.zoomBy(f)} onfit={() => ((open = grown = null), plane?.fit())} />
</div>

<style>
	.disc,
	.stage :global(.world > *),
	.label,
	h3 {
		position: absolute;
		top: 0;
		left: 0;
	}
	.glide {
		transition:
			transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
			width 240ms cubic-bezier(0.2, 0.8, 0.2, 1),
			height 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	h3 {
		margin: 0;
		color: var(--muted);
		font-size: 17px;
		font-weight: 650;
		line-height: 1.2;
		white-space: nowrap;
	}
	.disc {
		box-sizing: border-box;
		border: 2px solid color-mix(in srgb, var(--c) 55%, transparent);
		border-radius: 50%;
		background: color-mix(in srgb, var(--c) 5%, var(--plane-bg));
	}
	.disc.on {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 17%, var(--plane-bg));
	}
	.disc.dashed {
		border-style: dashed;
	}
	.disc:has(> .whole:hover) {
		background: color-mix(in srgb, var(--c) 27%, var(--plane-bg));
	}
	.disc.open,
	.disc:hover,
	.disc:focus-within {
		z-index: 3;
	}
	.disc.open {
		box-shadow: 0 10px 34px var(--shadow);
	}
	/* While a note is read, the circles behind it step back. */
	.disc.under {
		border-color: color-mix(in srgb, var(--c) 40%, transparent);
		background: color-mix(in srgb, var(--c) 6%, var(--plane-bg));
	}
	.disc.held {
		z-index: 6;
		box-shadow: 0 10px 34px var(--shadow);
	}
	.whole {
		position: absolute;
		inset: -2px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		cursor: pointer;
	}
	/* Drawn in the screen's own pixels at every zoom, so that a larger circle holds more, not larger words. */
	.in {
		position: absolute;
		top: -2px;
		left: -2px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		overflow: hidden;
		border-radius: 50%;
		transform: scale(var(--z));
		transform-origin: 0 0;
		text-align: center;
		line-height: 1.25;
		pointer-events: none;
	}
	.in :global(:is(input, select, button, a, label)) {
		pointer-events: auto;
	}
	.tools {
		position: absolute;
		top: 0;
		left: 50%;
		display: flex;
		padding: 1px;
		border: 2px solid var(--c);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 2px 8px var(--shadow);
		transform: translate(-50%, -50%) scale(var(--z));
	}
	:is(.grip, .x) {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--text);
		cursor: pointer;
	}
	.grip {
		cursor: grab;
		touch-action: none;
	}
	.held .grip {
		cursor: grabbing;
	}
	:is(.grip, .x):hover {
		background: var(--chip-bg);
	}
	/* Drawn smaller than what can be pressed. */
	.knob {
		position: absolute;
		top: 85.36%;
		left: 85.36%;
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		cursor: nwse-resize;
		touch-action: none;
		transform: translate(-50%, -50%) scale(var(--z));
	}
	.knob::before {
		content: '';
		box-sizing: border-box;
		width: 18px;
		height: 18px;
		border: 3px solid var(--c);
		border-radius: 50%;
		background: var(--surface);
	}
	.knob::after {
		content: '';
		position: absolute;
		inset: -10px;
		border-radius: 50%;
	}
	/* They show on the circle being pointed at or used; with a finger, on the one that is open. */
	:is(.tools, .knob) {
		opacity: 0;
		pointer-events: none;
		transition: opacity 120ms;
	}
	.disc:is(.open, .held) > :is(.tools, .knob),
	.disc:has(:focus-visible) > :is(.tools, .knob) {
		opacity: 1;
		pointer-events: auto;
	}
	@media (hover: hover) {
		.disc:hover > :is(.tools, .knob) {
			opacity: 1;
			pointer-events: auto;
		}
	}
	.disc :is(button, a, .knob):focus-visible,
	.label:focus-visible,
	.x:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.lines {
		width: 1px;
		height: 1px;
		max-width: none;
		overflow: visible;
		pointer-events: none;
	}
	.lines path.arrow {
		fill: none;
		stroke: var(--c);
		stroke-width: 2.5;
		stroke-linecap: round;
	}
	.lines path.unsure {
		stroke: var(--note-border);
		stroke-dasharray: 7 7;
	}
	.lines path.tie {
		fill: none;
		stroke: var(--note-border);
		stroke-width: 2.5;
		stroke-dasharray: 2 7;
		stroke-linecap: round;
	}
	.label {
		z-index: 1;
		padding: 4px 10px;
		border: 1.5px solid var(--both);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 13.5px;
		width: max-content;
		line-height: 1.2;
		cursor: pointer;
	}
	.label.unsure {
		border-color: var(--note-border);
		border-style: dashed;
	}
	.label:disabled {
		cursor: default;
		opacity: 1;
	}
	.label:enabled:hover {
		background: var(--chip-bg);
	}

	/* A note, as those people put on a study board. */
	.note {
		box-sizing: border-box;
		padding: 0.7rem 0.95rem 0.85rem;
		border: 1px solid var(--note-border);
		border-radius: var(--radius);
		background: color-mix(in srgb, var(--note-border) 14%, var(--surface));
		box-shadow: 0 6px 18px var(--shadow);
		color: var(--text);
		font-size: 15px;
		line-height: 1.5;
		text-align: start;
		cursor: auto;
	}
	.note.held {
		z-index: 6;
	}
	.note.out {
		z-index: 5;
		overflow-y: auto;
		overscroll-behavior: contain;
		touch-action: pan-y;
		transform-origin: 0 0;
		user-select: text;
		-webkit-user-select: text;
	}
	.note.out:focus-visible {
		outline: 3px solid var(--focus);
	}
	.note :global(p) {
		margin: 0 0 0.6rem;
	}
	.note :global(p:last-child) {
		margin-bottom: 0;
	}
	.n-top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.6rem;
		margin-block-end: 0.35rem;
	}
	.n-top b {
		padding-block-start: 0.15rem;
	}
	/* A long note scrolls under its own head, so that the × is always at hand. */
	.out .n-top {
		position: sticky;
		top: -0.7rem;
		z-index: 1;
		margin: -0.7rem -0.95rem 0.35rem;
		padding: 0.6rem 0.95rem 0.3rem;
		background: inherit;
	}
	.note.out,
	.out .n-top {
		background: color-mix(in srgb, var(--note-border) 14%, var(--surface));
	}
	.n-tools {
		display: flex;
		flex: none;
		margin: -2px -6px 0;
	}
	/* Over the row of tabs, which is under the button on a phone. */
	.stage .controls.back-to {
		z-index: 17;
		flex-direction: column;
		pointer-events: none;
		align-items: flex-end;
		gap: 0.4rem;
	}
	.back-to .cluster {
		pointer-events: auto;
	}
	.back-to .ctl.icon {
		width: 38px;
		padding: 0;
	}
	.hint-say {
		max-width: 17rem;
		margin: 0;
		padding: 0.5rem 0.8rem;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: 0 6px 18px var(--shadow);
		font-size: 0.9rem;
		line-height: 1.4;
	}
	.hint-say b {
		font-weight: 600;
	}
	.tip {
		position: absolute;
		bottom: 0.75rem;
		left: 0.75rem;
		z-index: 14;
		display: flex;
		align-items: start;
		gap: 0.4rem;
		max-width: calc(100% - 11rem);
		padding: 0.45rem 0.6rem 0.5rem 0.9rem;
		font-size: 0.86rem;
		line-height: 1.4;
	}
	.tip:dir(rtl) {
		padding: 0.45rem 0.9rem 0.5rem 0.6rem;
	}
	.tip p {
		margin: 0;
	}
	.tip .x {
		flex: none;
		margin: -3px 0;
	}
	@media (max-width: 640px) {
		.tip {
			bottom: 4rem;
			max-width: calc(100% - 1.5rem);
		}
	}
	@media (pointer: coarse) {
		:is(.grip, .x) {
			width: 36px;
			height: 36px;
		}
		.knob::before {
			width: 22px;
			height: 22px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.glide,
		.tools,
		.knob {
			transition: none;
		}
	}
</style>
