<script lang="ts" module>
	import type { DemoMeaning } from '#lib/i18n-demo.ts';
	import type { Lang } from '#lib/i18n.ts';
	export interface DemoWord {
		uid: string;
		lang: Lang;
		text: string;
		/** From the middle of the canvas, on a wide one; on a phone's, across and down change places. */
		x: number;
		y: number;
		r: number;
		own: DemoMeaning[];
		/** Meanings gathered in bubbles. */
		bubbles?: { key: string; title: string; items: DemoMeaning[]; /** Closed until the canvas comes closer. */ far?: boolean }[];
		/** The word across: the language its meanings are given in. */
		to?: 'ar' | 'it' | 'fa';
		/** Not a circle: a note or an etymology, drawn by `box`. */
		box?: 'note' | 'ety';
	}
	/** A part of the picture a number can stand on. */
	export type DemoPart = 'word' | 'meaning' | 'shared' | 'bubble' | 'head' | 'knob' | 'title' | 'count' | 'closed';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import { closedText, sizeBubble, type SizedBubble } from '#lib/bubbles.ts';
	import { adjacency, deepest, headAngle, labelSize, nearestOk, onEdge, overlaps, radiusRange, wordBox, wordFont, wordPlace, type Circle } from '#lib/canvas.ts';
	import { fill, LOCALE_DIR, num, t, type Locale } from '#lib/i18n.ts';
	import { DEMO, DEMO_ACROSS } from '#lib/i18n-demo.ts';
	import type { Sense } from '#lib/types.ts';
	import { ms } from '#lib/motion.ts';
	import { ringLayout, TEXT, type RingItem } from '#lib/rings.ts';
	import BoardWorld, { type WBubble, type WCircle, type WGroup, type WLabel, type WLod } from './BoardWorld.svelte';
	import ZoomBar from './ZoomBar.svelte';

	/**
	 * A small canvas that works, for the help page: the same circles, meanings and bubbles as on the app's own, with a few
	 * words that need no download. They move, resize, overlap and open; numbers can stand on their parts.
	 */
	let {
		locale,
		words = $bindable(),
		label,
		parts = [],
		partNames = [],
		zoom = false,
		linked = false,
		picking = null,
		height = 400,
		onact = () => {},
		onspot,
		controls,
		box
	}: {
		locale: Locale;
		words: DemoWord[];
		label: string;
		/** The parts the numbers 1, 2, 3… stand on, and their names. */
		parts?: DemoPart[];
		partNames?: string[];
		/** Whether it zooms, for bubbles that open up close. */
		zoom?: boolean;
		/** All of it moves together. */
		linked?: boolean;
		/** While things are picked to link: those picked. */
		picking?: string[] | null;
		height?: number;
		/** Something was done: a circle moved ("move", and whether it now overlaps another), sized, taken off, or a part pressed. */
		onact?: (what: 'move' | 'size' | 'remove' | 'press' | 'pick' | 'open' | 'target', uid: string, joined?: boolean) => void;
		/** A press on the empty canvas, in its own units from the middle. */
		onspot?: (at: { x: number; y: number }) => void;
		/** Buttons over the canvas. */
		controls?: Snippet;
		/** How a note or an etymology on it is drawn. */
		box?: Snippet<[DemoWord]>;
	} = $props();
	const m = $derived(t(locale));
	const d = $derived(DEMO[locale]);
	const dir = $derived(LOCALE_DIR[locale]);

	/* ---- The view: as many canvas units as keep text readable, and closer when it is zoomed ---- */
	let width = $state(0);
	const narrow = $derived(width > 0 && width < 480);
	/** On a phone, room under the circles for the sign that says this works, so that it covers none of them. */
	const foot = $derived(narrow && words.length > 1 ? 50 : 0);
	const tall = $derived((narrow ? Math.max(height, 470) : height) + foot);
	const midY = $derived((tall - foot) / 2);
	let close = $state<{ x: number; y: number; k: number } | null>(null);
	/** What it holds at first, with room for the heads on the edges: all of it is in view, and it stays so. */
	const box0 = $derived.by(() => {
		const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
		for (const w of words) {
			const p = place(w);
			const alone = words.length === 1;
			b.x0 = Math.min(b.x0, p.x - w.r - (alone || narrow ? 14 : 74));
			b.x1 = Math.max(b.x1, p.x + w.r + (alone || narrow ? 14 : 74));
			b.y0 = Math.min(b.y0, p.y - w.r - (alone || narrow ? 32 : 14));
			b.y1 = Math.max(b.y1, p.y + w.r + (narrow && !alone ? 32 : 14));
		}
		return words.length ? b : { x0: -200, y0: -200, x1: 200, y1: 200 };
	});
	const BASE = $derived(Math.min(0.86, (width - 12) / (box0.x1 - box0.x0), (tall - foot - 12) / (box0.y1 - box0.y0)));
	const mid0 = $derived({ x: (box0.x0 + box0.x1) / 2, y: (box0.y0 + box0.y1) / 2 });
	const near = $derived(close ?? { ...mid0, k: 1 });
	const k = $derived(BASE * near.k);
	const size = $derived({ w: width / BASE, h: tall / BASE });
	const shift = $derived(`translate(${width / 2 - near.x * k}px, ${midY - near.y * k}px) scale(${k})`);
	const place = (p: { x: number; y: number }) => (narrow ? { x: p.y, y: p.x } : p);

	/* ---- The circles ---- */
	type C = Circle & { s: number };
	const base = $derived(words.map((w): C => ({ uid: w.uid, ...place(w), r: w.r, s: 1 })));
	/** Moved and sized by hand, by circle. */
	let hand = $state<Record<string, { x: number; y: number; r: number }>>({});
	let live = $state<{ uid: string; x: number; y: number; r: number } | null>(null);
	const settled = $derived(base.map((c) => ({ ...c, ...hand[c.uid] })));
	const now = $derived(
		settled.map((c) => {
			if (!live) return c;
			if (live.uid === c.uid) return { ...c, x: live.x, y: live.y, r: live.r };
			const from = settled.find((o) => o.uid === live!.uid)!;
			return linked && live.r === from.r ? { ...c, x: c.x + live.x - from.x, y: c.y + live.y - from.y } : c;
		})
	);
	const wordOf = (uid: string) => words.find((w) => w.uid === uid)!;

	/** Everything laid out inside its part of the diagram, with the app's own layout. */
	const model = $derived.by(() => {
		const cs = settled.filter((c) => !wordOf(c.uid).to && !wordOf(c.uid).box);
		const adj = adjacency(cs);
		const groups: (WGroup & { uids: string[] })[] = [];
		const centres = new Map<string, WCircle['centre']>();
		const fixed: { x: number; y: number; w: number; h: number }[] = [];
		const lod: WLod = { labels: {}, bubbles: {}, words: {}, heads: {} };
		for (const c of settled) {
			const w = wordOf(c.uid);
			if (w.box) continue;
			const b = wordBox(w.text, c.r);
			const at = w.to ? { x: c.x, y: c.y, s: 1 } : wordPlace(c, cs, b.w, b.h);
			centres.set(c.uid, { x: at.x, y: at.y, w: b.w * at.s, h: b.h * at.s, font: wordFont(c.r) * at.s, text: w.text, lang: w.lang, card: `w:${c.uid}`, gloss: false });
			fixed.push({ x: at.x, y: at.y, w: b.w * at.s, h: b.h * at.s });
			const h = onEdge(c, headAngle(c, cs));
			fixed.push({ x: h.x, y: h.y, w: 150, h: 46 });
			lod.words[c.uid] = 1;
			// Large enough for a finger, however small the picture.
			lod.heads[c.uid] = Math.max(1, 0.82 / k);
		}
		// Which circles hold each meaning: together where those overlap, on its own in the others.
		const regions = new Map<string, string[]>();
		const put = (uids: string[], key: string) => regions.set(uids.join('+'), [...(regions.get(uids.join('+')) ?? []), key]);
		const all = [...new Set(cs.flatMap((c) => wordOf(c.uid).own))];
		for (const mean of all) {
			const has = cs.filter((c) => wordOf(c.uid).own.includes(mean)).map((c) => c.uid);
			const left = new Set(has);
			while (left.size) {
				const first = [...left][0];
				const set = [first, ...[...left].filter((o) => o !== first && adj(first, o))].filter((o, i, a) => a.every((p, j) => j >= i || adj(p, o)));
				set.forEach((o) => left.delete(o));
				put(set, mean);
			}
		}
		for (const c of cs) if (!regions.has(c.uid) && wordOf(c.uid).bubbles) regions.set(c.uid, []);
		for (const [gk, keys] of [...regions].sort((a, b) => b[0].split('+').length - a[0].split('+').length)) {
			const uids = gk.split('+');
			const ins = cs.filter((c) => uids.includes(c.uid));
			const outs = cs.filter((c) => !uids.includes(c.uid) && ins.some((i) => overlaps(i, c)));
			const mid = { ox: ins.reduce((a, c) => a + c.x, 0) / ins.length, oy: ins.reduce((a, c) => a + c.y, 0) / ins.length };
			const centre = ins.length === 1 ? centres.get(gk)! : deepest(ins, outs, Math.max(...ins.map((c) => c.x - c.r)), Math.min(...ins.map((c) => c.x + c.r)), Math.max(...ins.map((c) => c.y - c.r)), Math.min(...ins.map((c) => c.y + c.r)), 8);
			const rtl = dir === 'rtl';
			const sized = new Map<string, { sz: SizedBubble; title: string; far?: boolean }>();
			const items: RingItem[] = [];
			if (ins.length === 1)
				for (const b of wordOf(gk).bubbles ?? []) {
					const box = (key: string) => {
						const s = labelSize(d.means[key as DemoMeaning], rtl);
						return s.alt.at(-1) ?? s;
					};
					const sz = sizeBubble({ id: b.key, head: 0, bubbles: [], items: b.items, count: b.items.length }, 0, box, () => b.title);
					sized.set(b.key, { sz, title: b.title, far: b.far });
					items.push({ key: `b:${b.key}`, w: sz.r * 2, h: sz.r * 2, lines: 1, first: true, round: true });
				}
			for (const key of keys) items.push({ key, ...labelSize(d.means[key as DemoMeaning], rtl) });
			const { placed, s } = ringLayout({ uids, ins, outs, centre, fixed }, items, 1.15);
			const labels: WLabel[] = [];
			const bubbles: WBubble[] = [];
			const label = (key: string, p: { x: number; y: number; w: number; h: number; lines: number }, fs: number, b?: string): WLabel => ({ key: `${gk}:${key}`, card: `m:${key}`, concept: key, text: d.means[key as DemoMeaning], ...p, fs, b, drop: 0, sides: ins.map(() => ({}) as never), tags: '' });
			for (const p of placed) {
				if (!p.key.startsWith('b:')) {
					labels.push(label(p.key, { x: p.x, y: p.y, w: p.w, h: p.h, lines: p.lines }, s));
					lod.labels[`${gk}:${p.key}`] = { e: Math.max(1, 11.5 / (TEXT * s * k)), out: false };
					continue;
				}
				const { sz, title, far } = sized.get(p.key.slice(2))!;
				const f = p.w / 2 / sz.r;
				const open = !far || near.k > 1.2;
				bubbles.push({ key: sz.id, x: p.x, y: p.y, r: p.w / 2, fs: f, count: sz.count, text: title, asMeaning: false, sized: sz, label: { x: p.x + sz.label.x * f, y: p.y + sz.label.y * f, w: sz.label.w * f, h: sz.label.h * f } });
				lod.bubbles[sz.id] = { open, out: false, ...closedText(title, p.w / 2, k), e: 1 };
				for (const it of sz.items) {
					labels.push(label(it.key, { x: p.x + it.x * f, y: p.y + it.y * f, w: it.w * f, h: it.h * f, lines: it.lines }, f, sz.id));
					lod.labels[`${gk}:${it.key}`] = { e: Math.max(1, Math.min(1.12, 11 / (TEXT * f * k))), out: !open };
				}
			}
			groups.push({ key: gk, uids, label: uids.map((u) => wordOf(u).text).join(', '), labels, bubbles, ...mid });
		}
		return { groups, centres, lod, cs };
	});

	const circles = $derived(
		now.filter((c) => !wordOf(c.uid).box).map((c): WCircle => {
			const w = wordOf(c.uid);
			const was = settled.find((o) => o.uid === c.uid)!;
			const centre = model.centres.get(c.uid)!;
			const at = { x: centre.x - was.x, y: centre.y - was.y };
			return {
				uid: c.uid,
				kind: w.to ? 'a' : 'w',
				x: c.x,
				y: c.y,
				r: c.r,
				s: c.r / w.r,
				min: 0.7,
				color: `var(--l-${w.lang})`,
				name: w.text,
				headText: w.lang.toUpperCase(),
				marked: false,
				centre: { ...centre, ...at },
				head: headAngle(c, now.filter((o) => !wordOf(o.uid).to && !wordOf(o.uid).box)),
				...(picking ? { link: picking.includes(c.uid) ? ('picked' as const) : ('none' as const) } : linked ? { link: 'linked' as const } : {}),
				...(w.to ? { target: { value: w.to, options: ['ar', 'it', 'fa'] }, pockets: pockets(w, c.r) } : {})
			};
		})
	);
	const origins = $derived(
		Object.fromEntries(
			model.groups.map((g) => {
				const ins = now.filter((c) => g.uids.includes(c.uid));
				return [g.key, { x: ins.reduce((a, c) => a + c.x, 0) / ins.length, y: ins.reduce((a, c) => a + c.y, 0) / ins.length }];
			})
		)
	);
	/** The rings of a word across: one a meaning, with its word in the other language. */
	function pockets(w: DemoWord, r: number): WCircle['pockets'] {
		const to = w.to!;
		const list = DEMO_ACROSS[to];
		const p = r * 0.33;
		return list.map(([mean, text], i) => {
			const a = (i / list.length) * Math.PI * 2 - Math.PI / 4;
			return {
				key: mean,
				concept: mean,
				sense: { concept: mean } as unknown as Sense,
				gloss: d.means[mean],
				x: Math.cos(a) * (r - p - 14),
				y: Math.sin(a) * (r - p - 14),
				r: p,
				text: { gloss: 14.5, word: 20, lines: 3, words: 1, w: p * 1.6, empty: false },
				color: `var(--l-${to})`,
				words: [{ card: `t:${mean}`, entry: { id: `${to}:${mean}`, lang: to, lemma: text, senses: [] } as never }],
				more: 0
			};
		});
	}

	/* ---- Moving and sizing ---- */
	let touched = $state(false);
	let drag: { uid: string; pid: number; mode: 'move' | 'size'; x: number; y: number; from: C } | null = null;
	function begin(uid: string, mode: 'move' | 'size', ev: PointerEvent) {
		if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.type === 'pointerdown') return;
		ev.preventDefault();
		touched = true;
		card = null;
		if (picking) return;
		const from = settled.find((c) => c.uid === uid)!;
		drag = { uid, pid: ev.pointerId, mode, x: ev.clientX, y: ev.clientY, from };
		live = { uid, x: from.x, y: from.y, r: from.r };
	}
	/** Kept in reach: its middle never leaves the canvas. */
	const within = (x: number, y: number) => ({ x: Math.max(mid0.x - size.w / 2 + 40, Math.min(mid0.x + size.w / 2 - 40, x)), y: Math.max(mid0.y - size.h / 2 + 40, Math.min(mid0.y + size.h / 2 - 40, y)) });
	function moving(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		const { from, mode } = drag;
		if (mode === 'move') {
			live = { uid: drag.uid, ...within(from.x + (ev.clientX - drag.x) / k, from.y + (ev.clientY - drag.y) / k), r: from.r };
		} else if (frame) {
			const b = frame.getBoundingClientRect();
			const at = { x: (ev.clientX - b.left - width / 2) / k + near.x, y: (ev.clientY - b.top - midY) / k + near.y };
			const [lo, hi] = radiusRange(from, settled.filter((o) => o.uid !== from.uid));
			live = { uid: drag.uid, x: from.x, y: from.y, r: Math.min(hi, wordOf(drag.uid).r * 1.35, Math.max(lo, wordOf(drag.uid).r * 0.7, Math.hypot(at.x - from.x, at.y - from.y))) };
		}
	}
	function let_go(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		const { uid, mode } = drag;
		const to = live;
		drag = null;
		if (to) settle(uid, mode, to);
	}
	function settle(uid: string, mode: 'move' | 'size', to: { x: number; y: number; r: number }) {
		const others = settled.filter((o) => o.uid !== uid);
		let at = { x: to.x, y: to.y };
		if (linked && mode === 'move') {
			const from = settled.find((c) => c.uid === uid)!;
			hand = Object.fromEntries(settled.map((c) => [c.uid, { x: c.x + at.x - from.x, y: c.y + at.y - from.y, r: c.r }]));
		} else {
			// Two circles overlap by a part that has room for what they share, or not at all, as in the app.
			const fits = (x: number, y: number) =>
				others.every((o) => {
					const gap = Math.hypot(x - o.x, y - o.y) - to.r - o.r;
					return gap > 14 || (gap < -90 && gap > -Math.min(to.r, o.r) * 1.25);
				}) && Math.abs(x - mid0.x) < size.w / 2 - 30 && Math.abs(y - mid0.y) < size.h / 2 - 30;
			const by = nearestOk((dx, dy) => fits(at.x + dx, at.y + dy), 700, 12);
			if (by) at = { x: at.x + by.dx, y: at.y + by.dy };
			hand = { ...hand, [uid]: { ...at, r: to.r } };
		}
		live = null;
		const me = { uid, ...at, r: to.r };
		onact(mode, uid, others.some((o) => overlaps(me, o)));
	}

	/* ---- Cards ---- */
	let card = $state<{ id: string; x: number; y: number } | null>(null);
	let frame: HTMLElement | undefined = $state();
	function show(id: string, el: HTMLElement) {
		touched = true;
		if (card?.id === id) return void (card = null);
		const f = frame!.getBoundingClientRect();
		const r = el.getBoundingClientRect();
		const w = 210;
		card = { id, x: Math.max(8, Math.min(width - w - 8, (r.left + r.right) / 2 - f.left - w / 2)), y: r.bottom - f.top + 120 > tall ? Math.max(8, r.top - f.top - 104) : r.bottom - f.top + 6 };
		onact('press', id);
	}
	/** What a card says: a word and its language, or a meaning and the words here that have it. */
	const said = $derived.by(() => {
		if (!card) return null;
		const [kind, key] = [card.id.slice(0, 1), card.id.slice(2)];
		if (kind === 'w') return { title: wordOf(key)?.text ?? '', lang: wordOf(key)?.lang, sub: wordOf(key) ? m.langName[wordOf(key).lang] : '', words: [] as { text: string; lang: string }[] };
		if (kind === 't' || kind === 'p') {
			const mean = kind === 'p' ? key.split('|')[1] : key;
			const to = words.find((w) => w.to)!.to!;
			return { title: d.means[mean as DemoMeaning], sub: d.sharedWith, words: [{ text: 'head', lang: 'en' }, { text: DEMO_ACROSS[to].find(([g]) => g === mean)![1], lang: to as string }] };
		}
		return { title: d.means[key as DemoMeaning], sub: d.sharedWith, words: words.filter((w) => w.own.includes(key as DemoMeaning) || w.bubbles?.some((b) => b.items.includes(key as DemoMeaning))).map((w) => ({ text: w.text, lang: w.lang as string })) };
	});

	/* ---- Numbers ---- */
	type Spot = { x: number; y: number; at: { x: number; y: number; w: number; h: number; round?: boolean } };
	const spots = $derived(
		parts.map((p): Spot | null => {
			const c = circles[0];
			if (!c) return null;
			const own = model.groups.find((g) => g.uids.length === 1 && g.uids[0] === c.uid);
			const o = own && origins[own.key];
			const move = own && o ? { x: o.x - own.ox, y: o.y - own.oy } : { x: 0, y: 0 };
			const box = (b: { x: number; y: number; w: number; h: number }, mv = move, side: -1 | 1 = -1): Spot => ({ x: b.x + mv.x + side * (b.w / 2 + 16), y: b.y + mv.y - b.h / 4, at: { ...b, x: b.x + mv.x, y: b.y + mv.y } });
			const ring = (x: number, y: number, r: number, a: number): Spot => ({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, at: { x, y, w: r * 2, h: r * 2, round: true } });
			if (p === 'word') return box({ x: c.x + c.centre.x, y: c.y + c.centre.y, w: c.centre.w, h: c.centre.h * 0.7 }, { x: 0, y: 0 });
			if (p === 'head') {
				const h = onEdge(c, c.head);
				const side = Math.abs(Math.cos(c.head)) > 0.5;
				return { x: side ? h.x : h.x - 92, y: side ? h.y - 42 : h.y, at: { x: h.x, y: h.y, w: 132, h: 48 } };
			}
			if (p === 'knob') {
				const h = onEdge(c, c.head + 2.35);
				return { x: h.x + Math.cos(c.head + 2.35) * 54, y: h.y + Math.sin(c.head + 2.35) * 54, at: { x: h.x, y: h.y, w: 40, h: 40, round: true } };
			}
			if (p === 'shared') {
				const g = model.groups.find((x) => x.uids.length > 1);
				const l = g?.labels[0];
				if (!g || !l) return null;
				const q = origins[g.key];
				return box({ ...l, w: l.w * model.lod.labels[l.key].e }, { x: q.x - g.ox, y: q.y - g.oy });
			}
			const l = own?.labels.find((x) => !x.b);
			if (p === 'meaning') return l ? box({ ...l, w: l.w * model.lod.labels[l.key].e }) : null;
			const b = own?.bubbles?.find((x) => (p === 'title' ? model.lod.bubbles[x.key].open : p === 'bubble' || !model.lod.bubbles[x.key].open)) ?? own?.bubbles?.at(p === 'title' ? 0 : -1);
			if (!b) return null;
			if (p === 'title') return box(b.label);
			if (p === 'count') return model.lod.bubbles[b.key].open ? null : { x: b.x + move.x + b.r * ((own?.bubbles ?? []).some((o) => o !== b && o.x > b.x) ? -1.16 : 1.16), y: b.y + move.y + b.r * 0.42, at: { x: b.x + move.x, y: b.y + move.y + b.r * 0.3, w: b.r * 1.2, h: 34 } };
			const out = ring(b.x + move.x, b.y + move.y, b.r + 12, -Math.PI * 0.78);
			return { ...out, at: { ...out.at, w: b.r * 2, h: b.r * 2 } };
		})
	);
	/** The number pressed last: its part is ringed for a moment. */
	let lit = $state<number | null>(null);
	let off: ReturnType<typeof setTimeout> | undefined;
	export function light(i: number) {
		touched = true;
		lit = null;
		clearTimeout(off);
		requestAnimationFrame(() => (lit = i));
		off = setTimeout(() => (lit = null), 2600);
	}
	$effect(() => () => clearTimeout(off));

	/** Puts it all back as it was at first. */
	export function reset() {
		hand = {};
		live = null;
		card = null;
		close = null;
	}
	// A word taken off takes where it stood with it.
	$effect(() => {
		const here = new Set(words.map((w) => w.uid));
		untrack(() => {
			if (Object.keys(hand).some((u) => !here.has(u))) hand = Object.fromEntries(Object.entries(hand).filter(([u]) => here.has(u)));
		});
	});

	let down: { x: number; y: number } | null = null;
	function spot(ev: MouseEvent) {
		if ((ev.target as Element).closest('button, select, .card')) return;
		card = null;
		if (!onspot || !frame || !down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) return;
		const b = frame.getBoundingClientRect();
		const at = place({ x: (ev.clientX - b.left - width / 2) / k + near.x, y: (ev.clientY - b.top - midY) / k + near.y });
		touched = true;
		onspot(at);
	}
	function openBubble(key: string) {
		touched = true;
		const b = model.groups.flatMap((g) => g.bubbles ?? []).find((x) => x.key === key);
		if (!b) return;
		close = { x: b.x, y: b.y, k: Math.max(1.5, 0.95 / BASE) };
		onact('open', key);
	}
	/** A press anywhere in a circle picks it, as in the app: its link button shows then. */
	function pressIn(ev: PointerEvent) {
		down = { x: ev.clientX, y: ev.clientY };
		if (!frame) return;
		const b = frame.getBoundingClientRect();
		const p = { x: (ev.clientX - b.left - width / 2) / k + near.x, y: (ev.clientY - b.top - midY) / k + near.y };
		const hit = now.find((c) => Math.hypot(p.x - c.x, p.y - c.y) < c.r + 10);
		if (hit && !(ev.target as Element).closest('.over')) onact('pick', hit.uid);
	}
