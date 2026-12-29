<script lang="ts">
	import { untrack } from 'svelte';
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
		isRootId,
		stepId,
		stepOfId,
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
	import type { StepInfo } from '#lib/cards.svelte.ts';
	import { hints } from '#lib/hints.svelte.ts';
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
		room = 0,
		selected = false,
		moving = false,
		onmoved,
		source,
		langs,
		rootWords,
		active = null,
		kept,
		onshow,
		onhide,
		onpin,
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
		/** The plane's width on screen, so the bar ends inside it. */
		room?: number;
		/** Pressed: the frame, its bar and its corners show. */
		selected?: boolean;
		/** Move was chosen from the list: the next drag anywhere on the tree moves it, one on a corner resizes it. */
		moving?: boolean;
		onmoved?: () => void;
		source: EtymologySource;
		/** The languages shown: kin words of others stay out. */
		langs: Lang[];
		/** The app's words that come from an Arabic root. */
		rootWords: (root: string) => Promise<string[]>;
		/** The step whose card is open beside it, and the card of a step that is on the canvas already: its element's id. */
		active?: string | null;
		kept: (step: string) => string | undefined;
		/** A step pointed at shows its card, like a word on a canvas; a press puts the card on the canvas. */
		onshow: (step: string, el: HTMLElement) => void;
		onhide: () => void;
		onpin: (step: string, el: HTMLElement) => void;
		onchange: (uid: string, patch: Partial<Extra>) => void;
		/** Its drawn size, which it says by itself: no change of anyone's. */
		onmeasure: (uid: string, w: number, h: number) => void;
		oncommit: () => void;
		onremove: (uid: string) => void;
		/** A new size for this tree. */
		onscale: (uid: string, s: number) => void;
		/** Put another word's tree beside this one. */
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
	const s = $derived(ety.s ?? 1);
	/* What it is of, each on its own: opening a branch changes the user's copy, but none of these. */
	const word = $derived(ety.word);
	const lang = $derived(ety.lang);
	const title = $derived(ety.title);
	const ownForm = $derived(ety.form);
	const ownTrees = $derived(ety.trees);
	// Never changed in place: read once out of the canvas's state, which watches every part of it.
	const form = $derived($state.snapshot(ownForm));
	const trees = $derived($state.snapshot(ownTrees) as EtyTree[]);
	const tree = $derived(trees[ety.n ?? 0] ?? trees[0]);
	const credit = $derived(ETY_SOURCES[tree?.e[0]?.s ?? '']);

	/* ---- What the tree is made of, read in full before it is drawn: it comes at once, not piece by piece ---- */
	let names = $state.raw<Record<string, string>>({});
	/** The app's words of each form, by the form's key; the trees of those words; and every form's meanings. */
	let kinOf = $state.raw<Record<string, string[]>>({});
	let kinTrees = $state.raw<Record<string, EtyTree[]>>({});
	let means = $state.raw<Record<string, Meanings | null>>({});
	/** A root's own words couldn't be loaded: they are asked for again with a press, or the next time anything is read. */
	let rootMissed = $state(false);
	const langName = (code: string) => languageName(code, locale, names);
	/** Everything the tree needs is here: it can be drawn. */
	let ready = $state(false);

	const isRoot = $derived(isRootId(word));
	/** An earlier form's own tree starts from that form; its words are the branches that grew from it. */
	const isStep = $derived(!!stepOfId(word));
	const formOfTree = (tr: EtyTree | undefined): EtyForm => ({ ...(form ?? {}), l: lang, t: form?.t ?? title, e: tr?.e ?? [] });
	const wordForm = $derived(formOfTree(tree));
	const selfKey = $derived(keyOf(wordForm));
	const BARE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
	const bareSelf = $derived(title.replace(BARE, ''));
	const isSelf = (f: EtyForm) => f.i === word || (f.l === lang && f.t.replace(BARE, '') === bareSelf);
	/** How many words of a form are looked at, and how many are drawn; the rest are in a list. */
	const BRANCH_LOOK = $derived(isRoot ? 24 : isStep ? 14 : 8);

	/** The forms of a tree whose words are looked for: its earlier ones, and for an earlier form's own tree that form. */
	const formsWith = (tr: EtyTree | undefined) => [...(isStep ? [{ key: selfKey, depth: 0, form: wordForm }] : []), ...formsOf(tr?.e ?? [])];
	function kinIdsOf(tr: EtyTree | undefined, kinOf: Record<string, string[]>) {
		const forms = formsWith(tr);
		const inTree = new Set(forms.map((f) => f.form.i).filter((x): x is string => !!x));
		return assignKin(forms, kinOf, word, inTree, (id) => langs.includes(id.slice(0, 2) as Lang));
	}
	function branchesOf(kinIds: Record<string, string[]>, kinTrees: Record<string, EtyTree[]>) {
		const all: Record<string, Branch[]> = {};
		for (const [key, ids] of Object.entries(kinIds))
			for (const id of ids.slice(0, BRANCH_LOOK)) {
				const own = { l: id.slice(0, 2), t: id.slice(3), i: id };
				const got = kinTrees[id] ? branchOf(id, own, kinTrees[id], key, isSelf) : null;
				if (got?.branch.path.length) (all[got.at === 'self' ? selfKey : key] ??= []).push(got.branch);
				// A root's words come straight from it where the dictionary records no other way.
				else if (isRoot && key === selfKey) (all[selfKey] ??= []).push({ id, path: [{ form: own, kinds: ['root'] }] });
			}
		const out: Record<string, Branch[]> = {};
		for (const [key, bs] of Object.entries(all)) {
			const own = isStep && key === selfKey;
			// Around a root stand the words made from it straight; those made from one of them are in the list.
			const picked = isRoot && own ? bs.filter((b) => b.path.length === 1).slice(0, 12) : pickBranches(bs, own ? 8 : 3, own ? 4 : 2);
			if (picked.length) out[key] = picked;
		}
		return out;
	}
	const kinIds = $derived(kinIdsOf(tree, kinOf));
	const branches = $derived<Record<string, Branch[]>>(settings.ownPathOnly && !isStep ? {} : branchesOf(kinIds, kinTrees));
	const kin = $derived.by(() => {
		const out: Record<string, { id: string; label: string }[]> = {};
		if (settings.ownPathOnly && !isStep) return out;
		const drawn = new Set(Object.values(branches).flatMap((bs) => bs.map((b) => b.id)));
		for (const [key, ids] of Object.entries(kinIds)) {
			const rest = ids.filter((id) => !drawn.has(id));
			if (rest.length) out[key] = rest.map((id) => ({ id, label: id.slice(3) }));
		}
		return out;
	});

	/** Up to three words per form are drawn as branches, with the steps between; none when the settings leave them out. */
	const circles = $derived(!settings.compactEty);
	const ldir = $derived(LOCALE_DIR[locale]);

	/* ---- Meanings of every form shown ---- */
	// The tabs' meanings are kept under the word as the dictionaries spell it, without the vowels a card may show.
	const posKey = (p: string) => `${formKey(lang, word.slice(3))}#${p}`;

	/** Reads all that one of the word's trees needs and gives it to the drawing in one go. */
	async function gather(tr: EtyTree | undefined) {
		const more = async <T,>(want: string[], have: Record<string, T>, read: (k: string) => Promise<T>): Promise<Record<string, T>> => {
			const todo = [...new Set(want)].filter((k) => !(k in have));
			// What couldn't be read isn't kept as empty: it is asked for again the next time.
			const got = await Promise.all(todo.map((k) => read(k).then((v) => [[k, v] as const], () => [])));
			return todo.length ? { ...have, ...Object.fromEntries(got.flat()) } : have;
		};
		const wide = !settings.ownPathOnly || isStep;
		const known = rootMissed ? Object.fromEntries(Object.entries(kinOf).filter(([k]) => k !== selfKey)) : kinOf;
		let missed = false;
		const [nm, k1] = await Promise.all([
			source.names().catch(() => ({})),
			wide
				? more(formsWith(tr).map((f) => f.key), known, async (key) => {
						const own = isRoot && key === selfKey ? await rootWords(form?.t ?? title).catch(() => ((missed = true), [])) : [];
						return [...new Set([...own, ...(await source.kin(key))])];
					})
				: kinOf
		]);
		const ids = wide ? kinIdsOf(tr, k1) : {};
		const t1 = wide ? await more(Object.values(ids).flatMap((x) => x.slice(0, BRANCH_LOOK)), kinTrees, (id) => source.trees(id)) : kinTrees;
		const keys = [selfKey, ...formsOf(tr?.e ?? []).map((f) => f.key), ...trees.flatMap((x) => x.p.map(posKey))];
		for (const bs of Object.values(wide ? branchesOf(ids, t1) : {})) for (const b of bs) for (const p of b.path) if (p.form.t) keys.push(keyOf(p.form));
		const m1 = await more(keys, means, async (k) => (await source.meanings(k)) ?? null);
		// Beside what another reading brought meanwhile.
		if (wide) rootMissed = missed;
		[names, kinOf, kinTrees, means] = [nm, { ...kinOf, ...k1 }, { ...kinTrees, ...t1 }, { ...means, ...m1 }];
	}
	let turn = 0;
	$effect(() => {
		// What it is made of changes with the languages shown and with the settings.
		void langs.join();
		void settings.ownPathOnly;
		// The list of the site's files comes first: without it nothing can be read.
		if (!source.available) return;
		const mine = ++turn;
		untrack(() => gather(tree)).finally(() => mine === turn && (ready = true));
	});
	// A slow connection: what is here shows, and the rest joins it.
	$effect(() => {
		const timer = setTimeout(() => (ready = true), 6000);
		return () => clearTimeout(timer);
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
		const nameW = Math.max([...termOf(f)].length * (isWord ? 12.5 : f.t ? 10.5 : 6.2), [...langName(f.l)].length * 6, [...(f.r ?? '')].length * 6.4, [...(f.b ?? '')].length * 6.4) + 12;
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
	/** The dictionary names only the language of some steps: that is said, in place of a word. */
	const termOf = (f: EtyForm) => f.t || m.etyNotWritten;
	const label = (f: EtyForm) => [termOf(f), `${f.r ? f.r + ' · ' : ''}${f.b ? f.b + ' · ' : ''}${langName(f.l)}${f.g && !meaningsOf(f).list.length ? ` · “${f.g}”` : ''}`];
	const layout = $derived.by(() => {
		if (!tree || !ready) return null;
		if (!circles) return layoutTree({ word: wordForm, tree, kin, branches, fold: ety.fold, open: ety.open, label, extra: boxText, full: settings.fullTrees });
		const l = layoutCircles({ word: wordForm, tree, kin, branches, fold: ety.fold, open: ety.open, label, radius: (f) => shapesOf(f).r, full: settings.fullTrees });
		return ldir === 'rtl' ? mirror(l) : l;
	});
	/** The words of an opened list: thousands of them, sometimes, and all much the same. */
	const isListed = (n: LNode) => n.kind === 'kin' && !n.form && !!n.word;
	const byId = $derived.by(() => {
		const out = new Map<string, LNode>();
		for (const n of layout?.nodes ?? []) if (!isListed(n)) out.set(n.id, n);
		return out;
	});

	/* ---- What is drawn again when the layout changes: only what is new or has moved ---- */
	/** A step with what its box needs to know of the rest: the branch it can be folded at, whether it has a tree to open, and its card on the canvas. */
	type Step = LNode & { lane: { lane: string; at: number } | null; opens: boolean; card: string | undefined };
	const SAME: (keyof Step)[] = ['kind', 'x', 'y', 'w', 'h', 'form', 'count', 'word', 'oldest', 'folded', 'opens', 'card'];
	/** An opened list of words: where each stands from the pill that opens it, so the whole list moves as one. */
	type List = { words: { id: string; word: string; x: number; y: number; w: number; h: number }[]; x: number; y: number; wide: number; tall: number };
	/** Room around a list for the ring of a word in focus. */
	const EDGE = 8;
	let before: { nodes: Map<string, Step>; lists: Map<string, List> } = { nodes: new Map(), lists: new Map() };
	const shown = $derived.by(() => {
		const nodes = new Map<string, Step>();
		const lists = new Map<string, List>();
		let pill: LNode | undefined;
		for (const n of layout?.nodes ?? []) {
			// The words of a list come right after its pill.
			if (pill && isListed(n) && n.id.startsWith(pill.id)) {
				let l = lists.get(pill.id);
				if (!l) lists.set(pill.id, (l = { words: [], x: 0, y: 0, wide: 0, tall: 0 }));
				l.words.push({ id: n.id, word: n.word!, x: n.x - pill.x, y: n.y - pill.y, w: n.w, h: n.h });
				continue;
			}
			if (n.kind === 'more') pill = n;
			const was = before.nodes.get(n.id);
			const now: Step = { ...n, lane: n.form ? foldsAt(n) : null, opens: !!n.form && !!wordOf(n) && !!treeOf(n), card: n.form && kept(n.id) };
			nodes.set(n.id, was && !was.lane === !now.lane && SAME.every((k) => was[k] === now[k]) ? was : now);
		}
		for (const [id, l] of lists) {
			l.x = Math.min(...l.words.map((x) => x.x)) - EDGE;
			l.y = Math.min(...l.words.map((x) => x.y)) - EDGE;
			for (const x of l.words) {
				x.x -= l.x;
				x.y -= l.y;
				l.wide = Math.max(l.wide, x.x + x.w + EDGE);
				l.tall = Math.max(l.tall, x.y + x.h + EDGE);
			}
			const was = before.lists.get(id);
			const same = was && was.x === l.x && was.y === l.y && was.words.length === l.words.length;
			if (same && l.words.every((x, i) => x.word === was.words[i].word && Math.abs(x.x - was.words[i].x) < 0.01 && Math.abs(x.y - was.words[i].y) < 0.01 && x.w === was.words[i].w)) lists.set(id, was);
		}
		before = { nodes, lists };
		return { nodes: [...nodes.values()], lists };
	});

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
	type Drawn = LEdge & { x1: number; y1: number; x2: number; y2: number; loose: boolean; target?: LNode; names: [string, string] };
	const cut = $derived(new Set(ety.cut ?? []));
	let drawnBefore: Drawn[] = [];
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
				const other = byId.get(mv.to) ?? layout.nodes.find((n) => n.id === mv.to);
				if (other) {
					to = other;
					ends = endsOf(from, other);
				}
			} else if (mv) {
				loose = true;
				ends = { ...ends, x2: mv.x, y2: mv.y };
			}
			out.push({ ...ed, ...ends, loose, target: to, names: [nameOf(from), nameOf(to)] });
		}
		// An arrow that is as it was stays the same one.
		const was = new Map(drawnBefore.map((d) => [d.id, d]));
		return (drawnBefore = out.map((d) => {
			const w = was.get(d.id);
			const same = w && w.x1 === d.x1 && w.y1 === d.y1 && w.x2 === d.x2 && w.y2 === d.y2 && w.loose === d.loose && w.dotted === d.dotted && w.uncertain === d.uncertain && w.from === d.from && w.to === d.to;
			return same && w.target?.id === d.target?.id && w.target?.form === d.target?.form && w.names.join('\n') === d.names.join('\n') && w.kinds.join() === d.kinds.join() ? w : d;
		}));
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
		if (moving) onmoved?.();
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
	const framed = $derived((selected || barFocus || moving) && !onlink);
	const FRAME_TOP = 64;
	let barW = $state(0);
	let barH = $state(46);
	/** Above the tree, or at the top of the screen while the tree's top is out of view; as large on screen at every zoom. */
	const barTop = $derived(Math.min(Math.max(-(barH + 6) / k, (FRAME_TOP - view.y) / k - e.y), e.h));
	const barLeft = $derived.by(() => {
		const first = (12 - view.x) / k - e.x;
		const last = room && barW ? Math.max(first, (room - 12 - barW - view.x) / k - e.x) : Infinity;
		// With the tree itself off the screen, the bar goes with it.
		return Math.max(Math.min(Math.max(0, first), e.w * 0.8, last), -barW / k);
	});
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
	/** The dots nearest to the word itself, which is what the view opens on. */
	const hintSpot = $derived.by(() => {
		if (!layout) return undefined;
		const word = layout.nodes.find((n) => n.kind === 'word');
		const far = (n: { x: number; y: number }) => (word ? Math.hypot(n.x - word.x, n.y - word.y) : 0);
		return layout.nodes.filter((n) => n.kind === 'skip' || n.kind === 'stub').sort((a, b) => far(a) - far(b))[0];
	});
	// Of several trees, the one picked says it.
	const wantsHint = $derived(!!hintSpot && selected);
	$effect(() => {
		if (!wantsHint) return;
		untrack(() => hints.ask(HINT_KEY));
		return () => hints.drop(HINT_KEY);
	});
	const hintNode = $derived(wantsHint && hints.showing === HINT_KEY ? hintSpot : undefined);
	const hintDone = () => hints.done(HINT_KEY);
	function toggleOpen(id: string) {
		const open = new Set(ety.open ?? []);
		if (open.has(id)) open.delete(id);
		else open.add(id);
		onchange(e.uid, { ety: { ...ety, open: [...open] } });
		oncommit();
	}
	/** Which way the next tree comes in from. */
	let slide = $state(0);
	/** Another of the word's etymologies: read first, so that it comes whole. */
	/** The one on its way: a second press goes on from it, and only the last one asked for shows. */
	let going: number | null = null;
	async function pick(by: 1 | -1) {
		const n = ((going ?? ety.n ?? 0) + by + trees.length) % trees.length;
		going = n;
		await gather(trees[n]);
		if (going !== n) return;
		going = null;
		slide = by;
		onchange(e.uid, { ety: { ...ety, n, fold: {}, open: [], cut: [], moved: {} } });
		oncommit();
		say(`${fill(m.etyWhich, { n: num(locale, n + 1), m: num(locale, trees.length) })}: ${tabLabel(trees[n], n)}`);
	}

	const hasEarlier = (n: LNode) => !!n.form?.e?.length;
	const uid = $derived(e.uid);

	/* ---- A word with several etymologies names each by part of speech and first meaning ---- */
	const POS: Record<string, string> = { adj: 'adjective', adv: 'adverb', intj: 'interjection', prep: 'preposition', particle: 'particle', phrase: 'phrase', noun: 'noun', verb: 'verb' };
	const posName = (p: string) => (POS[p] && (m.pos as Record<string, string>)[POS[p]]) || p;
	/** One of the word's etymologies by name; two that would read the same say where each came from too. */
	function tabLabel(tr: EtyTree, i: number): string {
		const own = ownName(tr, i);
		if (!trees.some((o, j) => j !== i && ownName(o, j) === own)) return own;
		const from = tr.e[0]?.n[0];
		return from ? `${own} · ${fill(m.etyFrom, { w: [langName(from.l), from.t].filter(Boolean).join(' ') })}` : own;
	}
	function ownName(tr: EtyTree, i: number): string {
		const p = tr.p[0];
		if (!p) return fill(m.etyWhich, { n: num(locale, i + 1), m: num(locale, trees.length) });
		const g = glossesOf(means[posKey(p)] ?? undefined).list[0];
		return g ? `${posName(p)} · ${g}` : posName(p);
	}

	/* ---- The card of a step: what the canvas shows of it, on a card like any other ---- */
	/** The app's word a step is, if it is one. */
	const wordOf = (n: LNode) => n.word ?? n.form?.i ?? (n.kind === 'word' && !isStep ? word : undefined);
	/** What a step's own tree goes by, and a tree to open for it: none for a step with no word written, or the one this tree is for. */
	function treeOf(n: LNode): string | null {
		const f = n.form;
		if (n.kind === 'word' || !f?.t) return null;
		const app = wordOf(n);
		if (app) return app === word ? null : app;
		if (f.l === 'ar' && (n.kind === 'root' || /^\S( \S)+$/.test(f.t))) return stepId('ar', f.t);
		// The word whose tree it stands in: this one's, or the one at the end of its branch.
		const lane = laneOf(n.id)?.lane;
		const end = lane ? layout?.nodes.find((x) => x.word && x.id.startsWith(`${lane}.`))?.word : undefined;
		return stepId(f.l, f.t, end ?? stepOfId(word)?.word ?? word);
	}
	/** All a step's card says, so that it can stay on the canvas without its tree. */
	export function stepOf(id: string): StepInfo | null {
		const n = byId.get(id);
		if (!n?.form) return null;
		const { e: _, ...form } = n.form;
		const said = (o: LNode | undefined, d: Drawn) => ({ t: o?.form?.t || o?.word?.slice(3) || '', l: o?.form?.l ?? o?.word?.slice(0, 2) ?? '', kinds: d.kinds });
		return {
			form,
			outs: drawn.filter((d) => d.from === id && !d.dotted && !d.loose).map((d) => said(d.target, d)),
			ins: drawn.filter((d) => d.target?.id === id && !d.dotted && !d.loose).map((d) => said(byId.get(d.from), d)),
			tree: treeOf(n),
			...(credit ? { src: tree?.e[0]?.s } : {})
		};
	}
	const open = (n: LNode) => {
		const id = treeOf(n);
		if (id) onspawn(id, n.form?.t || n.word?.slice(3) || '', uid);
	};
	let cardTimer: ReturnType<typeof setTimeout> | undefined;
	const cardEvents = (n: Step) => ({
		onpointerenter: (ev: PointerEvent) => {
			const el = ev.currentTarget as HTMLElement;
			clearTimeout(cardTimer);
			if (ev.pointerType === 'mouse' && !ev.buttons) cardTimer = setTimeout(() => onshow(n.id, el), 120);
		},
		onpointerleave: (ev: PointerEvent) => {
			clearTimeout(cardTimer);
			if (ev.pointerType === 'mouse') onhide();
		},
		onclick: (ev: MouseEvent) => {
			clearTimeout(cardTimer);
			onpin(n.id, ev.currentTarget as HTMLElement);
		},
		'aria-expanded': active === n.id || !!n.card,
		'aria-controls': n.card ?? 'card-panel',
		'aria-label': fill(m.etyOpenCard, { w: n.form?.t || langName(n.form?.l ?? '') })
	});
	const isCircle = (n: LNode) => circles && !!n.form && n.kind !== 'stub' && n.kind !== 'more' && n.kind !== 'skip';
	const far = $derived(k * s < 0.5);
	const stepK = $derived(zoomStep(k * s));
	/** Zoomed out, a step says only what it is, as large as its circle has room for. */
	const farFont = (n: LNode) => {
		const chars = Math.max(2, [...(n.form?.t || '')].length);
		return Math.round(Math.max(18, Math.min(11 / stepK, (n.w * 0.86) / (chars * 0.6), n.w * 0.3)));
	};
	// The hint keeps about the same size on screen at any zoom, so it can be read and closed.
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
	class:front={framed}
	aria-label={fill(m.etyTitle, { w: title })}
	style="transform: translate({e.x}px, {e.y}px); direction: {ldir}"
