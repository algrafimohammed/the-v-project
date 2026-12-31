<script lang="ts" module>
	import type { MarkerKind } from '#lib/markers.ts';
	import type { Entry, Sense } from '#lib/types.ts';
	import type { Kind } from '#lib/board.ts';
	import type { Lang } from '#lib/i18n.ts';
	import type { SizedBubble } from '#lib/bubbles.ts';

	/** A circle as drawn: every kind has the same head, knob and big text in the middle. */
	export interface WCircle {
		uid: string;
		kind: Kind;
		x: number;
		y: number;
		r: number;
		/** User scale of the circle, for the size slider, and its smallest value. */
		s: number;
		min: number;
		color: string;
		/** Name used in the head's buttons ("Move eye"). */
		name: string;
		/** Text in the head: the word's language, or "This meaning". */
		headText: string;
		/** Whether some of its meanings are machine translated. */
		marked: boolean;
		/** The big text in the middle: a word, or a meaning's gloss. Its place is from the circle's own middle. */
		centre: { x: number; y: number; w: number; h: number; font: number; text: string; lang?: string; sub?: string; card: string; gloss: boolean; ipa?: string; /** The meaning to show with a press, while it is covered. */ covers?: string };
		/** Angle of the head on the edge; the resize knob sits a little further round. */
		head: number;
		/** For a word across: the language of the words in its pockets. */
		target?: { value: Lang; options: Lang[] };
		pockets?: WPocket[];
		/** Picked with a press on its body: dragging it from anywhere moves it. */
		selected?: boolean;
		/** Linked with other things (they move and resize together), or picked while choosing what to link. */
		link?: 'none' | 'linked' | 'picked';
	}
	export interface WPocket {
		key: string;
		concept: string;
		/** The word's link to this meaning. */
		sense: Sense;
		gloss: string;
		/** The gloss's language when it isn't the site's. */
		glang?: string;
		marks?: MarkerKind[];
		/** Its middle, from the circle's. */
		x: number;
		y: number;
		r: number;
		/** Sizes of its text at this zoom, how many lines of the meaning and how many words have room. */
		text: { gloss: number; word: number; lines: number; words: number; w: number; empty: boolean };
		color: string;
		words: { card: string; entry: Entry }[];
		more: number;
	}
	export interface WLabel {
		key: string;
		/** The card this item opens: "m:" a shared meaning, "v:" a word for a meaning. */
		card: string;
		concept: string;
		text: string;
		/** The gloss's language when it isn't the site's. */
		glang?: string;
		x: number;
		y: number;
		w: number;
		h: number;
		/** Lines the text may wrap to in its box. */
		lines: number;
		/** The text's size against the usual: larger in a roomy circle, smaller in a crowded one; the same at every zoom. */
		fs?: number;
		/** The bubble it is in. */
		b?: string;
		/** Which meanings are left out first when there is no room: 0 the last. */
		drop: number;
		sides: { entry: Entry; sense: Sense }[];
		tags: string;
		/** A word in a meaning circle, with its language under it. */
		entry?: Entry;
		sub?: string;
		/** The heading of an open bubble: plain text on its rim. */
		heading?: boolean;
		/** Markers on the text (machine translated, …). */
		marks?: MarkerKind[];
	}
	/** A circle grouping a word's meanings under one heading. */
	export interface WBubble {
		key: string;
		x: number;
		y: number;
		r: number;
		count: number;
		/** The heading; empty when it moved to the overlap. */
		text: string;
		/** The heading is one of the word's meanings: open, it is a label of its own. */
		asMeaning: boolean;
		/** The bubble it sits in. */
		parent?: string;
		label: { x: number; y: number; w: number; h: number };
		/** How much its text is scaled to fit the circle (1 = normal size). */
		fs: number;
		sized: SizedBubble;
	}
	/** What shows at the current zoom, and how much larger text is drawn where it would be too small to read. */
	export interface WLod {
		labels: Record<string, { e: number; out: boolean }>;
		bubbles: Record<string, { open: boolean; out: boolean; size: number; heading: boolean; count: boolean; e: number }>;
		words: Record<string, number>;
		heads: Record<string, number>;
	}
	/** A dotted line from a meaning in an overlap back to the bubble it belongs to. */
	export interface WLink {
		key: string;
		/** The meaning it starts from. */
		from: string;
		x1: number;
		y1: number;
		x2: number;
		y2: number;
	}
	export interface WGroup {
		key: string;
		label: string;
		labels: WLabel[];
		bubbles?: WBubble[];
		/** The middle of its circles when the text was laid out: places are drawn from there. */
		ox: number;
		oy: number;
	}
</script>