</script>

<svelte:window onpointermove={moving} onpointerup={let_go} onpointercancel={let_go} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div class="demo stage" role="group" aria-label={label} dir="ltr" style="height: {tall}px" bind:this={frame} bind:clientWidth={width} onclick={spot} onpointerdowncapture={pressIn}>
	{#if width}
		<div class="world" class:glide={ms(1) > 0} style="transform: {shift}; --dk: {k}">
			{#each now.filter((c) => wordOf(c.uid).box) as c (c.uid)}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="thing" class:picked={picking?.includes(c.uid)} style="transform: translate({c.x}px, {c.y}px) translate(-50%, -50%)" {dir} onpointerdown={(ev) => begin(c.uid, 'move', ev)}>{@render box?.(wordOf(c.uid))}</div>
			{/each}
			<BoardWorld
				{circles}
				groups={model.groups}
				{origins}
				{locale}
				{k}
				lod={model.lod}
				active={card?.id ?? null}
				dragging={live?.uid ?? null}
				live={!!live}
				onbubble={openBubble}
				onmovestart={(uid, ev) => begin(uid, 'move', ev)}
				onsizestart={(uid, ev) => begin(uid, 'size', ev)}
				onnudge={(uid, dx, dy) => {
					const c = settled.find((o) => o.uid === uid)!;
					touched = true;
					settle(uid, 'move', { ...within(c.x + dx, c.y + dy), r: c.r });
				}}
				onscale={(uid, s) => {
					const c = settled.find((o) => o.uid === uid)!;
					settle(uid, 'size', { x: c.x, y: c.y, r: wordOf(uid).r * Math.min(1.35, s) });
				}}
				onremove={(uid) => {
					touched = true;
					card = null;
					words = words.filter((w) => w.uid !== uid);
					onact('remove', uid);
				}}
				ontarget={(uid, l) => {
					words = words.map((w) => (w.uid === uid ? { ...w, to: l as 'ar' } : w));
					card = null;
					onact('target', uid);
				}}
				onshow={() => {}}
				onhide={() => {}}
				ongrab={() => (card = null)}
				onpin={show}
				onfocusitem={() => {}}
				onunlink={() => onact('remove', '')}
			/>
			{#each spots as s, i (i)}
				{#if s}
					{#if lit === i}<div class="lit" class:round={s.at.round} style="transform: translate({s.at.x - s.at.w / 2 - 8}px, {s.at.y - s.at.h / 2 - 8}px); width: {s.at.w + 16}px; height: {s.at.h + 16}px" aria-hidden="true"></div>{/if}
					<button type="button" class="nb over" class:on={lit === i} style="transform: translate({s.x}px, {s.y}px) translate(-50%, -50%) scale({Math.max(1, 0.8 / k)})" aria-label={fill(d.number, { n: num(locale, i + 1), a: partNames[i] ?? '' })} onclick={() => light(i)}>{num(locale, i + 1)}</button>
				{/if}
			{/each}
		</div>
		{#if card && said}
			<div class="card over" {dir} role="status" style="left: {card.x}px; top: {card.y}px">
				<b lang={'lang' in said ? said.lang : undefined}>{said.title}</b>
				{#if said.sub}<small>{said.sub}</small>{/if}
				{#if said.words.length}<p>{#each said.words as w (w.lang)}<bdi lang={w.lang} style="--c: var(--l-{w.lang})">{w.text}</bdi>{/each}</p>{/if}
			</div>
		{/if}
		{#if controls}<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="controls over" onclickcapture={() => (touched = true)}>{@render controls()}</div>{/if}
		{#if zoom && touched}<div class="over"><ZoomBar {locale} k={near.k} onzoom={(f) => ((touched = true), (close = near.k * f <= 1.05 ? null : { ...near, k: Math.min(2.4, near.k * f) }))} onfit={() => (close = null)} /></div>{/if}
	{/if}
	{#if !touched}
		<p class="try" {dir}>
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M9 11V5.500a1.700 1.700 0 0 1 3.400 0V10l5 1a2.300 2.300 0 0 1 1.800 2.700l-1 4.600A3.400 3.400 0 0 1 14.900 21h-2.700a3.400 3.400 0 0 1-2.700-1.300L5.300 14.300a1.600 1.600 0 0 1 2.300-2.200L9 13.200z" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linejoin="round" /><path d="M5.500 7.500a5.300 5.300 0 0 1 10.400-1.600" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" /></svg>
			{d.tryIt}
		</p>
	{/if}
</div>

<style>
	.demo {
		position: relative;
		overflow: hidden;
		width: 100%;
		border: 1px solid var(--hairline);
		border-radius: 1rem;
		background: var(--plane-bg) radial-gradient(var(--dot-soft) 1.2px, transparent 1.7px) 0 0 / 24px 24px;
		user-select: none;
		-webkit-user-select: none;
	}
	.world {
		position: absolute;
		left: 0;
		top: 0;
		width: 0;
		height: 0;
		transform-origin: 0 0;
	}
	.world.glide {
		transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	/* What is held here never scrolls the page; everywhere else a finger does. */
	.demo :global(.head),
	.demo :global(.knob) {
		touch-action: none;
	}
	.thing {
		position: absolute;
		left: 0;
		top: 0;
		width: max-content;
		cursor: grab;
		touch-action: none;
	}
	.thing.picked {
		outline: 3px dashed var(--accent);
		outline-offset: 6px;
		border-radius: var(--radius);
	}
	.world :global(.knob) {
		--kn: calc(25px / var(--dk)) !important;
	}
	.nb {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 2px solid var(--plane-bg);
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		font: inherit;
		font-size: 17px;
		font-weight: 700;
		cursor: pointer;
	}
	.nb::after {
		content: '';
		position: absolute;
		inset: -7px;
		border-radius: 50%;
	}
	.nb:hover,
	.nb.on {
		filter: brightness(1.15);
	}
	.nb:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.lit {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 3;
		border: 4px solid var(--accent);
		border-radius: 14px;
		pointer-events: none;
	}
	.lit.round {
		border-radius: 50%;
	}
	@media (prefers-reduced-motion: no-preference) {
		.lit {
			animation: lit 0.65s ease-in-out infinite alternate;
		}
		.try svg {
			animation: nudge 1.1s ease-in-out infinite alternate;
		}
	}
	@keyframes lit {
		to {
			opacity: 0.25;
		}
	}
	@keyframes nudge {
		to {
			translate: 0 3px;
		}
	}
	.stage .card {
		position: absolute;
		z-index: 6;
		width: 210px;
		padding: 0.6rem 0.8rem;
		border-radius: var(--radius);
		box-shadow: 0 8px 24px var(--shadow);
		line-height: 1.35;
	}
	.card b,
	.card small {
		display: block;
	}
	.card small {
		margin-block-start: 0.2rem;
		color: var(--muted);
	}
	.card p {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.7rem;
		margin: 0.1rem 0 0;
	}
	.card bdi {
		border-block-end: 2px solid var(--c);
		font-weight: 650;
	}
	.try {
		position: absolute;
		left: 0.6rem;
		bottom: 0.6rem;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0;
		padding: 0.3rem 0.8rem 0.3rem 0.6rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-text);
		font-size: 0.9rem;
		font-weight: 650;
		pointer-events: none;
	}
</style>