>
	{#if layout}
		<div class="frame" class:on={framed} style="width: {layout.w * s}px; height: {layout.h * s}px; --u: {1 / k}px"></div>
	{/if}
	<!-- Always there for the keyboard and for screen readers; seen while the tree is picked. -->
	<div
		class="bar"
		bind:offsetWidth={barW}
		bind:offsetHeight={barH}
		class:on={(framed && !moving) || !!onlink}
		data-no-pan
		role="group"
		aria-label={fill(m.etyControls, { w: title })}
		style="left: {barLeft}px; top: {barTop}px; transform: scale({1 / k})"
		onfocusin={(ev) => (barFocus = (ev.target as Element).matches(':focus-visible'))}
		onfocusout={() => (barFocus = false)}
	>
		<button
			type="button"
			class="grip ety-t"
			title={onlink ? undefined : m.etyMove}
			aria-label={fill(m.moveItem, { a: fill(m.etyTitle, { w: title }) })}
			onpointerdown={(ev) => (onlink ? (ev.preventDefault(), onlink(uid)) : startMove(ev))}
			onclick={(ev) => onlink && ev.detail === 0 && onlink(uid)}
			aria-pressed={onlink ? linkState === 'picked' : undefined}
			onkeydown={(ev) => !onlink && boxKeys('move', ev)}
		>
			<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" /></svg>
		</button>
		<h2 class="title" class:sr-only={!onlink}><bdi lang={lang} dir="auto">{title}</bdi></h2>
		{#if !onlink}
			{#if linkState === 'linked'}<button type="button" class="chain chain-btn" title={fill(m.unlinkOne, { a: title })} aria-label={fill(m.unlinkOne, { a: title })} onclick={() => onunlink?.(uid)}><svg class="c-ic" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg><svg class="c-x" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg></button>{/if}
			{#if trees.length > 1}
				{@const at = ety.n ?? 0}
				<div class="turn" role="group" aria-label={fill(m.etyWhich, { n: num(locale, at + 1), m: num(locale, trees.length) })}>
					<button type="button" class="round ety-t" aria-label={m.etyPrev} title={m.etyPrev} onclick={() => pick(-1)}><svg class="arr" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
					<span class="turn-n" dir="ltr">{num(locale, at + 1)}/{num(locale, trees.length)}</span>
					<span class="turn-t" dir="auto" title={tabLabel(trees[at], at)}>{tabLabel(trees[at], at)}</span>
					<button type="button" class="round ety-t" aria-label={m.etyNext} title={m.etyNext} onclick={() => pick(1)}><svg class="arr" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
				</div>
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
			<button type="button" class="round ety-t" title={m.close} aria-label={fill(m.removeItem, { a: fill(m.etyTitle, { w: title }) })} onclick={() => onremove(uid)}>
				<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
			</button>
		{/if}
	</div>

	{#if !layout}
		<!-- Its parts are on their way: the word alone, until all of it can come at once. -->
		<div class="wait" style="--s: {s}"><bdi lang={lang} dir="auto">{title}</bdi></div>
	{/if}
	{#if layout}
		{#key ety.n ?? 0}
		<!-- Its direction is CSS here too, for the same reason. -->
		<div class="inner" class:bare={circles} class:slid={!!slide} bind:this={inner} style="direction: ltr; width: {layout.w}px; height: {layout.h}px; transform: scale({s}); --slide: {slide * (ldir === 'rtl' ? -1 : 1) * 30}px">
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

			<!-- (On its own, so that it is written again only when it is another word: writing its direction restyles it.) -->
			{#snippet term(f: EtyForm, big: number)}
				<bdi class="term" lang={f.l.split('-')[0]} dir="auto" style={big ? `font-size: ${big}px` : undefined}>{termOf(f)}</bdi>
			{/snippet}
			{#snippet whichBtn()}
				{@const at = ety.n ?? 0}
				{@const next = (at + 1) % trees.length}
				<button type="button" class="which ety-t" dir={ldir} title={tabLabel(trees[next], next)} aria-label={fill(m.etyWhich, { n: num(locale, at + 1), m: num(locale, trees.length) })} onclick={() => pick(1)}
					>{num(locale, at + 1)} / {num(locale, trees.length)} <span aria-hidden="true">{ldir === 'rtl' ? '‹' : '›'}</span></button
				>
			{/snippet}
			{#snippet openBtn(n: Step)}
				{#if n.opens}
					<button type="button" class="open ety-t" title={fill(m.etyShowTree, { w: n.form?.t ?? '' })} aria-label={fill(m.etyShowTree, { w: n.form?.t ?? '' })} onclick={() => open(n)}>
						<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>
					</button>
				{/if}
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
			{#snippet words(l: List)}
				{#each l.words as x (x.id)}
					{@const lang = x.word.slice(0, 2)}
					<button
						type="button"
						class="node kin ety-t"
					
						style="direction: {ldir}; left: {x.x}px; top: {x.y}px; width: {x.w}px; height: {x.h}px"
						aria-label={fill(m.etyShowTree, { w: x.word.slice(3) })}
						onclick={() => onspawn(x.word, x.word.slice(3), uid)}
						><bdi {lang} dir="auto">{x.word.slice(3)}</bdi> <span class="lang">{langName(lang)}</span></button
					>
				{/each}
			{/snippet}
			{#if credit}<cite class="credit" lang="it" dir="ltr" title={credit.full}>{credit.short}</cite>{/if}
			{#each shown.nodes as n (n.id)}
				{#if n.kind === 'stub'}
					<button type="button" class="node stub ety-t" style="direction: {ldir}; left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px" onclick={() => setFold(n.id.slice(0, -1), false)}>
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
					<button type="button" class="node more ety-t" style="direction: {ldir}; left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px" aria-expanded={(ety.open ?? []).includes(n.id)} onclick={() => toggleOpen(n.id)}>
						{fill(m.etyMore, { n: num(locale, n.count ?? 0) })}
					</button>
					{@const list = shown.lists.get(n.id)}
					{#if list}<div class="list" style="left: {n.x + list.x}px; top: {n.y + list.y}px; width: {list.wide}px; height: {list.tall}px">{@render words(list)}</div>{/if}
				{:else if isCircle(n)}
					{@const f = n.form!}
					{@const g = shapesOf(f)}
					{@const big = far && f.t ? farFont(n) : 0}
					{@const lane = n.lane}
					{@const app = n.kind === 'word' ? lang : n.word ? n.word.slice(0, 2) : f.i ? f.i.slice(0, 2) : ''}
					<div
						class="circ {n.kind}"
						class:oldest={n.oldest}
						class:unsure={!!f.u}
						class:far
						class:app={!!app}
						class:shown={active === n.id || !!n.card}
						class:blank={!f.t}
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px{app ? `; --c: var(--l-${app})` : ''}"
						title={n.oldest ? m.etyRoot : undefined}
					>
						<button type="button" class="form ety-t" {...cardEvents(n)}>
							{@render term(f, big)}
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
						{:else if f.t && !(isRoot && n.kind === 'word')}
							<span class="none">{m.etyNoMeaning}</span>
						{/if}
						{#if lane}{@render foldBtn(n, false, () => setLane(lane.lane, lane.at))}{/if}
						{#if n.kind === 'word' && trees.length > 1}{@render whichBtn()}{/if}
						{#if n.kind !== 'word' && n.kind !== 'kin' && !n.id.endsWith('^') && !n.id.includes('>') && hasEarlier(n)}
							{@render foldBtn(n, !!n.folded, () => toggleFold(n))}
						{/if}
						{@render openBtn(n)}
					</div>
				{:else if n.form}
					{@const lane = n.lane}
					{@const bt = boxText(n.form)}
					<div
						class="node {n.kind === 'kin' ? 'form leaf' : n.kind}"
						class:oldest={n.oldest}
						class:unsure={!!n.form.u}
						style="left: {n.x}px; top: {n.y}px; width: {n.w}px; height: {n.h}px"
						title={n.oldest ? m.etyRoot : undefined}
					>
						<button type="button" class="form ety-t" {...cardEvents(n)}><bdi class="term" class:none={!n.form.t} lang={n.form.l.split('-')[0]} dir="auto">{termOf(n.form)}</bdi></button>
						<span class="sub">{#if n.form.r}<span class="tr">{n.form.r}</span> · {/if}{#if n.form.b}<bdi lang={n.form.l.split('-')[0]} dir="auto">{n.form.b}</bdi> · {/if}{langName(n.form.l)}{#if n.form.g && !bt.list.length} · “{n.form.g}”{/if}</span>
						{#if bt.list.length}
							<ul class="bmeans" lang="en" dir="auto">
								{#each bt.list as x, i (i)}<li class:of={bt.formOf}>{x}</li>{/each}
								{#if bt.more}<li lang={locale} dir={ldir}>{m.etyMoreMeanings(bt.more)}</li>{/if}
							</ul>
						{/if}
						{#if lane}{@render foldBtn(n, false, () => setLane(lane.lane, lane.at))}{/if}
						{#if n.kind === 'word' && trees.length > 1}{@render whichBtn()}{/if}
						{#if n.kind !== 'word' && !laneOf(n.id) && hasEarlier(n)}{@render foldBtn(n, !!n.folded, () => toggleFold(n))}{/if}
						{@render openBtn(n)}
					</div>
				{/if}
			{/each}

			{#if hintNode}
				{@const under = hintNode.y * s * k < 60}
				<div class="hint" class:under data-no-pan dir={ldir} role="note" style="left: {hintNode.x + hintNode.w / 2}px; top: {under ? hintNode.y + hintNode.h + 12 : hintNode.y - 12}px; transform: translate(-50%, {under ? 0 : -100}%) scale({cardScale})">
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
						<div class="labels" style="direction: {ldir}; left: {(g.x1 + g.x2) / 2}px; top: {(g.y1 + g.y2) / 2}px">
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
						aria-label={fill(m.etyArrow, { a: d.names[0], b: g.loose ? '…' : d.names[1] })}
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
		</div>
		{/key}
		<p id="ety-help-{uid}" class="sr-only">{m.etyArrowHelp}</p>
		{#if rootMissed}
			<p class="missed" role="alert" data-no-pan style="top: {layout.h * s + 8 / k}px; transform: scale({1 / k})">
				<bdi lang={locale} dir={ldir}>{m.rootFail}</bdi>
				<button type="button" class="pill ety-t" onclick={() => gather(tree)}>{m.retry}</button>
			</p>
		{/if}
		{#if framed}
			{#each CORNERS as [c, ax, ay] (c)}
				{@const at = `left: ${ax ? 0 : layout.w * s}px; top: ${ay ? 0 : layout.h * s}px; --u: ${1 / k}px`}
				{#if c === 'se'}
					<button type="button" class="knob {c} ety-t" style={at} aria-label={fill(m.etyResize, { w: title })} onpointerdown={(ev) => startSize(ax, ay, ev)} onkeydown={(ev) => boxKeys('size', ev)} onfocus={() => (barFocus = true)} onblur={() => (barFocus = false)}></button>
				{:else}
					<!-- For the pointer only: the keyboard resizes from the corner above. -->
					<span class="knob {c}" aria-hidden="true" data-no-pan style={at} onpointerdown={(ev) => startSize(ax, ay, ev)}></span>
				{/if}
			{/each}
		{/if}
		{#if moving}
			<!-- Move from the list: the whole tree is the handle until one drag is done. -->
			<div class="shield" data-no-pan aria-hidden="true" style="width: {layout.w * s}px; height: {layout.h * s}px" onpointerdown={startMove}></div>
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
		border-radius: 24px;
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
	/* Under the tree, the same size at any zoom. */
	.missed {
		position: absolute;
		inset-inline-start: 0;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: max-content;
		max-width: 18rem;
		margin: 0;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--border);
		border-radius: 0.7rem;
		background: var(--surface);
		color: var(--text);
		font-size: 0.9rem;
		transform-origin: 0 0;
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
	/* Out of view, its words cost nothing; they can still be found, read out and reached with the keyboard. */
	.list {
		position: absolute;
		pointer-events: none;
		content-visibility: auto;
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
	.hint.under {
		transform-origin: top center;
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
	.circ .form,
	.node .form {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		max-width: 100%;
	}
	.circ.blank .term,
	.node .term.none {
		white-space: normal;
		line-height: 1.2;
		font-size: 0.78rem;
		font-weight: 400;
		font-style: italic;
		color: var(--muted);
	}
	.circ .form:hover .term,
	.node .form:hover .term {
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
	/* A picked tree, its bar above all, lies over the other trees. */
	.ety.front {
		z-index: 6;
	}
	.inner {
		animation: come 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.inner.slid {
		animation-name: turn;
	}
	@keyframes come {
		from {
			opacity: 0;
			scale: 0.94;
		}
	}
	@keyframes turn {
		from {
			opacity: 0;
			translate: var(--slide) 0;
		}
	}
	.wait {
		display: grid;
		place-items: center;
		width: calc(130px * var(--s));
		height: calc(130px * var(--s));
		border: 3px solid var(--accent);
		border-radius: 50%;
		background: var(--surface);
		font-size: calc(1.3rem * var(--s));
		font-weight: 700;
		animation: wait 900ms ease-in-out 250ms infinite alternate both;
	}
	@keyframes wait {
		from {
			opacity: 0;
		}
		to {
			opacity: 0.8;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.inner,
		.inner.slid {
			animation: none;
		}
		.wait {
			animation: none;
		}
	}
	/* The word's etymologies one at a time: which one of how many, and its whole name. */
	.turn {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}
	.turn .round {
		flex: none;
	}
	.turn-n {
		flex: none;
		font-size: 0.85rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.turn-t {
		width: 17rem;
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		font-size: 0.85rem;
		line-height: 1.3;
		white-space: normal;
		text-align: center;
	}
	/* On a phone the bar takes two lines: which etymology it is, then the buttons. */
	@media (max-width: 640px) {
		.bar {
			flex-wrap: wrap;
			justify-content: center;
			width: max-content;
			max-width: min(19rem, 100vw - 24px);
		}
		.turn {
			order: -1;
			flex: 1 0 100%;
		}
		.turn-t {
			flex: 1;
			width: auto;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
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
