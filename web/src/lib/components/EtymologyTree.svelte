<script lang="ts">
	import { ringsAround, zoomStep } from '#lib/rings.ts';
	import { siteBase } from '#lib/base.ts';
	import { fill, num, t, LOCALE_DIR, type Lang, type Locale } from '#lib/i18n.ts';
	import { settings } from '#lib/settings.svelte.ts';
	import {
		arrowEnds,
		assignKin,
		branchOf,
		circleEnds,
		ETY_SOURCES,
		foldLane,
		formKey,
		keyOf,
		glossesOf,
		layoutCircles,
		mirror,
		pickBranches,
		wiktionaryUrl,
		type Branch,
		type EtyTree,
		type Meanings,
		formsOf,
		laneOf,
		languageName,
		layoutTree,
		STEP_KINDS,
		type EtyForm,
		type EtymologySource,
		type EtyState,
		type LEdge,
		type LNode,
		type StepKind
	} from '#lib/etymology.ts';
	import type { Extra } from './Extras.svelte';

	const base = siteBase();

	/**
	 * One etymology tree on the Canvas screen: the user's own copy of what the dictionary records.
	 * Today's word at the bottom, older forms above, the oldest with a shadow. Each arrow carries how
	 * the word passed between the two forms; its label opens the explainer page. An arrow's end can
	 * be pulled off and dropped on another form, or deleted; none of that touches the data.
	 */
	let {
		e,
		locale,
		k,
		view,
		selected = false,
		mode = null,
		onmode,
		source,
		langs,
		onchange,
		onmeasure,
		oncommit,
		onremove,
		onscale,
		onspawn,
		onsave,
		isSaved = false,
		onlink,
		onunlink,
		linkState = 'none',
		say
	}: {
		e: Extra & { ety: EtyState };
		locale: Locale;
		/** Zoom of the plane. */
		k: number;
		/** Where the plane is, so the frame's bar stays in view on a tree larger than the screen. */
		view: { x: number; y: number };
		/** Pressed: the frame, its bar and its corners show. */
		selected?: boolean;
		/** Move or Resize was chosen from the list: the next drag anywhere on the tree does it. */
		mode?: 'move' | 'size' | null;
		onmode?: (mode: 'move' | 'size' | null) => void;
		source: EtymologySource;
		/** The languages shown: kin words of others stay out. */
		langs: Lang[];
		onchange: (uid: string, patch: Partial<Extra>) => void;
		/** Its drawn size, which it says by itself: no change of anyone's. */
		onmeasure: (uid: string, w: number, h: number) => void;
		oncommit: () => void;
		onremove: (uid: string) => void;
		/** A new size for this tree and every tree joined to it. */
		onscale: (uid: string, s: number) => void;
		/** Put another word's tree beside this one, joined to it. */
		onspawn: (wordId: string, title: string, from: string) => void;
		onsave: (uid: string) => void;
		/** Saved on the Saved screen as it is now. */
		isSaved?: boolean;
		/** Pick this tree to link with other things, or unlink it. */
		onlink?: (uid: string) => void;
		/** Takes this thing out of its links. */
		onunlink?: (uid: string) => void;
		linkState?: 'none' | 'linked' | 'picked';
		say: (text: string) => void;
	} = $props();

	const m = $derived(t(locale));
	const ety = $derived(e.ety);
	const tree = $derived(ety.trees[ety.n ?? 0] ?? ety.trees[0]);
	const s = $derived(ety.s ?? 1);
	const credit = $derived(ETY_SOURCES[tree?.e[0]?.s ?? '']);

	let names = $state<Record<string, string>>({});
	$effect(() => {
		source.names().then((n) => (names = n));
	});
	const langName = (code: string) => languageName(code, locale, names);

	/* ---- Kin: other words of the shown languages that share a form ---- */
	let kinOf = $state<Record<string, string[]>>({});
	$effect(() => {
		const keys = formsOf(tree?.e ?? []).map((f) => f.key);
		let gone = false;
		Promise.all(keys.map(async (key) => [key, await source.kin(key)] as const)).then((got) => {
			if (!gone) kinOf = Object.fromEntries(got);
		});
		return () => (gone = true);
	});
	const wordForm = $derived<EtyForm>({ l: ety.lang, t: ety.title, e: tree?.e ?? [] });
	const kinIds = $derived.by(() => {
		const forms = formsOf(tree?.e ?? []);
		const inTree = new Set(forms.map((f) => f.form.i).filter((x): x is string => !!x));
		return assignKin(forms, kinOf, ety.word, inTree, (id) => langs.includes(id.slice(0, 2) as Lang));
	});

	/** Up to three words per form are drawn as branches, with the steps between; none when the settings leave them out. */
	const circles = $derived(!settings.compactEty);
	const ldir = $derived(LOCALE_DIR[locale]);
	const BRANCH_LOOK = 8;
	let kinTrees = $state<Record<string, EtyTree[]>>({});
	$effect(() => {
		if (settings.ownPathOnly) return;
		const want = Object.values(kinIds).flatMap((ids) => ids.slice(0, BRANCH_LOOK)).filter((id) => !(id in kinTrees));
		if (!want.length) return;
		let gone = false;
		Promise.all(want.map(async (id) => [id, await source.trees(id).catch(() => [])] as const)).then((got) => {
			if (!gone) kinTrees = { ...kinTrees, ...Object.fromEntries(got) };
		});
		return () => (gone = true);
	});
	const selfKey = $derived(formKey(ety.lang, ety.title));
	const bareSelf = $derived(ety.title.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, ''));
	const isSelf = (f: EtyForm) => f.i === ety.word || (f.l === ety.lang && f.t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') === bareSelf);
	const branches = $derived.by(() => {
		const all: Record<string, Branch[]> = {};
		if (settings.ownPathOnly) return all;
		for (const [key, ids] of Object.entries(kinIds))
			for (const id of ids.slice(0, BRANCH_LOOK)) {
				const got = kinTrees[id] ? branchOf(id, { l: id.slice(0, 2), t: id.slice(3), i: id }, kinTrees[id], key, isSelf) : null;
				if (!got || !got.branch.path.length) continue;
				(all[got.at === 'self' ? selfKey : key] ??= []).push(got.branch);
			}
		const out: Record<string, Branch[]> = {};
		for (const [key, bs] of Object.entries(all)) {
			const picked = pickBranches(bs);
			if (picked.length) out[key] = picked;
		}
		return out;
	});
	const kin = $derived.by(() => {
		const out: Record<string, { id: string; label: string }[]> = {};
		if (settings.ownPathOnly) return out;
		const drawn = new Set(Object.values(branches).flatMap((bs) => bs.map((b) => b.id)));
		for (const [key, ids] of Object.entries(kinIds)) {
			const rest = ids.filter((id) => !drawn.has(id));
			if (rest.length) out[key] = rest.map((id) => ({ id, label: id.slice(3) }));
		}
		return out;
	});

	/* ---- Meanings of every form shown ---- */
	let means = $state<Record<string, Meanings | null>>({});
	// The tabs' meanings are kept under the word as the dictionaries spell it, without the vowels a card may show.
	const posKey = (p: string) => `${formKey(ety.lang, ety.word.slice(3))}#${p}`;
	$effect(() => {
		const keys = new Set<string>([selfKey, ...formsOf(tree?.e ?? []).map((f) => f.key)]);
		for (const bs of Object.values(branches)) for (const b of bs) for (const p of b.path) if (p.form.t) keys.add(keyOf(p.form));
		for (const tr of ety.trees) for (const p of tr.p) keys.add(posKey(p));
		const want = [...keys].filter((k) => !(k in means));
		if (!want.length) return;
		let gone = false;
		Promise.all(want.map(async (k) => [k, (await source.meanings(k)) ?? null] as const)).then((got) => {
			if (!gone) means = { ...means, ...Object.fromEntries(got) };
		});
		return () => (gone = true);
	});
	const meaningsOf = (f: EtyForm) => glossesOf(means[keyOf(f)] ?? undefined);
	/** How many meanings a step shows: all of them, or two when the settings ask for fewer. */
	const stepMeanings = $derived(settings.allStepMeanings ? 99 : 2);
	/** The card of a step has a meaning in full; on the step itself only a very long one is cut. */
	const STEP_CHARS = 170;
	const short = (g: string, n = STEP_CHARS) => (g.length <= n ? g : g.slice(0, n - 1).replace(/[\s,;:]+\S*$/, '') + '…');
	/** What a step says: its meanings once each, and how many more there are. */
	function stepText(f: EtyForm) {
		const g = meaningsOf(f);
		const all = [...new Set(g.list.map((x) => short(x)))];
		return { list: all.slice(0, stepMeanings), more: Math.max(0, all.length - stepMeanings), formOf: g.formOf };
	}

	/* ---- A step as a circle: its form in the middle and its meanings around it, as a word has on the board ---- */
	const CHAR = 5.9;
	const LINE = 14;
	/** A meaning's box: wrapped so it is about three times as wide as it is tall. */
	function meaningBox(text: string) {
		const one = text.length * CHAR + 10;
		const lines = Math.max(1, Math.ceil(one / 150));
		return { w: Math.round(lines === 1 ? one : Math.min(168, (one / lines) * 1.16 + 10)), h: lines * LINE + 4, lines };
	}
	function stepShape(f: EtyForm) {
		const st = stepText(f);
		const isWord = isSelf(f);
		const nameW = Math.max([...(f.t || '…')].length * (isWord ? 12.5 : 10.5), [...langName(f.l)].length * 6, [...(f.r ?? '')].length * 6.4, [...(f.b ?? '')].length * 6.4) + 12;
		const mid = { x: 0, y: 0, w: Math.max(56, Math.min(260, nameW)), h: 24 + 14 + (f.r ? 14 : 0) + (f.b ? 14 : 0) + (isWord ? 6 : 0) };
		const items = st.list.map((x, i) => ({ key: String(i), ...meaningBox(x) }));
		const extra = st.more ? [{ key: 'more', w: m.etyMoreMeanings(st.more).length * CHAR + 10, h: LINE + 2, lines: 1 }] : [];
		const least = Math.max(isWord ? 64 : 54, Math.hypot(mid.w / 2, mid.h / 2) + 6);
		if (!items.length) return { r: Math.round(Math.max(least, 58)), at: [], ...st, mid };
		const got = ringsAround([...items, ...extra], mid, () => [], 7, least);
		return { r: got.r, at: got.placed.map((p) => ({ x: p.x + got.r, y: p.y + got.r, w: p.w, h: p.h, text: p.key === 'more' ? null : st.list[+p.key] })), ...st, mid };
	}
	const shapesOf = $derived.by(() => {
		// Worked out once for each form while what they are made of stays the same.
		void means;
		void names;
		void stepMeanings;
		const kept = new Map<string, ReturnType<typeof stepShape>>();
		return (f: EtyForm) => {
			const key = `${keyOf(f)}|${f.t}|${f.r ?? ''}`;
			if (!kept.has(key)) kept.set(key, stepShape(f));
			return kept.get(key)!;
		};
	});

	/* ---- A step as a box: the same words, in lines under one another ---- */
	const BOX_W = 250;
	function boxText(f: EtyForm) {
		const st = stepText(f);
		const lines = st.list.reduce((a, x) => a + Math.ceil((x.length * CHAR) / (BOX_W - 22)), 0) + (st.more ? 1 : 0) + (st.list.length > 1 ? 0.3 * (st.list.length - 1) : 0);
		const w = Math.min(BOX_W, Math.max(0, ...st.list.map((x) => x.length * CHAR + 26)));
		return { ...st, lines, w };
	}
	// The box's two lines: the form, then its romanization, language and gloss (as the box shows them).
	const label = (f: EtyForm) => [f.t || '…', `${f.r ? f.r + ' · ' : ''}${f.b ? f.b + ' · ' : ''}${langName(f.l)}${f.g && !meaningsOf(f).list.length ? ` · “${f.g}”` : ''}`];
	const layout = $derived.by(() => {
		if (!tree) return null;
		if (!circles) return layoutTree({ word: wordForm, tree, kin, branches, fold: ety.fold, open: ety.open, label, extra: boxText, full: settings.fullTrees });
		const l = layoutCircles({ word: wordForm, tree, kin, branches, fold: ety.fold, open: ety.open, label, radius: (f) => shapesOf(f).r, full: settings.fullTrees });
		return ldir === 'rtl' ? mirror(l) : l;
	});
	const byId = $derived(new Map((layout?.nodes ?? []).map((n) => [n.id, n])));

	// The box the canvas fits around and the Saved screen keeps: the tree's size at its scale.
	$effect(() => {
		if (!layout) return;
		const w = Math.round(layout.w * s);
		const h = Math.round(layout.h * s);
		if (w !== e.w || h !== e.h) onmeasure(e.uid, w, h);
	});

	const kindText = (kd: string) => (STEP_KINDS as readonly string[]).includes(kd) ? m.kinds[kd as StepKind].label : kd;
	const explain = (kd: string) => `${base}/${locale}/etymology#${(STEP_KINDS as readonly string[]).includes(kd) ? kd : 'der'}`;
	const nameOf = (n: LNode | undefined) => (n?.form ? n.form.t || langName(n.form.l) : n?.word?.slice(3) ?? '');

	/* ---- Arrows: where each end is, and pulling them off ---- */
	type Drawn = LEdge & { x1: number; y1: number; x2: number; y2: number; loose: boolean; target?: LNode };
	const cut = $derived(new Set(ety.cut ?? []));
	const drawn = $derived.by((): Drawn[] => {
		if (!layout) return [];
		const out: Drawn[] = [];
		for (const ed of layout.edges) {
			if (cut.has(ed.id)) continue;
			const from = byId.get(ed.from);
			let to = byId.get(ed.to);
			if (!from || !to) continue;
			const mv = ety.moved?.[ed.id];
			let loose = false;
			const endsOf = circles ? circleEnds : arrowEnds;
			let ends = endsOf(from, to);
			if (mv && 'to' in mv) {
				const other = byId.get(mv.to);
				if (other) {
					to = other;
					ends = endsOf(from, other);
				}
			} else if (mv) {
				loose = true;
				ends = { ...ends, x2: mv.x, y2: mv.y };
			}
			out.push({ ...ed, ...ends, loose, target: to });
		}
		return out;
	});

	/** Where the arrows pulled off their words end, in the tree's own measure: the canvas counts them in what it fits. Before it is laid out, as they were kept. */
	export function looseEnds(): { x: number; y: number }[] {
		if (layout) return drawn.filter((d) => d.loose).map((d) => ({ x: d.x2, y: d.y2 }));
		return Object.values(ety.moved ?? {}).flatMap((mv) => ('to' in mv ? [] : [mv]));
	}

	function curve(d: { x1: number; y1: number; x2: number; y2: number }): string {
		if (circles) return `M${d.x1},${d.y1} L${d.x2},${d.y2}`;
		const dy = Math.max(30, Math.abs(d.y2 - d.y1) / 2);
		if (Math.abs(d.y2 - d.y1) < 20) {
			const dx = (d.x2 - d.x1) / 2;
			return `M${d.x1},${d.y1} C${d.x1 + dx},${d.y1} ${d.x2 - dx},${d.y2} ${d.x2},${d.y2}`;
		}
		return `M${d.x1},${d.y1} C${d.x1},${d.y1 + dy} ${d.x2},${d.y2 - dy} ${d.x2},${d.y2}`;
	}
	const span = (d: { x1: number; y1: number; x2: number; y2: number }) => Math.hypot(d.x2 - d.x1, d.y2 - d.y1) * 1.08;

	function setMoved(id: string, v: { x: number; y: number } | { to: string } | null) {
		const moved = { ...(ety.moved ?? {}) };
		if (v) moved[id] = v;
		else delete moved[id];
		onchange(e.uid, { ety: { ...ety, moved } });
	}

	/** The form under a point, other than the arrow's own older end. */
	function formAt(x: number, y: number, not: string): LNode | undefined {
		return layout?.nodes.find((n) => n.id !== not && (n.kind === 'word' || n.kind === 'form' || n.kind === 'root' || n.kind === 'kin') && x >= n.x && x <= n.x + n.w && y >= n.y && y <= n.y + n.h);
	}
	function nearest(x: number, y: number, not: string): LNode | undefined {
		let best: LNode | undefined;
		let bd = 140;
		for (const n of layout?.nodes ?? []) {
			if (n.id === not || !(n.kind === 'word' || n.kind === 'form' || n.kind === 'root' || n.kind === 'kin')) continue;
			const d = Math.hypot(n.x + n.w / 2 - x, n.y + n.h / 2 - y);
			if (d < bd) {
				bd = d;
				best = n;
			}
		}
		return best;
	}

	function drop(d: Drawn, x: number, y: number) {
		const hit = formAt(x, y, d.from);
		if (hit) join(d, hit);
		else {
			setMoved(d.id, { x: Math.round(x), y: Math.round(y) });
			say(m.etyDetached);
		}
		oncommit();
	}
	function join(d: Drawn, n: LNode) {
		setMoved(d.id, n.id === d.to ? null : { to: n.id });
		say(fill(m.etyJoined, { w: nameOf(n) }));
	}

	/** A new size keeps one point of the tree still (ax, ay from 0 to 1): the corner across from the one held, or its middle. */
	type Size = { mode: 'size'; pid: number; ax: number; ay: number; px: number; py: number; from: number; ox: number; oy: number; ow: number; oh: number; os: number };
	type Drag =
		| { mode: 'head'; d: Drawn; sx: number; sy: number; x: number; y: number; pid: number }
		| { mode: 'move'; pid: number; sx: number; sy: number; ox: number; oy: number }
		| Size;
	let drag: Drag | null = null;
	let ghost = $state<{ id: string; x: number; y: number } | null>(null);

	function startHead(d: Drawn, ev: PointerEvent) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
		drag = { mode: 'head', pid: ev.pointerId, d, sx: ev.clientX, sy: ev.clientY, x: d.x2, y: d.y2 };
		ghost = { id: d.id, x: d.x2, y: d.y2 };
	}
	function startMove(ev: PointerEvent) {
		if (ev.pointerType === 'mouse' && ev.button !== 0) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
		drag = { mode: 'move', pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, ox: e.x, oy: e.y };
	}
	function startSize(ax: number, ay: number, ev: PointerEvent) {
		if ((ev.pointerType === 'mouse' && ev.button !== 0) || !inner) return;
		ev.preventDefault();
		ev.stopPropagation();
		(ev.currentTarget as Element).setPointerCapture?.(ev.pointerId);
		const b = inner.getBoundingClientRect();
		const px = b.left + b.width * ax;
		const py = b.top + b.height * ay;
		drag = { mode: 'size', pid: ev.pointerId, ax, ay, px, py, from: Math.hypot(ev.clientX - px, ev.clientY - py), ox: e.x, oy: e.y, ow: e.w, oh: e.h, os: s };
	}
	/** Sets the size, with the still point of the tree where it was. */
	function sizeTo(want: number, d: Pick<Size, 'ax' | 'ay' | 'ox' | 'oy' | 'ow' | 'oh' | 'os'>) {
		const to = Math.round(Math.min(2.5, Math.max(0.4, want)) * 100) / 100;
		onscale(e.uid, to);
		const f = to / d.os;
		const x = Math.round(d.ox + d.ow * (1 - f) * d.ax);
		const y = Math.round(d.oy + d.oh * (1 - f) * d.ay);
		if (x !== e.x || y !== e.y) onchange(e.uid, { x, y });
	}
	function move(ev: PointerEvent) {
		if (!drag || ev.pointerId !== drag.pid) return;
		if (ev.pointerType === 'mouse' && ev.buttons === 0) return end();
		if (drag.mode === 'head') {
			ghost = { id: drag.d.id, x: drag.x + (ev.clientX - drag.sx) / (k * s), y: drag.y + (ev.clientY - drag.sy) / (k * s) };
		} else if (drag.mode === 'move') {
			onchange(e.uid, { x: Math.round(drag.ox + (ev.clientX - drag.sx) / k), y: Math.round(drag.oy + (ev.clientY - drag.sy) / k) });
		} else {
			// Pressed close to the still point, a small move would be a large share of the way: it counts against 40 pixels at least.
			const by = Math.hypot(ev.clientX - drag.px, ev.clientY - drag.py) - drag.from;
			sizeTo(drag.os * (1 + by / Math.max(40, drag.from)), drag);
		}
	}
	function end() {
		if (!drag) return;
		const d = drag;
		drag = null;
		if (d.mode === 'head' && ghost) {
			const g = ghost;
			ghost = null;
			// A click without a move leaves the arrow as it is.
			if (Math.hypot(g.x - d.x, g.y - d.y) > 4) drop(d.d, g.x, g.y);
			return;
		}
		if (mode) onmode?.(null);
		oncommit();
	}

	function headKeys(d: Drawn, ev: KeyboardEvent) {
		const step = ev.shiftKey ? 60 : 20;
		const dirs: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
		const v = dirs[ev.key];
		if (v) {
			ev.preventDefault();
			setMoved(d.id, { x: d.x2 + v[0], y: d.y2 + v[1] });
			if (!d.loose) say(m.etyDetached);
			oncommit();
		} else if (ev.key === 'Enter' && d.loose) {
			ev.preventDefault();
			const n = nearest(d.x2, d.y2, d.from);
			if (n) {
				join(d, n);
				oncommit();
			}
		} else if (ev.key === 'Delete' || ev.key === 'Backspace') {
			ev.preventDefault();
			remove(d);
		} else if (ev.key === 'Escape' && ety.moved?.[d.id]) {
			ev.preventDefault();
			setMoved(d.id, null);
			oncommit();
		}
	}
	function remove(d: Drawn) {
		const moved = { ...(ety.moved ?? {}) };
		delete moved[d.id];
		onchange(e.uid, { ety: { ...ety, cut: [...(ety.cut ?? []), d.id], moved } });
		oncommit();
		say(m.etyArrowDeleted);
	}
	/** The arrows go back to how the dictionary has them. */
	export function reset() {
		onchange(e.uid, { ety: { ...ety, cut: [], moved: {} } });
		oncommit();
		say(m.etyResetDone);
	}
	/** Some arrow was moved or deleted: the canvas's list then offers to put them back. */
	export const isChanged = () => changed;
	const changed = $derived(!!(ety.cut?.length || Object.keys(ety.moved ?? {}).length));

	function boxKeys(mode: 'move' | 'size', ev: KeyboardEvent) {
		const step = ev.shiftKey ? 80 : 20;
		const dirs: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
		const v = dirs[ev.key];
		if (!v) return;
		ev.preventDefault();
		if (mode === 'move') onchange(e.uid, { x: e.x + v[0], y: e.y + v[1] });
		else sizeTo(s + (v[0] + v[1]) / 200, { ax: 0, ay: 0, ox: e.x, oy: e.y, ow: e.w, oh: e.h, os: s });
		oncommit();
	}

	/* ---- The frame a pressed tree wears ---- */
	let inner: HTMLElement | undefined = $state();
	let barFocus = $state(false);
	const framed = $derived((selected || barFocus) && !onlink);
	const FRAME_TOP = 64;
	const BAR_H = 46;
	/** Above the tree, or at the top of the screen while the tree's top is out of view; as large on screen at every zoom. */
	const barTop = $derived(Math.min(Math.max(-(BAR_H + 6) / k, (FRAME_TOP - view.y) / k - e.y), e.h));
	const barLeft = $derived(Math.min(Math.max(0, (12 - view.x) / k - e.x), e.w * 0.8));
	const CORNERS: [string, number, number][] = [
		['nw', 1, 1],
		['ne', 0, 1],
		['sw', 1, 0],
		['se', 0, 0]
	];

	/* ---- Folding and kin ---- */
	function setFold(id: string, folded: boolean) {
		hintDone();
		onchange(e.uid, { ety: { ...ety, fold: { ...(ety.fold ?? {}), [id]: folded } } });
		oncommit();
	}
	/** A branch folded at one of its steps, or opened to show them all (at 0). */
	function setLane(lane: string, at: number) {
		onchange(e.uid, { ety: { ...ety, fold: foldLane(ety.fold, lane, at), open: (ety.open ?? []).filter((x) => x !== `${lane}~`) } });
		oncommit();
		hintDone();
	}
	/** The step of a branch that has others before it in view: folding it puts them behind "…". */
	const foldsAt = (n: LNode) => {
		const l = laneOf(n.id);
		return l && l.at > 0 && byId.has(`${l.lane}.${l.at - 1}`) ? l : null;
	};

	/* ---- The first tree a person opens says what "…" is for ---- */
	const HINT_KEY = 'ety-hint-seen';
	let hint = $state(false);
	$effect(() => {
		try {
			hint = localStorage.getItem(HINT_KEY) !== '1';
		} catch {
			hint = false;
		}
	});
	/** The dots nearest to the word itself, which is what the view opens on. */
	const hintNode = $derived.by(() => {
		if (!hint || !layout) return undefined;
		const word = layout.nodes.find((n) => n.kind === 'word');
		const far = (n: { x: number; y: number }) => (word ? Math.hypot(n.x - word.x, n.y - word.y) : 0);
		return layout.nodes.filter((n) => n.kind === 'skip' || n.kind === 'stub').sort((a, b) => far(a) - far(b))[0];
	});
	function hintDone() {
		if (!hint) return;
		hint = false;
		try {
			localStorage.setItem(HINT_KEY, '1');
		} catch {
			/* private mode: it says so again next time */
		}
	}
	function toggleOpen(id: string) {
		const open = new Set(ety.open ?? []);
		if (open.has(id)) open.delete(id);
		else open.add(id);
		onchange(e.uid, { ety: { ...ety, open: [...open] } });
		oncommit();
	}
	function pick(n: number) {
		onchange(e.uid, { ety: { ...ety, n, fold: {}, open: [], cut: [], moved: {} } });
		oncommit();
	}

	const hasEarlier = (n: LNode) => !!n.form?.e?.length;
	const uid = $derived(e.uid);

	/* ---- Tabs: a word with several etymologies names each by part of speech and first meaning ---- */
	const POS: Record<string, string> = { adj: 'adjective', adv: 'adverb', intj: 'interjection', prep: 'preposition', particle: 'particle', phrase: 'phrase', noun: 'noun', verb: 'verb' };
	const posName = (p: string) => (POS[p] && (m.pos as Record<string, string>)[POS[p]]) || p;
	function tabLabel(tr: EtyTree, i: number): string {
		const p = tr.p[0];
		if (!p) return fill(m.etyWhich, { n: num(locale, i + 1), m: num(locale, ety.trees.length) });
		const g = glossesOf(means[posKey(p)] ?? undefined).list[0];
		return g ? `${posName(p)} · ${short(g, 24)}` : posName(p);
	}

	/* ---- The card of a step: its meanings, where it came from and went, its source ---- */
	let card = $state<string | null>(null);
	const cardNode = $derived(card ? byId.get(card) : undefined);
	const isCircle = (n: LNode) => circles && !!n.form && n.kind !== 'stub' && n.kind !== 'more' && n.kind !== 'skip';
	const far = $derived(k * s < 0.5);
	const stepK = $derived(zoomStep(k * s));
	/** Zoomed out, a step says only what it is, as large as its circle has room for. */
	const farFont = (n: LNode) => {
		const chars = Math.max(2, [...(n.form?.t || '…')].length);
		return Math.round(Math.max(18, Math.min(11 / stepK, (n.w * 0.86) / (chars * 0.6), n.w * 0.3)));
	};
	// A step's card keeps about the same size on screen at any zoom, so it can be read and closed.
	const cardScale = $derived(Math.min(6, Math.max(0.35, 1 / (k * s))));
	function toggleFold(n: LNode) {
		setFold(n.id, !n.folded);
	}