<script lang="ts">
	import LinkSymbol from './LinkSymbol.svelte';
	import { fill, LOCALE_DIR, t, type Lang as L, type Locale } from '#lib/i18n.ts';
	import { tick } from 'svelte';
	import { readFor } from '#lib/data.ts';
	import { MediaQuery } from 'svelte/reactivity';
	import { knobSize, MAX_SCALE } from '#lib/canvas.ts';
	import Gloss from './Gloss.svelte';
	import Marker from './Marker.svelte';
	import { look } from '#lib/look.svelte.ts';

	/**
	 * The circles of a canvas, drawn in world units inside the plane. Every circle,
	 * whatever its kind, has a head (move it, or remove it), big text in the middle and
	 * an edge that resizes it. Meanings and words are plain text, one labelled list per
	 * region, so the canvas reads the same with a screen reader.
	 */
	let {
		circles,
		groups,
		locale,
		active,
		dragging,
		live = false,
		origins = {},
		lod,
		links = [],
		covers = () => false,
		onuncover = () => {},
		onbubble = () => {},
		onmovestart,
		onsizestart,
		onnudge,
		onscale,
		onremove,
		ontarget,
		onshow,
		onhide,
		ongrab,
		onpin,
		kept = () => undefined,
		onfocusitem,
		onlabelmove,
		onlink,
		onunlink,
		k = 1
	}: {
		circles: WCircle[];
		groups: WGroup[];
		locale: Locale;
		active: string | null;
		dragging: string | null;
		/** True while a circle is being dragged or resized: the pointer leads, so nothing eases behind it. */
		live?: boolean;
		/** Where the middle of each list's circles is now, by group key: the list moves with them. */
		origins?: Record<string, { x: number; y: number }>;
		lod: WLod;
		links?: WLink[];
		/** Whether a meaning is covered, by its links: it keeps its place, and a press shows it. */
		covers?: (concept: string, senses: (Sense | undefined)[]) => boolean;
		onuncover?: (concept: string) => void;
		/** A closed bubble was pressed: the canvas zooms in to it. */
		onbubble?: (key: string) => void;
		onmovestart: (uid: string, ev: PointerEvent) => void;
		onsizestart: (uid: string, ev: PointerEvent) => void;
		onnudge: (uid: string, dx: number, dy: number) => void;
		onscale: (uid: string, s: number) => void;
		onremove: (uid: string) => void;
		ontarget: (uid: string, l: L) => void;
		onshow: (id: string, el: HTMLElement) => void;
		onhide: () => void;
		/** A meaning or a circle was picked up to be moved: its card goes away at once. */
		ongrab: () => void;
		onpin: (id: string, el: HTMLElement) => void;
		/** The card of an item that is on the canvas already: its element's id. */
		kept?: (id: string) => string | undefined;
		onfocusitem: (el: HTMLElement) => void;
		/** A meaning held and dragged to a new place: its key and its new centre in world units. */
		onlabelmove?: (key: string, x: number, y: number) => void;
		/** Zoom of the plane, to turn pointer moves into world units. */
		k?: number;
		/** The head's link button: pick this circle to link, or unlink it. */
		onlink?: (uid: string) => void;
		/** Takes this thing out of its links. */
		onunlink?: (uid: string) => void;
	} = $props();

	const m = $derived(t(locale));
	const dir = $derived(LOCALE_DIR[locale]);
	/** A gloss runs the way its own language does, so its "…" comes at its end. */
	const dirOf = (lang?: string) => (lang ? (lang === 'ar' || lang === 'fa' ? 'rtl' : 'ltr') : dir);

	let timer: ReturnType<typeof setTimeout> | undefined;
	function enter(id: string, el: HTMLElement) {
		clearTimeout(timer);
		if (grabbing || dropped) return;
		timer = setTimeout(() => onshow(id, el), 120);
	}
	/** Something is being dragged; and where it was dropped, until the pointer moves on. No card opens by itself then, or the drop would open one. */
	let grabbing = false;
	let dropped: { x: number; y: number } | null = null;
	function grab() {
		clearTimeout(timer);
		grabbing = true;
		ongrab();
	}
	function events(id: string) {
		return {
			onpointerenter: (ev: PointerEvent) => ev.pointerType === 'mouse' && enter(id, ev.currentTarget as HTMLElement),
			onpointerleave: (ev: PointerEvent) => ev.pointerType === 'mouse' && leave(),
			onfocus: (ev: FocusEvent) => {
				const el = ev.currentTarget as HTMLElement;
				onfocusitem(el);
				// Keyboard focus shows the card. A press shows it on click instead: on a narrow screen a card shown
				// at press time can open over the word and take the release, so the click would never reach it.
				if (el.matches(':focus-visible')) onshow(id, el);
			},
			onblur: (ev: FocusEvent) => {
				if (!(ev.relatedTarget as Element | null)?.closest('#card-panel')) onhide();
			},
			onclick: (ev: MouseEvent) => {
				if (swallow) {
					swallow = false;
					ev.preventDefault();
					return;
				}
				onpin(id, ev.currentTarget as HTMLElement);
			}
		};
	}
	function leave() {
		clearTimeout(timer);
		onhide();
	}
	let board: HTMLElement | undefined = $state();
	/** A covered meaning opens no card, which would say what it hides. */
	function coverEvents(concept: string, under?: () => HTMLElement | null | undefined) {
		return {
			onfocus: (ev: FocusEvent) => onfocusitem(ev.currentTarget as HTMLElement),
			onclick: async (ev: MouseEvent) => {
				if (swallow) {
					swallow = false;
					ev.preventDefault();
					return;
				}
				// The button goes with the cover: the focus passes to what was under it.
				const place = (ev.currentTarget as Element).closest('li');
				onuncover(concept);
				await tick();
				(under ? under() : place?.querySelector('button'))?.focus({ preventScroll: true });
			}
		};
	}
	/** The meaning that heads a bubble is covered. */
	const headCovered = (g: WGroup, b: WBubble) => b.asMeaning && g.labels.some((l) => l.heading && l.b === b.key && covers(l.concept, l.sides.map((x) => x.sense)));

	/* ---- Hold a meaning, then drag it to a better place in its part of the diagram ---- */
	/** On a phone meanings stay where they are: a finger on one moves the canvas, as anywhere else on it. */
	const phone = new MediaQuery('(pointer: coarse), (max-width: 640px)', false);
	const still = $derived(phone.current);
	/** A finger moves the canvas from a meaning on a computer with a touch screen too; a mouse there moves the meaning. */
	const pan = $derived(still ? 'all' : 'touch');
	const HOLD_MS = 350;
	type Hold = { key: string; pid: number; gx: number; gy: number; sx: number; sy: number; ox: number; oy: number; on: boolean; t: ReturnType<typeof setTimeout> };
	let hold: Hold | null = null;
	/** Where the held meaning is now, while it is dragged. */
	let held = $state<{ key: string; x: number; y: number } | null>(null);
	/** Set after a drag, so the click that ends it doesn't also open the card. */
	let swallow = false;

	function holdStart(g: WGroup, l: WLabel, ev: PointerEvent) {
		if (!onlabelmove || l.heading || still || ev.pointerType === 'touch' || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
		// A second finger is a pinch, not a hold.
		if (hold && hold.pid !== ev.pointerId) return holdCancel();
		const el = ev.currentTarget as HTMLElement;
		const pid = ev.pointerId;
		clearTimeout(hold?.t);
		hold = {
			key: l.key,
			pid,
			gx: g.ox,
			gy: g.oy,
			sx: ev.clientX,
			sy: ev.clientY,
			ox: l.x,
			oy: l.y,
			on: false,
			t: setTimeout(() => {
				if (!hold) return;
				hold.on = true;
				held = { key: hold.key, x: hold.ox, y: hold.oy };
				el.setPointerCapture?.(pid);
				grab();
			}, HOLD_MS)
		};
	}
	function holdMove(ev: PointerEvent) {
		if (!hold || ev.pointerId !== hold.pid) return;
		const dx = ev.clientX - hold.sx;
		const dy = ev.clientY - hold.sy;
		if (!hold.on) {
			// Dragged straight away: the meaning moves with the pointer, as after a hold.
			if (Math.hypot(dx, dy) <= 8) return;
			clearTimeout(hold.t);
			hold.on = true;
			held = { key: hold.key, x: hold.ox, y: hold.oy };
			(ev.target as Element | null)?.setPointerCapture?.(ev.pointerId);
			grab();
		}
		ev.preventDefault();
		held = { key: hold.key, x: hold.ox + dx / k, y: hold.oy + dy / k };
	}
	function holdEnd(ev: PointerEvent) {
		if (!hold || ev.pointerId !== hold.pid) return;
		clearTimeout(hold.t);
		if (hold.on && held && onlabelmove) {
			// The click that ends a drag can come a moment later on touch screens: skip it, but only for a moment.
			swallow = true;
			setTimeout(() => (swallow = false), 400);
			onlabelmove(held.key, held.x, held.y);
		}
		hold = null;
		held = null;
	}
	function holdCancel() {
		if (hold) clearTimeout(hold.t);
		hold = null;
		held = null;
	}
	const pos = (l: WLabel) => (held && held.key === l.key ? held : l);

	/** A press on a circle's big word: dragging it moves the circle, a click still opens its card. */
	let wordPress: { uid: string; pid: number; sx: number; sy: number } | null = null;
	function wordDown(uid: string, ev: PointerEvent) {
		if (onlink || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
		wordPress = { uid, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY };
	}
	function wordMove(ev: PointerEvent) {
		if (!wordPress || ev.pointerId !== wordPress.pid || Math.hypot(ev.clientX - wordPress.sx, ev.clientY - wordPress.sy) <= 6) return;
		const uid = wordPress.uid;
		wordPress = null;
		// Until just after it is let go, however long the drag: the click that ends it opens no card.
		swallow = true;
		wordDrag = true;
		grab();
		onmovestart(uid, ev);
	}

	let wordDrag = false;
	function wordEnd() {
		wordPress = null;
		if (!wordDrag) return;
		wordDrag = false;
		setTimeout(() => (swallow = false), 400);
	}

	function moveKey(uid: string, ev: KeyboardEvent) {
		const step = ev.shiftKey ? 120 : 40;
		const d: Record<string, [number, number]> = {
			ArrowLeft: [-step, 0],
			ArrowRight: [step, 0],
			ArrowUp: [0, -step],
			ArrowDown: [0, step]
		};
		const v = d[ev.key];
		if (!v) return;
		ev.preventDefault();
		onnudge(uid, v[0], v[1]);
	}

	function sizeKey(c: WCircle, ev: KeyboardEvent) {
		const k = ev.key;
		let s = c.s;
		if (k === 'ArrowRight' || k === 'ArrowUp') s += 0.1;
		else if (k === 'ArrowLeft' || k === 'ArrowDown') s -= 0.1;
		else if (k === 'PageUp') s += 0.5;
		else if (k === 'PageDown') s -= 0.5;
		else if (k === 'Home') s = c.min;
		else if (k === 'End') s = MAX_SCALE;
		else return;
		ev.preventDefault();
		onscale(c.uid, Math.round(Math.min(MAX_SCALE, Math.max(c.min, s)) * 10) / 10);
	}

	// Dragging from a closed bubble moves the canvas or its circle, like the empty space around it; only a press opens it.
	let pressedAt: { x: number; y: number } | null = null;
	function pressBubble(ev: MouseEvent, key: string) {
		const from = pressedAt;
		pressedAt = null;
		if (ev.detail && from && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) > 6) return;
		onbubble(key);
	}
</script>

<svelte:window
	onpointermove={(ev) => {
		if (dropped && Math.hypot(ev.clientX - dropped.x, ev.clientY - dropped.y) > 6) dropped = null;
		if (grabbing && !ev.buttons) grabbing = false;
		holdMove(ev);
		wordMove(ev);
	}}
	onpointerup={(ev) => {
		if (grabbing) dropped = { x: ev.clientX, y: ev.clientY };
		grabbing = false;
		holdEnd(ev);
		wordEnd();
	}}
	onpointercancel={() => {
		grabbing = false;
		holdCancel();
		wordEnd();
	}}
	onpointerdown={(ev) => {
		// Another finger came down: whatever the first one was holding goes back, and the two zoom.
		if (hold && ev.pointerId !== hold.pid) holdCancel();
		if (wordPress && ev.pointerId !== wordPress.pid) wordPress = null;
	}}
/>

<!-- Positions are transforms, so moving a circle repaints without redoing the page layout. -->
<div class="board" class:live bind:this={board}>
{#each circles as c (c.uid)}
	<div
		class="circle"
		data-uid={c.uid}
		data-pick="c:{c.uid}"
		class:moving={dragging === c.uid}
			class:selected={c.selected}
		class:picked={c.link === 'picked'}
		style="transform: translate({c.x - c.r}px, {c.y - c.r}px); width: {c.r * 2}px; height: {c.r * 2}px; --c: {c.color}"
		aria-hidden="true"
	></div>
	<!-- The circle's edge: drag it to resize. A wide invisible stroke makes it easy to grab. -->
	<svg
		class="ring"
		style="transform: translate({c.x - c.r - 12}px, {c.y - c.r - 12}px); width: {c.r * 2 + 24}px; height: {c.r * 2 + 24}px"
		viewBox="0 0 {c.r * 2 + 24} {c.r * 2 + 24}"
		aria-hidden="true"
		data-no-pan
	>
		<!-- svelte-ignore a11y_no_static_element_interactions (the edge is a pointer shortcut; the slider knob is the keyboard way) -->
		<circle cx={c.r + 12} cy={c.r + 12} r={c.r} onpointerdown={(ev) => onsizestart(c.uid, ev)} />
	</svg>
{/each}

{#if links.length}
	<svg class="links" aria-hidden="true">
		{#each links as ln (ln.key)}{#if !lod.labels[ln.from]?.out}<line x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} />{/if}{/each}
	</svg>
{/if}

{#snippet cover()}<span class="cover"><svg viewBox="0 0 24 24" width="1.15em" height="1.15em" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM4 20L20 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg><span class="cover-t">{m.covered}</span></span>{/snippet}

{#each groups as g (g.key)}
	{@const o = origins[g.key] ?? { x: g.ox, y: g.oy }}
	<ul class="region" aria-label={g.label} data-uids={g.key} style="transform: translate({o.x}px, {o.y}px)">
		{#each g.bubbles ?? [] as b (b.key)}
			{@const v = lod.bubbles[b.key]}
			{@const btext = headCovered(g, b) ? '' : b.text}
			<li class="bubble" class:closed={!v?.open} class:out={v?.out} style="transform: translate({b.x - b.r - g.ox}px, {b.y - b.r - g.oy}px); width: {b.r * 2}px; height: {b.r * 2}px{b.sized.cap ? `; --cap: ${(b.sized.cap * 100).toFixed(2)}%` : ''}">
				{#if v && !v.open}
					<button type="button" class="b-open" data-pan onpointerdown={(ev) => (pressedAt = { x: ev.clientX, y: ev.clientY })} style="font-size: {v.size}px" tabindex={v.out ? -1 : undefined} aria-label="{btext ? `${btext}, ` : ''}{m.meanings(b.count)}" title={m.openBubble} onclick={(ev) => pressBubble(ev, b.key)}>
						{#if v.heading && btext}<span class="b-text" dir="auto"><Gloss text={btext} {locale} /></span>{/if}
						{#if v.count || !btext}<span class="b-count" {dir}>{m.meanings(b.count)}</span>{/if}
					</button>
				{:else if b.text && !b.asMeaning}
					<span class="b-head" dir="auto" style="font-size: {16.5 * b.fs}px; transform: scale({v?.e ?? 1}); left: {b.label.x - (b.x - b.r) - b.label.w / 2}px; top: {b.label.y - (b.y - b.r) - b.label.h / 2}px; width: {b.label.w}px; height: {b.label.h}px"><span><Gloss text={b.text} {locale} /></span></span>
				{/if}
			</li>
		{/each}
		{#each g.labels as l (l.key)}
			{@const p = pos(l)}
			{@const v = lod.labels[l.key]}
			{@const hid = covers(l.concept, l.sides.map((x) => x.sense))}
			<!-- Holding a meaning to move it is a pointer shortcut; its place doesn't change what it says or does. -->
			<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
			<li
				class:held={held?.key === l.key}
				class:heading={l.heading}
				class:out={v?.out}
				style="transform: translate({p.x - l.w / 2 - g.ox}px, {p.y - l.h / 2 - g.oy}px) scale({v?.e ?? 1}); width: {l.w}px; height: {l.h}px; --lines: {l.lines}; --fs: {l.fs ?? 1}"
				onpointerdown={(ev) => holdStart(g, l, ev)}
				oncontextmenu={(ev) => {
					// A finger held on a meaning opens no menu.
					if (!hold && !still) return;
					ev.preventDefault();
					ev.stopPropagation();
				}}
			>
				{#if hid}
					<button type="button" class="meaning covered" data-pan={pan} {dir} aria-label={m.coveredHelp} title={m.coveredHelp} {...coverEvents(l.concept)}>{@render cover()}</button>
				{:else if l.entry}
					<button
						type="button"
						class="meaning word"
						data-pan={pan}
						class:active={active === l.card}
						lang={l.entry.lang}
						aria-expanded={active === l.card || !!kept(l.card)}
						aria-controls={kept(l.card) ?? 'card-panel'}
						{...events(l.card)}
						><bdi class="w-text" dir="auto">{l.text}</bdi>{#if l.sub}<span class="w-sub" {dir}>{l.sub}</span>{/if}</button
					>
				{:else}
					<button
						type="button"
						class="meaning"
						data-pan={pan}
						class:active={active === l.card}
						class:shared={l.sides.length > 1}
						data-key={l.key}
						data-concept={l.concept}
						dir={dirOf(l.glang)}
						aria-expanded={active === l.card || !!kept(l.card)}
						aria-controls={kept(l.card) ?? 'card-panel'}
						aria-describedby={l.tags ? `tags-${l.key}` : undefined}
						{...events(l.card)}
					>
						<span class="m-text"><Gloss text={l.text} {locale} lang={l.glang} />{#each l.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} quiet />{/each}</span>
					</button>
					{#if l.tags}<span id="tags-{l.key}" class="sr-only">{l.tags}</span>{/if}
				{/if}
			</li>
		{/each}
	</ul>
{/each}

{#each circles as c (c.uid)}
	{#if c.pockets}
		<ul class="region" aria-label={fill(m.meaningsOf, { a: c.name })} style="transform: translate({c.x}px, {c.y}px)">
			{#each c.pockets as pk (pk.key)}
				{@const pid = `p:${c.uid}|${pk.concept}`}
				{@const hid = covers(pk.concept, [pk.sense])}
				<li
					class="pocket"
					class:no-gloss={!pk.text.lines}
					style="transform: translate({pk.x - pk.r}px, {pk.y - pk.r}px); width: {pk.r * 2}px; height: {pk.r * 2}px; --c: {pk.color}; --g: {pk.text.gloss}px; --w: {pk.text.word}px; --wide: {pk.text.w}px; --lines: {pk.text.lines}"
				>
					{#if hid}
						<button type="button" class="pk-item covered" data-pan={pan} {dir} aria-label={m.coveredHelp} title={m.coveredHelp} style="font-size: {Math.max(pk.text.gloss, pk.text.word * 0.7)}px" {...coverEvents(pk.concept)}>{@render cover()}</button>
					{:else}
					<button
						type="button"
						class="pk-item pk-gloss"
						data-pan={pan}
						class:active={active === pid}
						data-concept={pk.concept}
						aria-expanded={active === pid || !!kept(pid)}
						aria-controls={kept(pid) ?? 'card-panel'}
						dir={dirOf(pk.glang)}
						{...events(pid)}><span class="pk-t"><Gloss text={pk.gloss} {locale} lang={pk.glang} />{#each pk.marks ?? [] as mk (mk)}<Marker kind={mk} {locale} quiet />{/each}</span></button
					>
					{#if pk.words.length}
						<!-- Commas as the words' own language writes them; the list itself says where each word ends. -->
						<ul class="pk-words" style="--sep: '{c.target && LOCALE_DIR[c.target.value] === 'rtl' ? '،' : ','}'" dir={c.target ? LOCALE_DIR[c.target.value] : undefined} aria-label={c.target ? m.langName[c.target.value] : undefined}>
							{#each pk.words as w, wi (w.card)}
								<li class:late={wi >= pk.text.words} class:last={wi === Math.min(pk.text.words, pk.words.length) - 1 && !(pk.more && pk.text.words >= pk.words.length)}>
									{#if covers(pk.concept, [w.entry.senses.find((s) => s.concept === pk.concept)])}<button type="button" class="pk-item pk-word covered" data-pan={pan} {dir} aria-label={m.coveredHelp} title={m.coveredHelp} {...coverEvents(pk.concept)}>{@render cover()}</button>{:else}<button
										type="button"
										class="pk-item pk-word"
										data-pan={pan}
										class:active={active === w.card}
										lang={w.entry.lang}
										dir="auto"
										aria-expanded={active === w.card || !!kept(w.card)}
										aria-controls={kept(w.card) ?? 'card-panel'}
										{...events(w.card)}><bdi>{readFor(w.entry, pk.concept)}</bdi></button
									>{/if}
								</li>
							{/each}
							{#if pk.more}<li class="more" class:late={pk.text.words < pk.words.length}>+{pk.more}</li>{/if}
						</ul>
					{:else}
						<p class="pk-empty" class:sr-only={!pk.text.empty} {dir}>{m.pocketEmpty}</p>
					{/if}
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
{/each}

{#each circles as c (c.uid)}
	{@const id = c.centre.card}
	{#if c.centre.covers}
	<button
		type="button"
		class="bigword gloss covered"
		data-pick="c:{c.uid}"
		{dir}
		aria-label={m.coveredHelp}
		title={m.coveredHelp}
		style="transform: translate({c.x + c.centre.x - c.centre.w / 2}px, {c.y + c.centre.y - c.centre.h / 2}px) scale({lod.words[c.uid] ?? 1}); width: {c.centre.w}px; height: {c.centre.h}px; font-size: {c.centre.font}px; --c: {c.color}"
		{...coverEvents(c.centre.covers, () => board?.querySelector(`.bigword[data-pick="c:${c.uid}"]`))}
		onpointerdown={(ev) => wordDown(c.uid, ev)}
		onkeydown={(ev) => !onlink && moveKey(c.uid, ev)}>{@render cover()}</button
	>
	{:else}
	<button
		type="button"
		class="bigword"
		data-pick="c:{c.uid}"
		class:gloss={c.centre.gloss}
		class:active={active === id}
		style="transform: translate({c.x + c.centre.x - c.centre.w / 2}px, {c.y + c.centre.y - c.centre.h / 2}px) scale({lod.words[c.uid] ?? 1}); width: {c.centre.w}px; height: {c.centre.h}px; font-size: {c.centre.font}px; --c: {c.color}"
		lang={c.centre.gloss ? undefined : c.centre.lang}
		dir={c.centre.gloss ? dir : 'auto'}
		aria-expanded={active === id || !!kept(id)}
		aria-controls={kept(id) ?? 'card-panel'}
		{...events(id)}
		onpointerdown={(ev) => wordDown(c.uid, ev)}
		onkeydown={(ev) => !onlink && moveKey(c.uid, ev)}
		>{#if c.centre.gloss}<span class="g-text"><Gloss text={c.centre.text} {locale} lang={c.centre.lang} /></span>{:else}<bdi>{c.centre.text}</bdi>{#if c.centre.ipa === '\u0000'}<span class="c-ipa none" {dir}>{m.noIpa}</span>{:else if c.centre.ipa}<span
				class="c-ipa"
				lang="und-fonipa"
				dir="ltr">{c.centre.ipa}</span
			>{/if}{/if}{#if c.centre.sub}<span
				class="c-sub">{c.centre.sub}</span
			>{/if}</button
	>
	{/if}

	<!-- The head: drag it to move the circle; its buttons move it from the keyboard and remove it. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="head"
		data-pick="c:{c.uid}"
		class:moving={dragging === c.uid}
		class:picked={c.link === 'picked'}
		style="transform: translate({c.x + c.r * Math.cos(c.head)}px, {c.y + c.r * Math.sin(c.head)}px) translate(-50%, -50%) scale({lod.heads[c.uid] ?? 1}); --c: {c.color}"
		data-no-pan
		onpointerdown={(ev) => {
			if ((ev.target as Element).closest('.remove, select, .chain-btn')) return;
			// While things are being picked to link, a press on the head picks this circle instead of moving it.
			if (onlink) {
				ev.preventDefault();
				onlink(c.uid);
				return;
			}
			onmovestart(c.uid, ev);
		}}
	>
		<button
			type="button"
			class="grip"
			aria-label={onlink ? fill(c.link === 'picked' ? m.unpickItem : m.pickItem, { a: c.name }) : fill(m.moveWord, { a: c.name })}
			aria-pressed={onlink ? c.link === 'picked' : undefined}
			onkeydown={(ev) => !onlink && moveKey(c.uid, ev)}
			onclick={(ev) => onlink && ev.detail === 0 && onlink(c.uid)}
		>
			<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
				<path
					d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"
					fill="none"
					stroke="currentColor"
					stroke-width="1.9"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</button>
		<span class="h-lang" {dir}>{c.headText}</span>
		{#if c.marked && look.aiMarks === 'some'}<Marker kind="mt" {locale} title={m.markSome} />{/if}
		{#if c.link === 'linked'}<button type="button" class="chain chain-btn" title={fill(m.unlinkOne, { a: c.name })} aria-label={fill(m.unlinkOne, { a: c.name })} onclick={() => onunlink?.(c.uid)}><LinkSymbol size={14} /><svg class="c-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg></button>{/if}
		{#if c.target}
			<select
				class="h-target"
				aria-label="{m.targetLang} ({c.name})"
				value={c.target.value}
				onchange={(ev) => ontarget(c.uid, (ev.currentTarget as HTMLSelectElement).value as L)}
			>
				{#each c.target.options as l (l)}
					<option value={l}>{m.langName[l]}</option>
				{/each}
			</select>
		{/if}
		<button type="button" class="remove" aria-label={fill(m.removeWord, { a: c.name })} onclick={() => onremove(c.uid)}>
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
				<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
			</svg>
		</button>
	</div>

	<!-- A knob on the edge, for resizing from the keyboard or with a pointer. -->
	<div
		class="knob"
		role="slider"
		tabindex="0"
		aria-label={fill(m.resizeWord, { a: c.name })}
		aria-valuemin={c.min * 100}
		aria-valuemax={MAX_SCALE * 100}
		aria-valuenow={Math.round(c.s * 100)}
		aria-valuetext="{Math.round(c.s * 100)}%"
		style="transform: translate({c.x + c.r * Math.cos(c.head + 2.35)}px, {c.y + c.r * Math.sin(c.head + 2.35)}px) translate(-50%, -50%); --c: {c.color}; --kn: {knobSize(k, c.r * 2)}px"
		data-no-pan
		onkeydown={(ev) => sizeKey(c, ev)}
		onpointerdown={(ev) => onsizestart(c.uid, ev)}
	></div>
{/each}
</div>

<style>
	/* Laid out by the board. A wrapper that adds no box of its own. */
	.board {
		display: contents;
		--ease: cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	/* Everything placed on the canvas sits at the origin and is moved there by its transform. */
	.circle,
	.ring,
	.region,
	.region > li,
	.bigword,
	.head,
	.knob {
		left: 0;
		top: 0;
		/* When circles settle (joined, parted, moved to where they fit), glide instead of jumping, text and circle together. */
		transition:
			transform 200ms var(--ease),
			width 200ms var(--ease),
			height 200ms var(--ease),
			font-size 200ms var(--ease),
			opacity 160ms ease;
	}
	/* While a pointer drags or resizes, follow it exactly. */
	.board.live .circle,
	.board.live .ring,
	.board.live .region > li,
	.board.live .bigword,
	.board.live .head,
	.board.live .knob,
	.board.live .region {
		transition: none;
		will-change: transform;
	}
	/* Text appears in its own place, never from somewhere else. */
	.region > li {
		animation: appear 180ms ease;
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
	}
	/* No room for it at this zoom: it waits, unseen, in its place. The keyboard still reaches it, and shows it. */
	.region > li.out {
		opacity: 0;
		pointer-events: none;
	}
	.region > li.out:focus-within {
		z-index: 5;
		opacity: 1;
		border-radius: 0.4rem;
		background: var(--surface);
	}
	/* A meaning held to be moved follows the pointer and stands out. */
	.region > li.held {
		z-index: 6;
		transition: none;
		cursor: grabbing;
	}
	.region > li.held :global(.meaning) {
		outline: 2px dashed var(--accent);
		outline-offset: 2px;
		background: var(--surface);
	}
	.circle {
		position: absolute;
		border-radius: 50%;
		border: 3px solid var(--c);
		background: color-mix(in srgb, var(--c) 9%, transparent);
		pointer-events: none;
	}
	/* Picked while choosing what to link. */
	.circle.picked {
		border-style: dashed;
		box-shadow: 0 0 0 6px color-mix(in srgb, var(--accent) 35%, transparent);
	}
	/* Picked with a press: it can now be dragged from anywhere inside. */
	.circle.selected {
		border-width: 5px;
		background: color-mix(in srgb, var(--c) 14%, transparent);
	}
	.circle.moving {
		border-style: dashed;
	}
	.ring {
		position: absolute;
		/* The layer has no width of its own, and a picture is never wider than what holds it. */
		max-width: none;
		overflow: visible;
		pointer-events: none;
		/* Over the meanings: far out, one drawn larger than its place can reach the edge and would be moved instead. */
		z-index: 1;
	}
	.ring circle {
		fill: none;
		stroke: transparent;
		stroke-width: 18;
		pointer-events: stroke;
		cursor: nwse-resize;
		touch-action: none;
	}
	/* A list of text sits at the origin with no size of its own, so one transform can carry all of it. */
	.region {
		position: absolute;
		left: 0;
		top: 0;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	/* Only the region's own items are placed; the words listed inside a pocket stack one under another. */
	.region > li {
		position: absolute;
		display: flex;
	}
	.pk-words > li {
		position: static;
		display: flex;
		justify-content: center;
	}
	/* Meanings are plain text: no box, no background. */
	.meaning {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
		padding: 0 0.2rem;
		border: 0;
		border-radius: 0.4rem;
		background: none;
		color: var(--text);
		font: inherit;
		font-size: calc(15.5px * var(--fs, 1));
		line-height: 1.3;
		text-align: center;
		cursor: pointer;
	}
	:global(:root:lang(ar)) .meaning,
	:global(:root:lang(fa)) .meaning {
		font-size: calc(16.5px * var(--fs, 1));
		line-height: 1.45;
	}
	/* Covered: it keeps its place and size, and says only that something is there. */
	.covered {
		cursor: pointer;
	}
	.covered.meaning {
		padding: 0;
	}
	.cover {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35em;
		max-width: 100%;
		padding: 0.1em 0.6em;
		overflow: hidden;
		border: 1px dashed var(--border);
		border-radius: 999px;
		background: var(--chip-bg);
		color: var(--muted);
		font-weight: 600;
		white-space: nowrap;
	}
	.cover svg {
		flex: none;
	}
	.covered:hover .cover {
		border-color: var(--accent);
		color: var(--text);
	}
	.meaning.shared {
		font-weight: 650;
	}
	.meaning:hover .m-text,
	.meaning.active .m-text {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 3px;
	}
	.meaning:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.m-text {
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: var(--lines, 2);
		line-clamp: var(--lines, 2);
		-webkit-box-orient: vertical;
	}
	.bigword {
		position: absolute;
		display: grid;
		place-items: center;
		padding: 0;
		border: 0;
		border-radius: 0.6rem;
		background: none;
		color: var(--text);
		font-weight: 750;
		line-height: 1.2;
		white-space: nowrap;
		cursor: pointer;
	}
	.bigword:hover,
	.bigword.active {
		color: var(--c);
	}
	.bigword:focus-visible {
		outline: 3px solid var(--focus);
	}
	.head {
		position: absolute;
		display: flex;
		align-items: center;
		gap: 0.15rem;
		padding: 0.15rem;
		border-radius: 999px;
		background: var(--surface);
		border: 2px solid var(--c);
		box-shadow: 0 2px 8px var(--shadow);
		cursor: grab;
		touch-action: none;
		user-select: none;
		white-space: nowrap;
		z-index: 2;
	}
	.head.moving {
		cursor: grabbing;
		box-shadow: 0 8px 22px var(--shadow);
	}
	.h-lang {
		padding-inline: 0.3rem;
		font-size: 13px;
		font-weight: 600;
		color: var(--muted);
	}
	.grip,
	.remove {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 0;
		border-radius: 50%;
		background: transparent;
		color: var(--text);
		cursor: inherit;
	}
	.remove {
		cursor: pointer;
	}
	.chain {
		display: inline-grid;
		place-items: center;
		color: var(--accent);
	}
	.head.picked {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.grip:hover,
	.remove:hover {
		background: var(--chip-bg);
	}
	.grip:focus-visible,
	.remove:focus-visible,
	.knob:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	.knob {
		position: absolute;
		width: var(--kn, 18px);
		height: var(--kn, 18px);
		border-radius: 50%;
		background: var(--surface);
		border: calc(var(--kn, 18px) * 0.16) solid var(--c);
		cursor: nwse-resize;
		touch-action: none;
		z-index: 2;
	}
	.knob::after {
		/* A larger touch target than the dot itself. */
		content: '';
		position: absolute;
		inset: calc(var(--kn, 18px) * -0.6);
	}
	/* A word for a meaning: the word, with its language small under it. */
	.meaning.word {
		flex-direction: column;
		gap: 0;
		line-height: 1.2;
	}
	.w-text {
		font-size: calc(19px * var(--fs, 1));
		font-weight: 700;
		white-space: nowrap;
	}
	.w-sub {
		font-size: calc(12.5px * var(--fs, 1));
		color: var(--muted);
	}
	.meaning.word:hover .w-text,
	.meaning.word.active .w-text {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 3px;
	}
	/* A meaning's gloss in the middle of its circle: large, on up to three lines. */
	.bigword.gloss {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		font-weight: 700;
		line-height: 1.3;
		white-space: normal;
		text-align: center;
	}
	.g-text {
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
	}
	.c-ipa {
		display: block;
		margin-top: 0.1em;
		color: var(--muted);
		font-size: 0.38em;
		font-weight: 500;
		line-height: 1.2;
	}
	.c-ipa.none {
		font-size: 0.24em;
		font-style: italic;
	}
	.c-sub {
		margin-top: 0.2rem;
		padding: 0 0.45rem;
		border-radius: 999px;
		background: var(--use-bg);
		color: var(--use-text);
		font-size: 13px;
		font-weight: 600;
	}
	/* Pockets of a word across: a thin dashed ring, no fill, holding the meaning and its words. */
	.pocket {
		position: absolute;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		border-radius: 50%;
		border: 2px dashed var(--c);
		text-align: center;
	}
	.pk-words {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		width: calc(var(--wide) * 1.06);
		max-width: 96%;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.pk-item {
		border: 0;
		background: none;
		color: var(--text);
		font: inherit;
		cursor: pointer;
		border-radius: 0.4rem;
		padding: 0.1rem 0.3rem;
	}
	.pk-gloss {
		width: var(--wide);
		max-width: 96%;
		padding: 0;
		font-size: var(--g);
		line-height: 1.35;
		color: var(--muted);
	}
	.pk-t {
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: var(--lines);
		line-clamp: var(--lines);
		-webkit-box-orient: vertical;
	}
	/* Too far out for the meaning to be read: only the words show, and the meaning still opens its card from the keyboard. */
	.no-gloss .pk-gloss:not(:focus-visible),
	.pk-words > li.late:not(:focus-within) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	.pk-words > li:not(.last, .more, .late)::after {
		content: var(--sep) / '';
		margin-inline-end: 0.3em;
		font-size: var(--w);
		line-height: 1.35;
		color: var(--muted);
	}
	.pk-word {
		padding-inline: 0;
		font-size: var(--w);
		font-weight: 700;
		line-height: 1.35;
		padding-block: 0;
		white-space: nowrap;
	}
	.pk-item:hover,
	.pk-item.active {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 3px;
	}
	.pk-item:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.pk-empty {
		margin: 0;
		font-size: calc(var(--g) * 0.9);
		color: var(--muted);
		font-style: italic;
	}
	.more {
		font-size: calc(var(--g) * 0.9);
		color: var(--muted);
	}
	.h-target {
		height: 30px;
		max-width: 9rem;
		padding: 0 0.3rem;
		border: 2px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 13px;
		font-weight: 650;
		cursor: pointer;
	}
	.h-target:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 1px;
	}
	@media (forced-colors: active) {
		.circle,
		.head,
		.knob,
		.pocket {
			border-color: CanvasText;
		}
	}

	.links {
		position: absolute;
		left: 0;
		top: 0;
		width: 1px;
		height: 1px;
		overflow: visible;
		pointer-events: none;
	}
	.links line {
		stroke: var(--bubble);
		stroke-width: 2.5;
		stroke-dasharray: 1 7;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.region > li.bubble {
		position: absolute;
		box-sizing: border-box;
		border: 2px solid var(--bubble);
		border-radius: 50%;
		background: color-mix(in srgb, var(--bubble) 8%, transparent);
		pointer-events: none;
	}
	.region > li.bubble.closed:not(.out) {
		pointer-events: auto;
	}
	.b-open {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		width: 100%;
		height: 100%;
		padding: 0.2em;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--text);
		font: inherit;
		text-align: center;
		cursor: zoom-in;
	}
	/* Open, a line under the title sets it apart from what the bubble holds. */
	.region > li.bubble:not(.closed) {
		background:
			linear-gradient(transparent var(--cap, 0%), var(--bubble) var(--cap, 0%) calc(var(--cap, 0%) + 2px), transparent calc(var(--cap, 0%) + 2px)) border-box,
			color-mix(in srgb, var(--bubble) 8%, transparent);
	}
	.b-text,
	.b-head {
		font-weight: 700;
		line-height: 1.25;
		color: var(--text);
	}
	.b-count {
		font-size: 0.86em;
		color: var(--muted);
	}
	.b-head {
		position: absolute;
		display: grid;
		place-content: center;
		text-align: center;
	}
	.region > li.heading :global(.meaning) {
		background: none;
		border-color: transparent;
		box-shadow: none;
		font-size: calc(16.5px * var(--fs, 1));
		font-weight: 700;
	}
</style>