</script>

<svelte:window onpointermove={move} onpointerup={end} onpointercancel={end} />

<!-- The direction is set as CSS, not as a dir attribute: the attribute is written again whenever anything here
     changes, which is at every step of a drag of the canvas, and each write restyles the whole tree. -->
<section
	class="ety"
	class:picked={linkState === 'picked'}
	aria-label={fill(m.etyTitle, { w: ety.title })}
	style="transform: translate({e.x}px, {e.y}px); direction: {ldir}"
>
	{#if layout}
		<div class="frame" class:on={framed} style="width: {layout.w * s}px; height: {layout.h * s}px; --u: {1 / k}px"></div>
	{/if}
	<!-- Always there for the keyboard and for screen readers; seen while the tree is picked. -->
	<div
		class="bar"
		class:on={(framed && !mode) || !!onlink}
		data-no-pan
		role="group"
		aria-label={fill(m.etyControls, { w: ety.title })}
		style="left: {barLeft}px; top: {barTop}px; transform: scale({1 / k})"
		onfocusin={(ev) => (barFocus = (ev.target as Element).matches(':focus-visible'))}
		onfocusout={() => (barFocus = false)}
	>
		<button
			type="button"
			class="grip ety-t"
			title={onlink ? undefined : m.etyMove}
			aria-label={fill(m.moveItem, { a: fill(m.etyTitle, { w: ety.title }) })}
			onpointerdown={(ev) => (onlink ? (ev.preventDefault(), onlink(uid)) : startMove(ev))}
			onclick={(ev) => onlink && ev.detail === 0 && onlink(uid)}
			aria-pressed={onlink ? linkState === 'picked' : undefined}
			onkeydown={(ev) => !onlink && boxKeys('move', ev)}
		>
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>
		</button>
		<h2 class="title" class:sr-only={!onlink}><bdi lang={ety.lang} dir="auto">{ety.title}</bdi></h2>
		{#if !onlink}
			{#if linkState === 'linked'}<button type="button" class="chain chain-btn" title={fill(m.unlinkOne, { a: ety.title })} aria-label={fill(m.unlinkOne, { a: ety.title })} onclick={() => onunlink?.(uid)}><svg class="c-ic" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg><svg class="c-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg></button>{/if}
			{#if ety.trees.length > 1}
				{#each ety.trees as _, i (i)}
					<button type="button" class="pill ety-t" aria-pressed={(ety.n ?? 0) === i} onclick={() => pick(i)}>{tabLabel(ety.trees[i], i)}</button>
				{/each}
			{/if}
			{#if changed}
				<button type="button" class="pill ety-t" onclick={reset}>{m.etyReset}</button>
			{/if}
			<button type="button" class="pill ety-t" class:done={isSaved} aria-pressed={isSaved} onclick={() => onsave(uid)}
				><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"
					><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" /></svg
				>
				{isSaved ? m.saved : m.saveShort}</button
			>
			<button type="button" class="round ety-t" title={m.close} aria-label={fill(m.removeItem, { a: fill(m.etyTitle, { w: ety.title }) })} onclick={() => onremove(uid)}>
				<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
			</button>
		{/if}
	</div>

	{#if layout}
		<div class="inner" class:bare={circles} bind:this={inner} style="width: {layout.w}px; height: {layout.h}px; transform: scale({s})" dir="ltr">
			<svg class="arrows" width={layout.w} height={layout.h} aria-hidden="true">
				<defs>
					<marker id="ety-head-{uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 z" class="head" />
					</marker>
					<marker id="ety-head-u-{uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 z" class="head unsure" />
					</marker>
				</defs>
				{#each drawn as d (d.id)}
					{@const g = ghost?.id === d.id ? { ...d, x2: ghost.x, y2: ghost.y } : d}
					{@const L = span(g)}
					{#if d.uncertain && !d.dotted}
						<path d={curve(g)} class="edge unsure" style="stroke-dasharray: 0 18 {Math.max(0, L - 36)} 4000" />
						<path d={curve(g)} class="edge unsure" style="stroke-dasharray: 4 3 4 3 4 {Math.max(0, L - 36)} 4 3 4 3 4 4000" marker-end="url(#ety-head-u-{uid})" />
					{:else}
						<path d={curve(g)} class="edge" class:dotted={d.dotted} class:loose={g.loose || ghost?.id === d.id} marker-end={d.dotted ? undefined : `url(#ety-head-${uid})`} />
					{/if}
				{/each}
			</svg>

			{#snippet whichBtn()}
				{@const at = ety.n ?? 0}
				{@const next = (at + 1) % ety.trees.length}
				<button type="button" class="which ety-t" dir={ldir} title={tabLabel(ety.trees[next], next)} aria-label={fill(m.etyWhich, { n: num(locale, at + 1), m: num(locale, ety.trees.length) })} onclick={() => pick(next)}
					>{num(locale, at + 1)} / {num(locale, ety.trees.length)} <span aria-hidden="true">{ldir === 'rtl' ? '‹' : '›'}</span></button
				>
			{/snippet}
			{#snippet foldBtn(n: LNode, folded: boolean, run: () => void)}
				<button
					type="button"
					class="fold ety-t"
					aria-pressed={folded}
					title={folded ? fill(m.etyUnfoldAt, { w: nameOf(n) }) : fill(m.etyFold, { w: nameOf(n) })}
					aria-label={folded ? fill(m.etyUnfoldAt, { w: nameOf(n) }) : fill(m.etyFold, { w: nameOf(n) })}
					onclick={run}
				>
					<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"
						><path d={!circles && !laneOf(n.id) ? (folded ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6') : (folded ? ldir !== 'rtl' : ldir === 'rtl') || !circles ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg
					>
				</button>
			{/snippet}
			{#if credit}<cite class="credit" lang="it" dir="ltr" title={credit.full}>{credit.short}</cite>{/if}
			{#each layout.nodes as n (n.id)}
				{#if n.kind === 'stub'}
					<button type="button" class="node stub ety-t" dir={ldir} style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px" onclick={() => setFold(n.id.slice(0, -1), false)}>
						{fill(m.etyUnfold, { n: num(locale, n.count ?? 0) })}
					</button>
				{:else if n.kind === 'skip'}
					<button
						type="button"
						class="node skip ety-t"
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px"
						aria-expanded="false"
						aria-label={fill(m.etySkip, { n: num(locale, n.count ?? 0), w: n.word?.slice(3) ?? '' })}
						title={fill(m.etySkip, { n: num(locale, n.count ?? 0), w: n.word?.slice(3) ?? '' })}
						onclick={() => setLane(n.id.slice(0, -1), 0)}>…</button
					>
				{:else if n.kind === 'more'}
					<button type="button" class="node more ety-t" dir={ldir} style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px" aria-expanded={(ety.open ?? []).includes(n.id)} onclick={() => toggleOpen(n.id)}>
						{fill(m.etyMore, { n: num(locale, n.count ?? 0) })}
					</button>
				{:else if isCircle(n)}
					{@const f = n.form!}
					{@const g = shapesOf(f)}
					{@const lane = foldsAt(n)}
					{@const app = n.kind === 'word' ? ety.lang : n.word ? n.word.slice(0, 2) : f.i ? f.i.slice(0, 2) : ''}
					<div
						class="circ {n.kind}"
						class:oldest={n.oldest}
						class:unsure={!!f.u}
						class:far
						class:app={!!app}
						class:shown={card === n.id}
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px{app ? `; --c: var(--l-${app})` : ''}"
						title={n.oldest ? m.etyRoot : undefined}
					>
						<button type="button" class="form ety-t" aria-expanded={card === n.id} aria-label={fill(m.etyOpenCard, { w: f.t || langName(f.l) })} onclick={() => (card = card === n.id ? null : n.id)}>
							<bdi class="term" lang={f.l.split('-')[0]} dir="auto" style={far ? `font-size: ${farFont(n)}px` : undefined}>{f.t || '…'}</bdi>
						</button>
						{#if f.r && !far}<span class="tr">{f.r}</span>{/if}
						{#if f.b && !far}<span class="tr"><bdi lang={f.l.split('-')[0]} dir="auto">{f.b}</bdi></span>{/if}
						<span class="lname" style={far ? `font-size: ${Math.round(farFont(n) * 0.55)}px` : undefined}>{langName(f.l)}</span>
						{#if far}
							{#if g.list.length && !g.formOf}<span class="count" style="font-size: {Math.round(farFont(n) * 0.5)}px">{m.meanings(g.list.length + g.more)}</span>{/if}
						{:else if g.list.length}
							<ul class="means spread" dir="auto" lang="en">
								{#each g.at as x, i (i)}<li class:of={g.formOf} class:rest={x.text === null} lang={x.text === null ? locale : undefined} dir={x.text === null ? ldir : undefined} style="left: {x.x - x.w / 2}px; top: {x.y - x.h / 2}px; width: {x.w}px; height: {x.h}px">{x.text ?? m.etyMoreMeanings(g.more)}</li>{/each}
							</ul>
						{:else}
							<span class="none">{m.etyNoMeaning}</span>
						{/if}
						{#if lane}{@render foldBtn(n, false, () => setLane(lane.lane, lane.at))}{/if}
						{#if n.kind === 'word' && ety.trees.length > 1}{@render whichBtn()}{/if}
						{#if n.kind !== 'word' && n.kind !== 'kin' && !n.id.endsWith('^') && !n.id.includes('>') && hasEarlier(n)}
							{@render foldBtn(n, !!n.folded, () => toggleFold(n))}
						{/if}
						{#if (n.word || f.i) && (n.word ?? f.i) !== ety.word}
							{@const wid = (n.word ?? f.i)!}
							<button type="button" class="open ety-t" title={fill(m.etyShowTree, { w: wid.slice(3) })} aria-label={fill(m.etyShowTree, { w: wid.slice(3) })} onclick={() => onspawn(wid, wid.slice(3), uid)}>
								<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
							</button>
						{/if}
					</div>
				{:else if n.kind === 'kin' && !n.form}
					{@const lang = n.word?.slice(0, 2) ?? ''}
					<button
						type="button"
						class="node kin ety-t"
						dir={ldir}
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px"
						aria-label={fill(m.etyShowTree, { w: n.word?.slice(3) ?? '' })}
						onclick={() => n.word && onspawn(n.word, n.word.slice(3), uid)}
						><bdi {lang} dir="auto">{n.word?.slice(3)}</bdi> <span class="lang">{langName(lang)}</span></button
					>
				{:else if n.form}
					{@const lane = foldsAt(n)}
					{@const bt = boxText(n.form)}
					{@const wid = n.word ?? n.form.i}
					<div
						class="node {n.kind === 'kin' ? 'form leaf' : n.kind}"
						class:oldest={n.oldest}
						class:unsure={!!n.form.u}
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px"
						title={n.oldest ? m.etyRoot : undefined}
					>
						<bdi class="term" lang={n.form.l.split('-')[0]} dir="auto">{n.form.t || '…'}</bdi>
						<span class="sub">{#if n.form.r}<span class="tr">{n.form.r}</span> · {/if}{#if n.form.b}<bdi lang={n.form.l.split('-')[0]} dir="auto">{n.form.b}</bdi> · {/if}{langName(n.form.l)}{#if n.form.g && !bt.list.length} · “{n.form.g}”{/if}</span>
						{#if bt.list.length}
							<ul class="bmeans" lang="en" dir="auto">
								{#each bt.list as x, i (i)}<li class:of={bt.formOf}>{x}</li>{/each}
								{#if bt.more}<li lang={locale} dir={ldir}>{m.etyMoreMeanings(bt.more)}</li>{/if}
							</ul>
						{/if}
						{#if lane}{@render foldBtn(n, false, () => setLane(lane.lane, lane.at))}{/if}
						{#if n.kind === 'word' && ety.trees.length > 1}{@render whichBtn()}{/if}
						{#if n.kind !== 'word' && !laneOf(n.id) && hasEarlier(n)}{@render foldBtn(n, !!n.folded, () => toggleFold(n))}{/if}
						{#if wid && wid !== ety.word}
							<button type="button" class="open ety-t" title={fill(m.etyShowTree, { w: wid.slice(3) })} aria-label={fill(m.etyShowTree, { w: wid.slice(3) })} onclick={() => onspawn(wid, wid.slice(3), uid)}>
								<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
							</button>
						{/if}
					</div>
				{/if}
			{/each}

			{#if hintNode}
				<div class="hint" data-no-pan dir={ldir} role="note" style="left: {hintNode.x + hintNode.w / 2}px; top: {hintNode.y - 12}px; transform: translate(-50%, -100%) scale({cardScale})">
					{m.etyHint}
					<button type="button" class="round ety-t" aria-label={m.dismissHint} onclick={hintDone}>
						<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
					</button>
				</div>
			{/if}
			{#each drawn as d (d.id)}
				{#if !d.dotted}
					{@const g = ghost?.id === d.id ? { ...d, x2: ghost.x, y2: ghost.y } : d}
					{#if !g.loose && ghost?.id !== d.id && (d.kinds.length || d.uncertain)}
						<div class="labels" dir={ldir} style="left: {(g.x1 + g.x2) / 2}px; top: {(g.y1 + g.y2) / 2}px">
							{#each d.kinds as kd (kd)}
								<a class="label ety-t" href={explain(kd)}>{kindText(kd)}</a>
							{/each}
							{#if d.uncertain}
								<a class="label unsure ety-t" href="{base}/{locale}/etymology#uncertain">{m.etyUncertain}</a>
							{/if}
						</div>
					{/if}
					<button
						type="button"
						class="end ety-t"
						class:loose={g.loose}
						style="left: {g.x2}px; top: {g.y2}px"
						aria-label={fill(m.etyArrow, { a: nameOf(byId.get(d.from)), b: g.loose ? '…' : nameOf(d.target) })}
						aria-describedby="ety-help-{uid}"
						onpointerdown={(ev) => startHead(d, ev)}
						onkeydown={(ev) => headKeys(d, ev)}
					></button>
					{#if g.loose}
						<button type="button" class="x ety-t" style="left: {g.x2 + 16}px; top: {g.y2 - 16}px" aria-label={m.etyDeleteArrow} onclick={() => remove(d)}>
							<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
						</button>
					{/if}
				{/if}
			{/each}
			{#if cardNode?.form}
				{@const f = cardNode.form}
				{@const g = meaningsOf(f)}
				{@const ins = drawn.filter((d) => d.target?.id === cardNode.id && !d.dotted && !d.loose)}
				{@const outs = drawn.filter((d) => d.from === cardNode.id && !d.dotted && !d.loose)}
				{@const left = ldir === 'rtl' ? cardNode.x - 300 - 18 : cardNode.x + cardNode.w + 18}
				<div
					class="card"
					data-no-pan
					data-scroll
					role="dialog"
					aria-label={fill(m.etyOpenCard, { w: f.t || langName(f.l) })}
					dir={ldir}
					style="left: {Math.max(0, left)}px; top: {cardNode.y}px; transform: scale({cardScale}); transform-origin: {ldir === 'rtl' ? 'top right' : 'top left'}"
				>
					<header>
						<bdi class="cterm" lang={f.l.split('-')[0]} dir="auto">{f.t || '…'}</bdi>
						<button type="button" class="round ety-t" aria-label={m.etyCloseCard} onclick={() => (card = null)}>
							<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
						</button>
					</header>
					<p class="csub">{#if f.r}<span class="tr">{f.r}</span> · {/if}{#if f.b}<bdi lang={f.l.split('-')[0]} dir="auto">{f.b}</bdi> · {/if}{langName(f.l)}</p>
					<section>
						{#if g.list.length}
							<ol class="cmeans" dir="auto" lang="en">{#each g.list as x, i (i)}<li>{x}</li>{/each}</ol>
						{:else}
							<p class="none">{m.etyNoMeaning}</p>
						{/if}
					</section>
					{#if outs.length}
						<section>
							<h3>{m.etyWentTo}</h3>
							<ul>
								{#each outs as d (d.id)}
									{@const o = d.target}
									<li><bdi dir="auto">{o?.form?.t ?? nameOf(o)}</bdi> ({langName(o?.form?.l ?? '')}){#if d.kinds.length}, {d.kinds.map(kindText).join(', ')}{/if}</li>
								{/each}
							</ul>
						</section>
					{/if}
					{#if ins.length}
						<section>
							<h3>{m.etyCameFrom}</h3>
							<ul>
								{#each ins as d (d.id)}
									{@const o = byId.get(d.from)}
									<li><bdi dir="auto">{o?.form?.t ?? nameOf(o)}</bdi> ({langName(o?.form?.l ?? '')}){#if d.kinds.length}, {d.kinds.map(kindText).join(', ')}{/if}</li>
								{/each}
							</ul>
						</section>
					{/if}
					<section class="csrc">
						<h3>{m.etyMovedHere}</h3>
						<p>{fill(m.etySourceEntry, { w: f.t, l: langName(f.l) })} {#if f.x}{m.etySourceEarlier} {/if}{m.etyLicense}.</p>
						<a class="lnk ety-t" href={wiktionaryUrl(f, names[f.l] ?? langName(f.l))} target="_blank" rel="noopener noreferrer">{m.etyOpenWikt} ↗</a>
					</section>
				</div>
			{/if}
		</div>
		<p id="ety-help-{uid}" class="sr-only">{m.etyArrowHelp}</p>
		{#if framed}
			{#each CORNERS as [c, ax, ay] (c)}
				{@const at = `left: ${ax ? 0 : layout.w * s}px; top: ${ay ? 0 : layout.h * s}px; --u: ${1 / k}px`}
				{#if c === 'se'}
					<button type="button" class="knob {c} ety-t" style={at} aria-label={fill(m.etyResize, { w: ety.title })} onpointerdown={(ev) => startSize(ax, ay, ev)} onkeydown={(ev) => boxKeys('size', ev)} onfocus={() => (barFocus = true)} onblur={() => (barFocus = false)}></button>
				{:else}
					<!-- For the pointer only: the keyboard resizes from the corner above. -->
					<span class="knob {c}" aria-hidden="true" data-no-pan style={at} onpointerdown={(ev) => startSize(ax, ay, ev)}></span>
				{/if}
			{/each}
		{/if}
		{#if mode}
			<!-- Move or Resize from the list: the whole tree is the handle until one drag is done. -->
			<div
				class="shield {mode}"
				data-no-pan
				aria-hidden="true"
				style="width: {layout.w * s}px; height: {layout.h * s}px"
				onpointerdown={(ev) => (mode === 'move' ? startMove(ev) : startSize(0.5, 0.5, ev))}
			></div>
		{/if}
	{/if}
</section>

<style>
	.ety {
		position: absolute;
		left: 0;
		top: 0;
		/* Its box lets the pointer through to what lies between its steps; the steps and controls take it. */
		pointer-events: none;
		transform-origin: 0 0;
	}
	.node,
	.circ,
	.card,
	.hint,
	.end,
	.x,
	.credit,
	.knob,
	.shield {
		pointer-events: auto;
	}
	.bar {
		position: absolute;
		z-index: 6;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.3rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 6px 18px var(--shadow, rgb(0 0 0 / 0.3));
		white-space: nowrap;
		transform-origin: 0 0;
		opacity: 0;
		pointer-events: none;
		transition: opacity 120ms;
	}
	.bar.on {
		opacity: 1;
		pointer-events: auto;
	}
	.frame {
		position: absolute;
		left: 0;
		top: 0;
		box-sizing: border-box;
		pointer-events: none;
		border-radius: calc(var(--radius) * 1.5);
		outline: calc(var(--u) * 2) solid transparent;
		outline-offset: calc(var(--u) * 2);
		transition: outline-color 120ms;
	}
	.frame.on {
		outline-color: var(--accent);
	}
	.title {
		margin: 0 0.3rem;
		font-size: 1rem;
	}
	.credit {
		position: absolute;
		left: 6px;
		top: 100%;
		color: var(--muted);
		font-size: 0.75rem;
		font-style: normal;
		white-space: nowrap;
	}
	.grip,
	.round {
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
	.round {
		cursor: pointer;
	}
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 30px;
		padding: 0.1rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 0.85rem;
		cursor: pointer;
	}
	.chain {
		display: inline-grid;
		place-items: center;
		color: var(--accent);
	}
	.ety.picked .bar {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.pill[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-text);
		border-color: var(--accent);
	}
	.inner {
		position: relative;
		transform-origin: 0 0;
		border-radius: calc(var(--radius) * 1.5);
		background: color-mix(in srgb, var(--surface) 70%, transparent);
		border: 1px solid var(--hairline);
	}
	.arrows {
		position: absolute;
		inset: 0;
		overflow: visible;
		pointer-events: none;
	}
	.edge {
		fill: none;
		stroke: var(--muted);
		stroke-width: 2.2;
	}
	.edge.dotted {
		stroke-dasharray: 1.5 6;
		stroke-linecap: round;
		stroke-width: 2.6;
	}
	.edge.loose {
		stroke: var(--border);
	}
	.edge.unsure {
		stroke: var(--ety-unsure);
		stroke-width: 2.6;
	}
	:global(.ety .head) {
		fill: var(--muted);
	}
	:global(.ety .head.unsure) {
		fill: var(--ety-unsure);
	}
	.node {
		position: absolute;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0.15rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		text-align: center;
		line-height: 1.25;
	}
	.node.word {
		border: 2px solid var(--accent);
	}
	.node.oldest,
	.node.root {
		background: var(--ety-root-bg);
		border: 2px solid var(--ety-root);
		box-shadow: 5px 6px 0 var(--ety-root-shadow);
	}
	.node.unsure {
		border-style: dashed;
		border-color: var(--ety-unsure);
	}
	.term {
		font-size: 1.02rem;
		font-weight: 600;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sub {
		font-size: 0.72rem;
		color: var(--muted);
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tr {
		font-style: italic;
	}
	.stub,
	.more,
	.skip,
	.kin {
		font: inherit;
		font-size: 0.82rem;
		cursor: pointer;
		border-style: dashed;
		background: var(--surface-2);
	}
	.kin {
		flex-direction: row;
		gap: 0.35rem;
		border-style: solid;
	}
	.kin .lang {
		color: var(--muted);
		font-size: 0.72rem;
	}
	.bmeans {
		margin: 0.15rem 0 0;
		padding: 0;
		list-style: none;
		font-size: 0.7rem;
		line-height: 16px;
		text-align: center;
	}
	.bmeans {
		align-self: stretch;
	}
	.bmeans li + li {
		margin-top: 5px;
	}
	.hint {
		position: absolute;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: max-content;
		max-width: 17rem;
		padding: 0.5rem 0.7rem;
		transform-origin: bottom center;
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text);
		box-shadow: 0 8px 22px var(--shadow, rgb(0 0 0 / 0.4));
		font-size: 0.85rem;
		line-height: 1.4;
	}
	.hint .round {
		flex: none;
		width: 24px;
		height: 24px;
	}
	/* The steps of a branch not shown yet: three dots, as long as a short pill. */
	.skip {
		border-radius: 999px;
		font-size: 1.15rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		line-height: 1;
	}
	.more[aria-expanded='true'] {
		border-style: solid;
	}
	.fold,
	.open {
		position: absolute;
		top: -11px;
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}
	.fold {
		right: -11px;
	}
	.open {
		left: -11px;
	}
	.labels {
		position: absolute;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.2rem;
		width: 180px;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}
	.label {
		pointer-events: auto;
		padding: 0 0.45rem;
		border-radius: 999px;
		background: var(--chip-bg);
		color: var(--chip-text);
		font-size: 0.74rem;
		line-height: 1.6;
		text-decoration: none;
		border: 1px solid var(--hairline);
	}
	.label:hover {
		text-decoration: underline;
	}
	.label.unsure {
		border-color: var(--ety-unsure);
	}
	.end {
		position: absolute;
		width: 16px;
		height: 16px;
		padding: 0;
		margin: -8px 0 0 -8px;
		border: 2px solid transparent;
		border-radius: 50%;
		background: transparent;
		cursor: grab;
		touch-action: none;
	}
	.end:hover,
	.end.loose {
		border-color: var(--text);
		background: var(--surface);
	}
	.x {
		position: absolute;
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		margin: -12px 0 0 -12px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}
	/* A corner of the frame: small on screen at every zoom, with a larger area to press. */
	.knob {
		position: absolute;
		z-index: 5;
		box-sizing: border-box;
		width: calc(var(--u) * 14);
		height: calc(var(--u) * 14);
		translate: -50% -50%;
		padding: 0;
		border: calc(var(--u) * 2) solid var(--accent);
		border-radius: calc(var(--u) * 3);
		background: var(--surface);
		cursor: nwse-resize;
		touch-action: none;
	}
	.knob.ne,
	.knob.sw {
		cursor: nesw-resize;
	}
	.knob::after {
		content: '';
		position: absolute;
		inset: calc(var(--u) * -9);
	}
	.shield {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 5;
		cursor: move;
		touch-action: none;
		border-radius: calc(var(--radius) * 1.5);
		background: color-mix(in srgb, var(--accent) 10%, transparent);
	}
	.shield.size {
		cursor: nwse-resize;
	}
	/* Which of the word's etymologies shows; it sits on the word itself. */
	.which {
		position: absolute;
		left: 50%;
		bottom: -14px;
		translate: -50% 0;
		padding: 0.05rem 0.55rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		font-size: 0.75rem;
		line-height: 1.5;
		white-space: nowrap;
		cursor: pointer;
	}
	.inner.bare {
		background: transparent;
		border: 0;
	}
	.circ {
		position: absolute;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		padding: 0.6rem 0.7rem;
		border: 2.5px solid var(--muted);
		border-radius: 50%;
		background: color-mix(in srgb, var(--surface) 92%, transparent);
		color: var(--text);
		text-align: center;
		line-height: 1.2;
	}
	.circ.app {
		border-color: var(--c);
		border-width: 3px;
	}
	/* The word the tree is for: picked out at a glance with a thick rim and a halo. */
	.circ.word {
		border-width: 5px;
		box-shadow:
			0 0 0 7px color-mix(in srgb, var(--c, var(--accent)) 32%, transparent),
			0 0 26px color-mix(in srgb, var(--c, var(--accent)) 45%, transparent);
	}
	.circ.word .term {
		font-size: 1.2em;
	}
	.circ.oldest,
	.circ.root {
		border-color: var(--ety-root);
		background: var(--ety-root-bg);
		box-shadow: 0 0 0 6px var(--ety-root-shadow), 0 8px 22px var(--shadow, rgb(0 0 0 / 0.4));
	}
	.circ.unsure {
		border-style: dashed;
		border-color: var(--ety-unsure);
	}
	.circ.shown {
		outline: 3px solid var(--accent);
		outline-offset: 3px;
	}
	.circ .form {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		max-width: 100%;
	}
	.circ .form:hover .term {
		text-decoration: underline;
	}
	.circ .term {
		display: block;
		font-size: 1.12rem;
		font-weight: 700;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.circ.far .term {
		font-size: 1.35rem;
	}
	.circ .tr,
	.circ .lname,
	.circ .count,
	.more-m {
		font-size: 0.68rem;
		color: var(--muted);
	}
	.circ .lname {
		margin-bottom: 0.15rem;
	}
	.means {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.7rem;
	}
	.means li {
		margin: 0.1rem 0;
	}
	.means.spread {
		position: absolute;
		inset: 0;
		line-height: 14px;
		pointer-events: none;
	}
	.means.spread li {
		margin: 0;
		position: absolute;
		display: flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		overflow: hidden;
		text-align: center;
	}
	.means li.rest,
	.means li.of,
	.none {
		font-style: italic;
		color: var(--muted);
		font-size: 0.68rem;
	}
	.circ .fold,
	.circ .open {
		top: auto;
		bottom: -11px;
	}
	.circ .fold {
		right: auto;
		left: 50%;
		margin-left: 4px;
	}
	.circ .open {
		left: 50%;
		margin-left: -26px;
	}
	.fold[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-text);
		border-color: var(--accent);
	}
	.card {
		position: absolute;
		z-index: 3;
		width: 300px;
		box-sizing: border-box;
		border: 1px solid var(--border);
		border-radius: calc(var(--radius) * 1.4);
		background: var(--surface);
		box-shadow: 0 14px 34px var(--shadow, rgb(0 0 0 / 0.45));
		font-size: 0.85rem;
		line-height: 1.4;
		max-height: 440px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.card header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.6rem 0.75rem 0;
	}
	.cterm {
		font-size: 1.35rem;
		font-weight: 700;
	}
	.csub {
		margin: 0;
		padding: 0 0.75rem 0.45rem;
		color: var(--muted);
		font-size: 0.78rem;
		border-bottom: 1px solid var(--hairline);
	}
	.card section {
		padding: 0.45rem 0.75rem;
		border-bottom: 1px solid var(--hairline);
	}
	.card section:last-child {
		border-bottom: 0;
	}
	.card h3 {
		margin: 0 0 0.2rem;
		font-size: 0.7rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.card ol,
	.card ul {
		margin: 0;
		padding-inline-start: 1.1rem;
	}
	.card p {
		margin: 0;
	}
	.lnk {
		display: inline-block;
		margin-top: 0.4rem;
		padding: 0.15rem 0.6rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		color: var(--text);
		text-decoration: none;
	}
	.lnk:hover {
		text-decoration: underline;
	}
	button:focus-visible,
	a:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 2px;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
